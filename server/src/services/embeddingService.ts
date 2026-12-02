// ─── Embedding Provider Interface ─────────────────────────────────────────────

export interface EmbeddingProvider {
  embed(text: string): Promise<number[]>;
  embedBatch(texts: string[]): Promise<number[][]>;
}

// ─── Gemini Embedding Provider ────────────────────────────────────────────────

class GeminiEmbeddingProvider implements EmbeddingProvider {
  private apiKey: string;
  private model: string;

  constructor(apiKey: string, model: string) {
    this.apiKey = apiKey;
    this.model = model;
  }

  async embed(text: string): Promise<number[]> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:embedContent?key=${this.apiKey}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: `models/${this.model}`,
        content: {
          parts: [{ text }],
        },
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Gemini embedding failed: ${response.status} - ${error}`);
    }

    const data = (await response.json()) as { embedding: { values: number[] } };
    return data.embedding.values;
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:batchEmbedContents?key=${this.apiKey}`;

    const requests = texts.map((text) => ({
      model: `models/${this.model}`,
      content: {
        parts: [{ text }],
      },
    }));

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requests }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Gemini batch embedding failed: ${response.status} - ${error}`);
    }

    const data = (await response.json()) as {
      embeddings: Array<{ values: number[] }>;
    };
    return data.embeddings.map((e) => e.values);
  }
}

// ─── OpenAI Embedding Provider ────────────────────────────────────────────────

class OpenAIEmbeddingProvider implements EmbeddingProvider {
  private apiKey: string;
  private model: string;

  constructor(apiKey: string, model: string) {
    this.apiKey = apiKey;
    this.model = model;
  }

  async embed(text: string): Promise<number[]> {
    const [vector] = await this.embedBatch([text]);
    return vector;
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    const response = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        input: texts,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`OpenAI embedding failed: ${response.status} - ${error}`);
    }

    const data = (await response.json()) as {
      data: Array<{ embedding: number[]; index: number }>;
    };
    return data.data.sort((a, b) => a.index - b.index).map((d) => d.embedding);
  }
}

// ─── Factory ──────────────────────────────────────────────────────────────────

let embeddingService: EmbeddingProvider | null = null;

export function getEmbeddingService(): EmbeddingProvider {
  if (embeddingService) return embeddingService;

  const provider = (process.env.EMBEDDING_PROVIDER || 'gemini').toLowerCase();
  const model =
    process.env.EMBEDDING_MODEL ||
    (provider === 'openai' ? 'text-embedding-3-small' : 'text-embedding-004');
  const apiKey = process.env.PROVIDER_API_KEY;

  if (!apiKey) {
    throw new Error('PROVIDER_API_KEY is required for embedding service');
  }

  if (provider === 'gemini') {
    embeddingService = new GeminiEmbeddingProvider(apiKey, model);
  } else if (provider === 'openai') {
    embeddingService = new OpenAIEmbeddingProvider(apiKey, model);
  } else {
    throw new Error(`Unknown embedding provider: ${provider}`);
  }

  return embeddingService;
}

// ─── Build Embedding Text ─────────────────────────────────────────────────────

export function buildEmbeddingText(ancestorPath: string[], label: string, notes: string): string {
  const pathStr = [...ancestorPath, label].join(' > ');
  return notes.trim() ? `${pathStr}. ${notes.trim()}` : pathStr;
}
