/**
 * Enhanced Hybrid Search - Combines multiple retrieval strategies
 * Weights: 40% semantic, 30% keyword, 30% combined signals
 */

export function enhancedHybridMerge(keywordResults, semanticResults, options = {}) {
  const {
    keywordWeight = 0.3,
    semanticWeight = 0.7,
  } = options;
  
  const merged = new Map();
  
  // Process keyword results
  for (const item of keywordResults) {
    const normalizedScore = Math.min(item.keywordScore / 100, 1); // Normalize to 0-1
    merged.set(item.id, {
      ...item,
      semanticScore: 0,
      keywordScore: normalizedScore,
      hybridScore: normalizedScore * keywordWeight,
      sourceTypes: ['keyword'],
    });
  }
  
  // Process semantic results
  for (const item of semanticResults) {
    const semanticScore = item.semanticScore ?? 0;
    const existing = merged.get(item.id);
    
    if (existing) {
      // Chunk found in both searches - boost score
      existing.semanticScore = semanticScore;
      existing.hybridScore = (existing.keywordScore * keywordWeight) + (semanticScore * semanticWeight) + 0.1; // 0.1 bonus for appearing in both
      existing.sourceTypes = [...new Set([...existing.sourceTypes, 'semantic'])];
    } else {
      // New semantic result
      merged.set(item.id, {
        ...item,
        keywordScore: 0,
        semanticScore,
        hybridScore: semanticScore * semanticWeight,
        sourceTypes: ['semantic'],
      });
    }
  }
  
  // Sort by hybrid score
  return [...merged.values()].sort((a, b) => b.hybridScore - a.hybridScore);
}

/**
 * Adaptive weighting based on query characteristics
 */
export function adaptiveWeights(question) {
  if (question === 'simple') {
    return { keywordWeight: 0.45, semanticWeight: 0.55 };
  }

  if (question === 'medium') {
    return { keywordWeight: 0.3, semanticWeight: 0.7 };
  }

  if (question === 'complex') {
    return { keywordWeight: 0.2, semanticWeight: 0.8 };
  }

  const hasSpecificTerms = /^(how|what|where|when|why|which)/.test(question.toLowerCase());
  const isLongQuery = question.split(' ').length > 5;
  
  if (hasSpecificTerms) {
    // Specific questions benefit more from semantic understanding
    return { keywordWeight: 0.2, semanticWeight: 0.8 };
  }
  
  if (isLongQuery) {
    // Long queries often have good keyword signals
    return { keywordWeight: 0.4, semanticWeight: 0.6 };
  }
  
  // Default balanced approach
  return { keywordWeight: 0.3, semanticWeight: 0.7 };
}
