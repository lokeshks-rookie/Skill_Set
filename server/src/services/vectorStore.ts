import NodeModel from '../models/Node.js';
import { cosineSimilarity } from '../utils/cosine.js';

// ─── Vector Store Interface ───────────────────────────────────────────────────

export interface VectorStore {
  search(embedding: number[], limit: number): Promise<Array<{ nodeId: string; score: number }>>;
}

// ─── Atlas Vector Store ───────────────────────────────────────────────────────

class AtlasVectorStore implements VectorStore {
  private indexName: string;

  constructor(indexName: string) {
    this.indexName = indexName;
  }

  async search(
    embedding: number[],
    limit: number
  ): Promise<Array<{ nodeId: string; score: number }>> {
    const results = await NodeModel.aggregate([
      {
        $vectorSearch: {
          index: this.indexName,
          path: 'embedding',
          queryVector: embedding,
          numCandidates: limit * 10,
          limit,
        },
      },
      {
        $project: {
          _id: 1,
          score: { $meta: 'vectorSearchScore' },
        },
      },
    ]);

    return results.map((r) => ({
      nodeId: r._id.toString(),
      score: r.score as number,
    }));
  }
}

// ─── In-Process Vector Store ──────────────────────────────────────────────────

class InProcessVectorStore implements VectorStore {
  async search(
    embedding: number[],
    limit: number
  ): Promise<Array<{ nodeId: string; score: number }>> {
    // Load all nodes with embeddings
    const nodes = await NodeModel.find({
      embedding: { $exists: true, $ne: [] },
    })
      .select('_id embedding')
      .lean();

    // Calculate cosine similarity for each
    const scored = nodes
      .map((node) => ({
        nodeId: node._id.toString(),
        score: cosineSimilarity(embedding, node.embedding || []),
      }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    return scored;
  }
}

// ─── Factory ──────────────────────────────────────────────────────────────────

let vectorStore: VectorStore | null = null;

export function getVectorStore(): VectorStore {
  if (vectorStore) return vectorStore;

  const atlasIndex = process.env.ATLAS_VECTOR_INDEX;
  if (atlasIndex) {
    vectorStore = new AtlasVectorStore(atlasIndex);
    console.log('[VectorStore] Using Atlas Vector Search');
  } else {
    vectorStore = new InProcessVectorStore();
    console.log('[VectorStore] Using in-process cosine similarity');
  }

  return vectorStore;
}
