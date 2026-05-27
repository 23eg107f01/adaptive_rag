import { normalizeText, tokenize } from '../utils/text.js';

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'to', 'for', 'of', 'and', 'or', 'in', 'on',
  'at', 'by', 'with', 'this', 'that', 'it', 'what', 'which', 'who', 'whom', 'where', 'when',
  'why', 'how', 'tell', 'me', 'about', 'please', 'show', 'give', 'has', 'have', 'had', 'do',
  'does', 'did', 'be', 'been', 'being', 'into', 'from', 'as', 'up', 'down', 'out', 'over',
  'under', 'highlight', 'highlights', 'summary', 'summarize', 'doc', 'document',
]);

function splitContextIntoTextBlocks(contextText) {
  if (!contextText) {
    return [];
  }

  return contextText
    .split(/\n\n---\n\n/)
    .map((block) => {
      const textIndex = block.indexOf('Text: ');
      if (textIndex === -1) {
        return '';
      }

      return block.slice(textIndex + 'Text: '.length).trim();
    })
    .filter(Boolean);
}

function scoreBlock(questionTerms, blockText) {
  const normalizedBlock = normalizeText(blockText);
  const blockTerms = new Set(tokenize(normalizedBlock));

  let score = 0;
  let matches = 0;
  for (const term of questionTerms) {
    if (blockTerms.has(term)) {
      score += 2;
      matches += 1;
    } else if (normalizedBlock.includes(term)) {
      score += 1;
      matches += 1;
    }
  }

  return { score, matches };
}

function selectSupportingLines(questionTerms, blockText) {
  const lines = blockText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  return lines
    .map((line) => ({ line, ...scoreBlock(questionTerms, line) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map((item) => item.line);
}

function groundedAnswer(question, contextText) {
  const blocks = splitContextIntoTextBlocks(contextText);
  if (blocks.length === 0) {
    return 'I could not find that in the uploaded file.';
  }

  const questionTerms = tokenize(normalizeText(question)).filter((term) => !STOP_WORDS.has(term));
  if (questionTerms.length === 0) {
    const topBlocks = blocks.slice(0, 3);
    return `Based only on the uploaded file: ${topBlocks.map((text) => `"${text}"`).join(' ')}`;
  }

  const rankedBlocks = blocks
    .map((text) => ({ text, ...scoreBlock(questionTerms, text) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  if (rankedBlocks.length === 0) {
    return 'I could not find that in the uploaded file.';
  }

  const bestBlock = rankedBlocks[0];
  const coverage = bestBlock.matches / Math.max(questionTerms.length, 1);
  if (questionTerms.length > 1 && coverage < 0.6) {
    return 'I could not find that in the uploaded file.';
  }

  const supportingLines = rankedBlocks
    .flatMap((item) => selectSupportingLines(questionTerms, item.text))
    .filter(Boolean);

  if (supportingLines.length > 0) {
    return `Based only on the uploaded file: ${supportingLines.map((line) => `"${line}"`).join(' ')}`;
  }

  const topBlocks = rankedBlocks.slice(0, 3).map((item) => item.text);
  return `Based only on the uploaded file: ${topBlocks.map((text) => `"${text}"`).join(' ')}`;
}

export async function generateAnswer(question, contextText) {
  return groundedAnswer(question, contextText);
}