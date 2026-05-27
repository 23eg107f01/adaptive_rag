import { normalizeText, tokenize } from '../utils/text.js';

/**
 * Query Optimization - Normalize and enhance queries for better retrieval
 */

export function optimizeQuery(question) {
  // Remove extra whitespace and normalize
  let optimized = question.trim().toLowerCase();
  
  // Remove common stop words that don't add meaning
  const stopWords = ['the', 'a', 'an', 'is', 'are', 'was', 'were', 'in', 'on', 'at', 'to', 'for', 'of', 'and', 'or'];
  const tokens = tokenize(optimized);
  const filtered = tokens.filter(token => !stopWords.includes(token));
  
  // If all tokens were filtered, keep original
  if (filtered.length === 0) {
    return optimized;
  }
  
  return filtered.join(' ');
}

/**
 * Classify user query complexity for adaptive retrieval strategies.
 * Returns one of: simple | medium | complex
 */
export function classifyQueryComplexity(question) {
  const normalized = normalizeText(String(question ?? ''));

  if (!normalized) {
    return 'simple';
  }

  const tokens = tokenize(normalized);
  const tokenCount = tokens.length;
  const hasQuestionConnector = /\b(and|or|but|while|whereas|versus|vs)\b/.test(normalized);
  const hasStepIntent = /\b(compare|difference|trade[- ]?off|pros|cons|steps?|how to|why|analyze|evaluate|design|architecture|implement)\b/.test(normalized);
  const punctuationCount = (normalized.match(/[?,:;()]/g) ?? []).length;

  let complexityScore = 0;

  if (tokenCount >= 14) {
    complexityScore += 2;
  } else if (tokenCount >= 8) {
    complexityScore += 1;
  }

  if (hasQuestionConnector) {
    complexityScore += 1;
  }

  if (hasStepIntent) {
    complexityScore += 1;
  }

  if (punctuationCount >= 2) {
    complexityScore += 1;
  }

  if (complexityScore >= 3) {
    return 'complex';
  }

  if (complexityScore >= 1) {
    return 'medium';
  }

  return 'simple';
}

/**
 * Generate query variations for better recall
 */
export function generateQueryVariations(question) {
  const original = question.trim();
  const optimized = optimizeQuery(question);
  
  const variations = [original];
  
  // Add optimized version if different
  if (optimized !== original.toLowerCase()) {
    variations.push(optimized);
  }
  
  // Add as question and statement
  if (original.endsWith('?')) {
    variations.push(original.slice(0, -1));
  }
  
  return [...new Set(variations)]; // Remove duplicates
}

/**
 * Expand query with synonyms (simple keyword expansion)
 */
export function expandQuery(question) {
  const tokens = tokenize(question);
  const synonymMap = {
    'help': ['support', 'guide', 'tutorial'],
    'error': ['bug', 'issue', 'problem', 'fail'],
    'install': ['setup', 'deploy', 'configure'],
    'start': ['begin', 'init', 'launch'],
    'run': ['execute', 'start', 'launch'],
    'use': ['utilize', 'apply', 'consume'],
    'create': ['make', 'build', 'generate'],
    'delete': ['remove', 'drop'],
  };
  
  let expanded = [...tokens];
  
  for (const token of tokens) {
    if (synonymMap[token]) {
      expanded.push(...synonymMap[token]);
    }
  }
  
  return [...new Set(expanded)].join(' ');
}
