// ─── LLM Provider Interface ───────────────────────────────────────────────────

export interface LLMProvider {
  generate(prompt: string): Promise<string>;
}

// ─── Gemini LLM Provider ─────────────────────────────────────────────────────

class GeminiLLMProvider implements LLMProvider {
  private apiKey: string;
  private model: string;

  constructor(apiKey: string, model: string) {
    this.apiKey = apiKey;
    this.model = model;
  }

  async generate(prompt: string): Promise<string> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${this.apiKey}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 512,
        },
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Gemini LLM failed: ${response.status} - ${error}`);
    }

    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const content = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!content) {
      throw new Error('No content in Gemini response');
    }

    return content;
  }
}

// ─── OpenAI LLM Provider ─────────────────────────────────────────────────────

class OpenAILLMProvider implements LLMProvider {
  private apiKey: string;
  private model: string;

  constructor(apiKey: string, model: string) {
    this.apiKey = apiKey;
    this.model = model;
  }

  async generate(prompt: string): Promise<string> {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        temperature: 0.1,
        max_tokens: 512,
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`OpenAI LLM failed: ${response.status} - ${error}`);
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error('No content in OpenAI response');
    }

    return content;
  }
}

// ─── Factory ──────────────────────────────────────────────────────────────────

let llmService: LLMProvider | null = null;

export function getLLMService(): LLMProvider {
  if (llmService) return llmService;

  const provider = (process.env.LLM_PROVIDER || 'gemini').toLowerCase();
  const model =
    process.env.LLM_MODEL ||
    (provider === 'openai' ? 'gpt-4o-mini' : 'gemini-2.0-flash');
  const apiKey = process.env.PROVIDER_API_KEY;

  if (!apiKey) {
    throw new Error('PROVIDER_API_KEY is required for LLM service');
  }

  if (provider === 'gemini') {
    llmService = new GeminiLLMProvider(apiKey, model);
  } else if (provider === 'openai') {
    llmService = new OpenAILLMProvider(apiKey, model);
  } else {
    throw new Error(`Unknown LLM provider: ${provider}`);
  }

  return llmService;
}

// ─── Get Related Terms ────────────────────────────────────────────────────────

export async function getRelatedTerms(query: string): Promise<string[]> {
  const llm = getLLMService();

  const prompt = `You are a skill taxonomy expert. Given the query "${query}", return up to 8 related skill terms, synonyms, and closely related concepts that someone might have in their skill tree.

Return ONLY a JSON array of strings. No explanation, no markdown, no code blocks. Just the raw JSON array.

Example: ["JavaScript", "TypeScript", "Node.js", "React", "Web Development", "Frontend", "ECMAScript", "Deno"]`;

  const response = await llm.generate(prompt);

  try {
    let cleaned = response.trim();
    if (cleaned.startsWith('```')) {
      cleaned = cleaned.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
    }
    const terms = JSON.parse(cleaned) as unknown;
    if (Array.isArray(terms)) {
      return terms.filter((t): t is string => typeof t === 'string').slice(0, 8);
    }
    return [];
  } catch {
    console.warn('[LLM] Failed to parse related terms:', response);
    return [];
  }
}
