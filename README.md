# Basic RAG App

This project is a simple Retrieval-Augmented Generation app built with Node.js.

It keeps the workflow intentionally small:

- Documents live directly in the backend project folder under `documents/`
- Documents are chunked and embedded with OpenAI
- Embeddings can be provided by OpenAI, Groq, or a local deterministic generator for offline testing
- Vectors are kept in a simple in-memory index by default for local development
- Retrieval uses both keyword search and semantic similarity search
- A single API endpoint returns a generated answer with supporting sources

## Folder Structure

- `documents/` raw source documents you want the app to use
- `scripts/` one-off scripts such as ingestion
- `src/` application code

## Setup

1. Install dependencies.

   ```bash
   npm install
   ```

2. (Optional) Create a Pinecone index if you want to use Pinecone — otherwise the app uses an in-memory index.

   If using Pinecone, use the Pinecone console to create an index with:

   - Index name: `basic-rag` or your own value
   - Metric: `cosine`
   - Dimension: `1536` for `text-embedding-3-small`

3. Create a `.env` file from `.env.example` and fill in your keys.

4. Add your documents to the `documents/` folder.

   Supported files: `.md`, `.markdown`, `.txt`

5. Load the documents into the app's index (in-memory by default).

   ```bash
   npm run ingest
   ```

6. Start the API.

   ```bash
   npm run dev
   ```

## API

### Health Check

`GET /health`

### Ask a Question

`POST /ask`

Example request:

```bash
curl -X POST http://localhost:3000/ask \
  -H "Content-Type: application/json" \
  -d "{\"question\":\"What is this project about?\"}"
```

Example response fields:

- `answer` the generated response
- `sources` the chunks used to answer

## Notes

- There is no file upload flow.
- If you change documents, run `npm run ingest` again.
 - The app will run without external services: keyword search works out-of-the-box and semantic retrieval uses the configured embedding provider (or local embeddings for offline).
