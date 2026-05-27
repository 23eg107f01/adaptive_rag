import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { getEnv } from './config/env.js';
import { buildContextForQuestion, buildContextFromUploadedDocument } from './services/retrievalService.js';
import { generateAnswer } from './services/llmService.js';
import { listDocumentFiles } from './services/documentLoader.js';
import { withLangSmith } from './services/tracing.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.resolve(__dirname, '..', 'public');
const documentsDir = path.resolve(__dirname, '..', 'documents');
const app = express();
const port = Number(getEnv('PORT', '3000'));
const APP_VERSION = getEnv('APP_VERSION', '3');

app.use(express.json());
app.use(express.static(publicDir));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', version: APP_VERSION });
});

app.get('/documents', async (_req, res) => {
  try {
    const documents = await listDocumentFiles(documentsDir);
    return res.json({ documents });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

app.post('/ask', async (req, res) => {
  try {
    const question = String(req.body?.question ?? '').trim();
    const documentSource = String(req.body?.documentSource ?? '').trim();
    const documentText = String(req.body?.documentText ?? '').trim();
    const documentTitle = String(req.body?.documentTitle ?? '').trim() || 'Uploaded document';

    if (!question) {
      return res.status(400).json({ error: 'question is required' });
    }

    const tracedAsk = withLangSmith('POST /ask', 'chain', async () => {
      const hasUploadedDocument = documentText.length > 0;
      const { chunks, contextText, queryComplexity } = hasUploadedDocument
        ? await buildContextFromUploadedDocument(question, documentText, documentTitle, 5)
        : await buildContextForQuestion(question, documentsDir, 5, documentSource);
      const answer = await generateAnswer(question, contextText);

      return {
        question,
        queryComplexity,
        answer,
        sources: chunks.map((chunk) => ({
          id: chunk.id,
          title: chunk.title,
          source: chunk.source,
          chunkIndex: chunk.chunkIndex,
          keywordScore: chunk.keywordScore ?? 0,
          semanticScore: chunk.semanticScore ?? 0,
          combinedScore: chunk.combinedScore ?? 0,
        })),
      };
    });

    return res.json(await tracedAsk());
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

app.listen(port, () => {
  console.log(`RAG API running on http://localhost:${port}`);
});
