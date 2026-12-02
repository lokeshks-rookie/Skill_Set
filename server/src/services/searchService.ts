import NodeModel, { INode } from '../models/Node.js';
import { getEmbeddingService } from './embeddingService.js';
import { getVectorStore } from './vectorStore.js';
import { getRelatedTerms } from './llmService.js';
import { getAncestorPath, serializeNode } from './nodeService.js';
import type { SearchResult } from '@skillset/shared';

export interface SuggestSearchResponse {
  results: SearchResult[];
  semanticError?: string;
}

// ─── Tier 1: Prefix + Fuzzy Match ────────────────────────────────────────────

async function tier1Search(query: string): Promise<SearchResult[]> {
  const lowerQuery = query.toLowerCase();

  // Prefix match on labelLower
  const prefixMatches = await NodeModel.find({
    labelLower: { $regex: `^${escapeRegex(lowerQuery)}` },
  })
    .select('-embedding')
    .lean<INode[]>();

  // Lightweight substring / fuzzy match
  const fuzzyPattern = lowerQuery.length >= 2
    ? lowerQuery.split('').map(escapeRegex).join('.*')
    : escapeRegex(lowerQuery);

  const fuzzyMatches = await NodeModel.find({
    labelLower: { $regex: fuzzyPattern },
    _id: { $nin: prefixMatches.map((n) => n._id) },
  })
    .select('-embedding')
    .lean<INode[]>();

  const results: SearchResult[] = [];

  for (const doc of prefixMatches) {
    const path = await getAncestorPath(doc._id.toString());
    results.push({
      node: serializeNode(doc),
      path,
      score: 1.0,
      matchType: 'prefix',
    });
  }

  for (const doc of fuzzyMatches) {
    const path = await getAncestorPath(doc._id.toString());
    const containsExact = doc.labelLower.includes(lowerQuery);
    results.push({
      node: serializeNode(doc),
      path,
      score: containsExact ? 0.85 : 0.7,
      matchType: 'fuzzy',
    });
  }

  return results;
}

// ─── Tier 2: Vector Search ────────────────────────────────────────────────────

async function tier2Search(
  query: string
): Promise<{ results: SearchResult[]; error?: string }> {
  try {
    const embeddingService = getEmbeddingService();
    const queryEmbedding = await embeddingService.embed(query);
    const vectorStore = getVectorStore();
    const vectorResults = await vectorStore.search(queryEmbedding, 8);

    const results: SearchResult[] = [];

    for (const vr of vectorResults) {
      const doc = await NodeModel.findById(vr.nodeId).select('-embedding').lean<INode>();
      if (doc) {
        const path = await getAncestorPath(doc._id.toString());
        results.push({
          node: serializeNode(doc),
          path,
          score: vr.score,
          matchType: 'semantic',
        });
      }
    }

    return { results };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Semantic search failed';
    console.warn('[Search] Vector search failed:', message);
    return { results: [], error: 'Semantic search unavailable — showing text matches' };
  }
}

// ─── Combined Search (Tier 1 + 2) ────────────────────────────────────────────

export async function suggestSearch(query: string): Promise<SuggestSearchResponse> {
  if (!query || query.trim().length === 0) return { results: [] };

  const trimmedQuery = query.trim();

  // Tier 1: always run
  const tier1Results = await tier1Search(trimmedQuery);

  // Tier 2: strictly ONLY for 3+ characters
  let tier2Results: SearchResult[] = [];
  let semanticError: string | undefined;

  if (trimmedQuery.length >= 3) {
    const t2 = await tier2Search(trimmedQuery);
    tier2Results = t2.results;
    semanticError = t2.error;
  }

  return {
    results: mergeAndDeduplicate(tier1Results, tier2Results).slice(0, 8),
    semanticError,
  };
}

// ─── Tier 3: AI Search ───────────────────────────────────────────────────────

export async function aiSearch(query: string): Promise<SearchResult[]> {
  if (!query || query.trim().length === 0) return [];

  const trimmedQuery = query.trim();

  const relatedTerms = await getRelatedTerms(trimmedQuery);
  if (relatedTerms.length === 0) return [];

  const embeddingService = getEmbeddingService();
  const vectorStore = getVectorStore();

  const allResults: SearchResult[] = [];
  let succeededCount = 0;

  for (const term of relatedTerms) {
    try {
      const termEmbedding = await embeddingService.embed(term);
      const vectorResults = await vectorStore.search(termEmbedding, 4);
      succeededCount++;

      for (const vr of vectorResults) {
        if (vr.score < 0.5) continue;

        const doc = await NodeModel.findById(vr.nodeId).select('-embedding').lean<INode>();
        if (doc) {
          const path = await getAncestorPath(doc._id.toString());
          allResults.push({
            node: serializeNode(doc),
            path,
            score: vr.score,
            matchType: 'ai',
            matchedVia: term,
          });
        }
      }
    } catch (err) {
      console.warn(`[AI Search] Failed for term "${term}":`, err);
    }
  }

  if (succeededCount === 0 && relatedTerms.length > 0) {
    throw new Error('Embedding provider failed during AI search');
  }

  const seen = new Map<string, SearchResult>();
  for (const result of allResults) {
    const existing = seen.get(result.node._id);
    if (!existing || result.score > existing.score) {
      seen.set(result.node._id, result);
    }
  }

  return Array.from(seen.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function mergeAndDeduplicate(
  primary: SearchResult[],
  secondary: SearchResult[]
): SearchResult[] {
  const merged = new Map<string, SearchResult>();

  for (const result of primary) {
    merged.set(result.node._id, result);
  }

  for (const result of secondary) {
    if (!merged.has(result.node._id)) {
      merged.set(result.node._id, result);
    }
  }

  // Exact/prefix matches first, then sorted by score
  return Array.from(merged.values()).sort((a, b) => {
    const rank = (m: SearchResult['matchType']) =>
      m === 'prefix' ? 3 : m === 'fuzzy' ? 2 : 1;
    const rankDiff = rank(b.matchType) - rank(a.matchType);
    if (rankDiff !== 0) return rankDiff;
    return b.score - a.score;
  });
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
