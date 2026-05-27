import { getEnv } from '../config/env.js';

// Pure in-memory index implementation — Pinecone removed.
const namespaces = new Map();

function ensureNamespace(ns) {
  if (!namespaces.has(ns)) namespaces.set(ns, new Map());
  return namespaces.get(ns);
}

function cosine(a, b) {
  const dot = a.reduce((s, v, i) => s + v * (b[i] ?? 0), 0);
  const magA = Math.sqrt(a.reduce((s, v) => s + v * v, 0));
  const magB = Math.sqrt(b.reduce((s, v) => s + v * v, 0));
  if (magA === 0 || magB === 0) return 0;
  return dot / (magA * magB);
}

// Minimal index API to match pinecone usage in the project
const pineconeIndex = {
  namespace(ns) {
    const store = ensureNamespace(ns);
    return {
      async upsert(vectors) {
        for (const v of vectors) {
          store.set(String(v.id), { values: v.values ?? v.vector ?? v.values, metadata: v.metadata ?? {} });
        }
        return { upsertedCount: vectors.length };
      },
      async query({ vector, topK = 5 }) {
        const results = [];
        for (const [id, doc] of store.entries()) {
          const score = cosine(vector, doc.values || []);
          results.push({ id, score, metadata: doc.metadata });
        }
        results.sort((a, b) => b.score - a.score);
        return { matches: results.slice(0, topK) };
      },
    };
  },
};

export function getIndex() {
  return pineconeIndex;
}

export function getNamespace() {
  return getEnv('PINECONE_NAMESPACE', '__default__');
}
