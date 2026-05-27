import OpenAI from 'openai';

import { getEnv, requireEnv } from '../config/env.js';

// Determine embedding provider. `EMBEDDING_PROVIDER` explicitly set overrides auto-detection.
const provider = getEnv('EMBEDDING_PROVIDER', process.env.GROQ_API_KEY ? 'groq' : 'openai');

let openai;
if (provider === 'openai') {
  openai = new OpenAI({ apiKey: requireEnv('OPENAI_API_KEY') });
}

export async function createEmbedding(text) {
  if (provider === 'openai') {
    const model = getEnv('OPENAI_EMBEDDING_MODEL', 'text-embedding-3-small');
    const response = await openai.embeddings.create({
      model,
      input: text,
    });

    return response.data[0].embedding;
  }

  if (provider === 'groq') {
    const apiKey = requireEnv('GROQ_API_KEY');
    const apiUrl = getEnv('GROQ_EMBEDDING_URL', 'https://api.groq.ai/v1/embeddings');
    const model = getEnv('GROQ_EMBEDDING_MODEL', 'embed-1');
    try {
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ model, input: text }),
      });

      if (!res.ok) {
        const body = await res.text();
        throw new Error(`Groq embedding request failed: ${res.status} ${body}`);
      }

      const data = await res.json();

      // Handle a few common response shapes
      if (data.data && Array.isArray(data.data) && data.data[0]) {
        return data.data[0].embedding ?? data.data[0].vector ?? data.data[0].values;
      }

      if (data.embedding) return data.embedding;

      throw new Error('Unexpected Groq embedding response shape');
    } catch (err) {
      // If Groq is unreachable or returns an error, fall back to local embeddings so the app stays usable.
      console.warn('Groq embedding failed, falling back to local embeddings:', err?.message ?? err);
      return createLocalEmbedding(text);
    }
  }

  if (provider === 'local' || provider === 'fake') {
    return createLocalEmbedding(text);
  }

  throw new Error(`Unsupported EMBEDDING_PROVIDER: ${provider}`);
}

// Local deterministic embedding generator for offline development/testing.
export function createLocalEmbedding(text, dim = Number(getEnv('LOCAL_EMBEDDING_DIM', '256'))) {
  const vec = new Array(dim).fill(0);
  for (let i = 0; i < text.length; i++) {
    vec[i % dim] += text.charCodeAt(i);
  }
  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
  return vec.map((v) => v / norm);
}
