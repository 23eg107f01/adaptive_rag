import { createEmbedding } from './embeddingService.js';
import { getIndex, getNamespace } from './pineconeService.js';
import { searchChunksByKeyword } from './keywordSearch.js';
import { chunkUploadedDocument, loadDocumentChunks } from './documentLoader.js';
import { optimizeQuery, classifyQueryComplexity } from './queryOptimizer.js';
import { rerankerChunks, diversifyResults } from './reranker.js';
import { enhancedHybridMerge, adaptiveWeights } from './hybridSearchEnhanced.js';

function selectRepresentativeChunks(chunks, limit = 5) {
  if (!Array.isArray(chunks) || chunks.length === 0 || limit <= 0) {
    return [];
  }

  if (chunks.length <= limit) {
    return chunks;
  }

  // Spread picks across the document so summary-style questions still get broad context.
  const selected = [];
  const maxIndex = chunks.length - 1;

  for (let i = 0; i < limit; i += 1) {
    const index = Math.round((i * maxIndex) / (limit - 1 || 1));
    selected.push(chunks[index]);
  }

  return selected;
}

function mergeSearchResults(keywordResults, semanticResults, querySignal = '') {
  // Use adaptive weights based on query characteristics
  const weights = adaptiveWeights(querySignal);
  
  // Enhanced hybrid merge with adaptive weighting
  const merged = enhancedHybridMerge(keywordResults, semanticResults, {
    keywordWeight: weights.keywordWeight,
    semanticWeight: weights.semanticWeight,
  });
  
  // Add backward compatibility field
  return merged.map(item => ({
    ...item,
    combinedScore: item.hybridScore, // Alias for backward compatibility
  }));
}

export async function retrieveRelevantChunks(question, documentsDir, limit = 5, documentSource = '') {
  // 1. Query Optimization - normalize and enhance the question
  const optimizedQuestion = optimizeQuery(question);
  const queryComplexity = classifyQueryComplexity(question);
  
  const chunks = await loadDocumentChunks(documentsDir, documentSource);
  const keywordResults = searchChunksByKeyword(chunks, optimizedQuestion, limit * 2); // Fetch more for reranking

  let semanticResults = [];
  try {
    const embedding = await createEmbedding(optimizedQuestion);
    const index = getIndex();
    const namespace = getNamespace();
    const response = await index.namespace(namespace).query({
      vector: embedding,
      topK: limit * 2, // Fetch more for reranking
      includeMetadata: true,
    });

    semanticResults = (response.matches ?? []).map((match) => ({
      id: String(match.id),
      text: String(match.metadata?.text ?? ''),
      source: String(match.metadata?.source ?? 'index'),
      title: String(match.metadata?.title ?? 'Document chunk'),
      chunkIndex: Number(match.metadata?.chunkIndex ?? 0),
      semanticScore: match.score ?? 0,
    })).filter((item) => !documentSource || item.source === documentSource);
  } catch (error) {
    semanticResults = [];
  }

  // 2. Hybrid Search with adaptive weighting
  let merged = mergeSearchResults(keywordResults, semanticResults, queryComplexity);
  
  // 3. Reranking - score results using multiple relevance factors
  const reranked = rerankerChunks(merged, optimizedQuestion, { topK: limit });
  
  // 4. Diversify results to ensure different sources
  const fallbackChunks = selectRepresentativeChunks(chunks, limit);

  return {
    chunks: reranked.length > 0 ? diversifyResults(reranked, limit) : fallbackChunks,
    queryComplexity,
  };
}

export async function buildContextForQuestion(question, documentsDir, limit = 5, documentSource = '') {
  const { chunks, queryComplexity } = await retrieveRelevantChunks(question, documentsDir, limit, documentSource);

  const contextText = chunks
    .map((chunk, index) => {
      return [
        `Source ${index + 1}: ${chunk.title}`,
        `Path: ${chunk.source}`,
        `Chunk: ${chunk.chunkIndex}`,
        `Text: ${chunk.text}`,
      ].join('\n');
    })
    .join('\n\n---\n\n');

  return { chunks, contextText, queryComplexity };
}

export async function buildContextFromUploadedDocument(question, documentText, documentTitle = 'Uploaded document', limit = 5) {
  // 1. Query Optimization
  const optimizedQuestion = optimizeQuery(question);
  const queryComplexity = classifyQueryComplexity(question);
  
  const chunks = chunkUploadedDocument(documentText, documentTitle);
  const keywordResults = searchChunksByKeyword(chunks, optimizedQuestion, limit * 2);
  
  // 2. Hybrid merge and 3. Reranking
  let merged = mergeSearchResults(keywordResults, [], queryComplexity);
  const reranked = rerankerChunks(merged, optimizedQuestion, { topK: limit });
  
  // 4. Diversify
  const diversified = reranked.length > 0
    ? diversifyResults(reranked, limit)
    : selectRepresentativeChunks(chunks, limit);

  const contextText = diversified
    .map((chunk, index) => {
      return [
        `Source ${index + 1}: ${chunk.title}`,
        `Path: ${chunk.source}`,
        `Chunk: ${chunk.chunkIndex}`,
        `Text: ${chunk.text}`,
      ].join('\n');
    })
    .join('\n\n---\n\n');

  return { chunks: diversified, contextText, queryComplexity };
}
