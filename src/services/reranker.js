import { tokenize, normalizeText } from '../utils/text.js';

/**
 * Reranking - Reorder retrieved chunks based on multiple relevance factors
 */

export function calculateRelevanceScore(chunk, question) {
  let score = 0;
  
  // Base scores from existing search methods
  const semanticScore = chunk.semanticScore ?? 0;
  const keywordScore = chunk.keywordScore ?? 0;
  
  // Combined base score (40% weight)
  score += (semanticScore + (keywordScore / 100)) * 0.4;
  
  // Proximity score - penalize if answer is at the end of chunk (30% weight)
  const textLength = chunk.text.length;
  const answerPosition = chunk.text.toLowerCase().indexOf(normalizeText(question).split(' ')[0]);
  
  if (answerPosition !== -1) {
    const proximity = 1 - (answerPosition / textLength);
    score += proximity * 0.3;
  }
  
  // Title match bonus (20% weight) - if question terms appear in title
  const questionTerms = tokenize(question);
  const titleTerms = tokenize(chunk.title);
  const titleMatches = questionTerms.filter(term => titleTerms.includes(term)).length;
  score += (titleMatches / Math.max(questionTerms.length, 1)) * 0.2;
  
  // Chunk size preference - prefer medium-sized chunks (10% weight)
  const optimalSize = 500;
  const sizePenalty = Math.abs(chunk.text.length - optimalSize) / optimalSize;
  score += Math.max(0, 1 - sizePenalty) * 0.1;
  
  return score;
}

export function rerankerChunks(chunks, question, options = {}) {
  const { topK = chunks.length, method = 'relevance' } = options;
  
  if (method === 'relevance') {
    // Score and sort chunks
    const scored = chunks.map(chunk => ({
      ...chunk,
      rerankerScore: calculateRelevanceScore(chunk, question),
    }));
    
    return scored
      .sort((a, b) => b.rerankerScore - a.rerankerScore)
      .slice(0, topK);
  }
  
  // Default: return top K as is
  return chunks.slice(0, topK);
}

/**
 * Diversity-based reranking - ensure diverse sources in top results
 */
export function diversifyResults(chunks, topK = 5) {
  const diverse = [];
  const sources = new Set();
  
  for (const chunk of chunks) {
    // Prefer chunks from different sources
    if (!sources.has(chunk.source) || diverse.length < topK) {
      diverse.push(chunk);
      sources.add(chunk.source);
      
      if (diverse.length >= topK) break;
    }
  }
  
  return diverse;
}
