import { normalizeText, tokenize } from '../utils/text.js';

export function searchChunksByKeyword(chunks, query, limit = 5) {
  const queryTerms = tokenize(query);
  if (queryTerms.length === 0) {
    return [];
  }

  const queryPhrase = normalizeText(query);

  return chunks
    .map((chunk) => {
      const chunkTerms = tokenize(chunk.text);
      let score = 0;

      for (const term of queryTerms) {
        const matches = chunkTerms.filter((chunkTerm) => chunkTerm === term).length;
        score += matches;
      }

      if (normalizeText(chunk.text).includes(queryPhrase)) {
        score += queryTerms.length * 2;
      }

      if (normalizeText(chunk.title).includes(queryPhrase)) {
        score += queryTerms.length;
      }

      return { ...chunk, keywordScore: score };
    })
    .filter((chunk) => chunk.keywordScore > 0)
    .sort((a, b) => b.keywordScore - a.keywordScore)
    .slice(0, limit);
}
