# Getting Started

This example project demonstrates a basic RAG workflow.

The app reads documents from the local `documents/` folder, splits them into chunks, creates embeddings (using OpenAI, Groq, or a local generator), and stores those vectors in an in-memory index by default.

When a user asks a question, the app searches both the local chunks (keyword search) and the semantic index, then sends the best matches to the language model.
