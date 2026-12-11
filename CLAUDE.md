# ViralLens – Project Instructions

## 1. Project Objective
Build a production-minded, multi-user AI document chat application using Retrieval-Augmented Generation (RAG).

Users must be able to:
- Register and log in.
- Upload and manage PDF documents.
- Ask natural-language questions about their documents.
- Receive grounded answers with document and page citations.
- Replace document versions.
- Delete documents and all associated data.

## 2. Mandatory Technology Stack
- Frontend: Next.js App Router, React, TypeScript.
- Styling: Tailwind CSS.
- Backend: Node.js, Express.js, TypeScript.
- Database: PostgreSQL with pgvector.
- Authentication: Supabase Auth.
- File storage: Supabase Storage.
- PDF extraction: PDF.js or a suitable TypeScript-compatible library.
- LLM: Provider-independent integration, initially Ollama for local development.
- Embeddings: all-MiniLM-L6-v2 initially.

Use TypeScript throughout. Do not introduce Python services unless explicitly approved.

## 3. Architecture
Maintain a clean separation between:
- Frontend application
- Express API
- Authentication and authorization
- Document processing pipeline
- Embedding generation
- Vector retrieval
- LLM answer generation
- Database and storage access

Keep AI provider integrations modular so that models can be replaced without rewriting business logic.

## 4. RAG Requirements
Implement:
1. PDF upload and validation.
2. Text extraction with page-level metadata.
3. Text chunking with configurable overlap.
4. Embedding generation.
5. Vector storage using pgvector.
6. Similarity-based retrieval.
7. Context-grounded LLM responses.
8. Source citations with document name and page number.
9. Explicit insufficient-information responses.

Never allow the LLM to invent citations.

## 5. Security Requirements
- Enforce authentication on protected APIs.
- Enforce user-level document ownership on every operation.
- Never trust user IDs supplied by the frontend.
- Validate uploaded file types and sizes.
- Protect against prompt injection in uploaded documents.
- Treat retrieved document content as untrusted data.
- Never expose API keys or service-role secrets to the frontend.
- Delete files, chunks, embeddings and metadata when documents are deleted.
- Ensure previous document versions cannot appear in current retrieval results.

## 6. Engineering Standards
- Use modular, maintainable code.
- Avoid unnecessary abstractions and dependencies.
- Use strict TypeScript.
- Validate API inputs.
- Implement meaningful error handling.
- Add tests for critical business logic and security.
- Avoid mock implementations in production paths.
- Never hardcode secrets.
- Never claim a feature is complete without testing it.

## 7. Development Workflow
Before implementing a major feature:
1. Understand the requirement.
2. Inspect the existing project.
3. Explain the proposed approach.
4. Identify files and database changes.
5. Identify risks and edge cases.
6. Implement incrementally.
7. Run relevant tests and type checks.
8. Summarize changes and remaining issues.

Do not rewrite working modules unnecessarily.
Do not install dependencies without explaining why.
Do not make unrelated changes.

## 8. Git Workflow
- Use meaningful commits for completed features.
- Never commit secrets, .env files or credentials.
- Maintain .env.example with placeholder variable names.
- Keep the main branch in a working state.

## 9. Important Product Priorities
Priority order:
1. Correctness of RAG answers.
2. User data isolation and privacy.
3. Reliable document processing.
4. Correct citations.
5. Document versioning and deletion.
6. Good user experience.

## 10. Documentation
Maintain README.md with:
- Setup instructions.
- Architecture overview.
- Database schema.
- Environment variables.
- RAG pipeline explanation.
- Technical decisions and trade-offs.
- Features intentionally excluded.
- Known limitations and risks.
- Testing instructions.

Be honest about implementation limitations. Never fabricate test results.
