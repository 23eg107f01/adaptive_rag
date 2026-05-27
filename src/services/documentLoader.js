import fs from 'node:fs/promises';
import path from 'node:path';

import { chunkText } from '../utils/chunkText.js';

const SUPPORTED_EXTENSIONS = new Set(['.md', '.markdown', '.txt']);

async function readFilesRecursively(directoryPath) {
  const entries = await fs.readdir(directoryPath, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const fullPath = path.join(directoryPath, entry.name);
    if (entry.isDirectory()) {
      files.push(...await readFilesRecursively(fullPath));
      continue;
    }

    const extension = path.extname(entry.name).toLowerCase();
    if (SUPPORTED_EXTENSIONS.has(extension)) {
      files.push(fullPath);
    }
  }

  return files;
}

export async function listDocumentFiles(documentsDir) {
  const documentFiles = await readFilesRecursively(documentsDir);
  return documentFiles.map((filePath) => {
    const relativePath = path.relative(process.cwd(), filePath).replace(/\\/g, '/');
    return {
      path: relativePath,
      title: path.basename(filePath, path.extname(filePath)),
    };
  });
}

export async function loadDocumentChunks(documentsDir, allowedSource = '') {
  const documentFiles = await readFilesRecursively(documentsDir);
  const chunks = [];

  for (const filePath of documentFiles) {
    const content = await fs.readFile(filePath, 'utf8');
    const fileChunks = chunkText(content);
    const relativePath = path.relative(process.cwd(), filePath).replace(/\\/g, '/');
    if (allowedSource && relativePath !== allowedSource) {
      continue;
    }
    const title = path.basename(filePath, path.extname(filePath));

    fileChunks.forEach((chunkTextValue, index) => {
      chunks.push({
        id: `${relativePath}:${index}`,
        source: relativePath,
        title,
        chunkIndex: index,
        text: chunkTextValue,
      });
    });
  }

  return chunks;
}

export function chunkUploadedDocument(text, title = 'Uploaded document') {
  const fileChunks = chunkText(text);
  return fileChunks.map((chunkTextValue, index) => ({
    id: `${title}:${index}`,
    source: title,
    title,
    chunkIndex: index,
    text: chunkTextValue,
  }));
}
