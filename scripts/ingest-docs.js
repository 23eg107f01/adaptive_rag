import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createEmbedding } from '../src/services/embeddingService.js';
import { getIndex, getNamespace } from '../src/services/pineconeService.js';
import { loadDocumentChunks } from '../src/services/documentLoader.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const documentsDir = path.resolve(__dirname, '..', 'documents');

async function upsertInBatches(index, namespace, records, batchSize = 50) {
  for (let i = 0; i < records.length; i += batchSize) {
    const batch = records.slice(i, i + batchSize);
    await index.namespace(namespace).upsert(batch);
    console.log(`Upserted ${Math.min(i + batchSize, records.length)} of ${records.length} chunks`);
  }
}

async function main() {
  const chunks = await loadDocumentChunks(documentsDir);

  if (chunks.length === 0) {
    console.log('No supported documents were found in the documents folder.');
    return;
  }

  const index = getIndex();
  const namespace = getNamespace();
  const vectors = [];

  for (const chunk of chunks) {
    const embedding = await createEmbedding(chunk.text);
    vectors.push({
      id: chunk.id,
      values: embedding,
      metadata: {
        source: chunk.source,
        title: chunk.title,
        chunkIndex: chunk.chunkIndex,
        text: chunk.text,
      },
    });
  }

  await upsertInBatches(index, namespace, vectors);
  console.log(`Finished ingesting ${vectors.length} chunks.`);
}

main().catch((error) => {
  console.error('Ingestion failed');
  console.error(error);
  process.exitCode = 1;
});
