# ViralLens: Architecture and Implementation Plan

Status: approved and in progress. Section 11 records what the assignment brief changed and wins over earlier sections.

## 0. Starting state

The folder held only `CLAUDE.md`. The laptop is a Ryzen 3 3250U (2 cores, 4 threads) with 5.9 GB usable RAM and no dedicated GPU. Without Docker, the database is a hosted Supabase project.

## 1. Requirements

### Functional

| ID | Requirement |
|----|-------------|
| F1 | Register, log in, log out |
| F2 | Upload PDFs with type, size and page limits |
| F3 | List documents, view processing status and errors |
| F4 | Ask natural-language questions across all or selected documents |
| F5 | Grounded answers with document name, version and page citations |
| F6 | Explicit "insufficient information" response |
| F7 | Replace a document with a new version |
| F8 | Delete a document and all associated data |
| F9 | Persist chat conversations |

### Non-functional

| ID | Requirement |
|----|-------------|
| N1 | Per-user isolation on every operation; user ID comes only from the verified token |
| N2 | No secrets in the frontend or in git |
| N3 | Uploaded text is untrusted (prompt injection) |
| N4 | Old versions never appear in current retrieval |
| N5 | Replaceable LLM and embedding providers |
| N6 | Strict TypeScript, validated inputs, meaningful errors |
| N7 | Runs on the 8 GB laptop |
| N8 | Reliable ingestion: visible failures, recovery after restart |
| N9 | Tests for critical logic and security |
| N10 | Honest README with limitations |

Priority (from CLAUDE.md): answer correctness, isolation, ingestion reliability, citations, versioning and deletion, UX.

## 2. Architecture

One application, one process, one port:

```
Browser: Next.js pages (Tailwind)
   |  supabase-js: sign up and sign in only
   |  REST + SSE on the same origin, Authorization: Bearer <JWT>
   v
server.ts ── /api/v1/*  -> Express (auth, validation, ingestion worker, RAG)
          └─ everything else -> Next.js
   v
Supabase Postgres + pgvector, private Storage bucket, LLM provider
```

- All data access goes through Express. The browser never queries tables or Storage.
- No separate API service, CORS, Redis, ORM or LangChain.
- Trade-off: a custom server cannot deploy to Vercel, and heavy ingestion shares the process with page serving.

### Folder structure

```
server.ts             Express + Next.js entry point
src/app, components   pages and UI
src/server/           config, http (Express), ingestion, rag, providers, db, storage
src/shared/           API types
scripts/  test/  supabase/migrations/  docs/
```

### Dependencies

| Package | Why |
|---------|-----|
| express, cors, helmet, express-rate-limit | API and basic hardening |
| multer | Multipart upload parsing |
| zod | Input and env validation |
| jose | Verify Supabase JWTs against JWKS |
| pg | Postgres, transactions |
| @supabase/supabase-js | Auth (web), Storage (api) |
| pdfjs-dist | Per-page text extraction |
| @huggingface/transformers | all-MiniLM-L6-v2 in Node via ONNX |
| next, react, tailwindcss | Frontend |
| typescript, tsx, vitest, supertest | Build and tests |

Ollama and hosted LLMs are called with `fetch`, so they need no SDK.

## 3. Database schema

Users live in Supabase's `auth.users`; `profiles` mirrors them.

```sql
create extension if not exists vector;

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  current_version_id uuid,                -- null until first successful ingestion
  deleting_at timestamptz,                -- hides the document immediately
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create table document_versions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null,
  user_id uuid not null,
  version_number int not null,
  status text not null check (status in ('queued','processing','ready','failed','superseded')),
  error_code text,
  storage_path text,                      -- null once purged
  file_name text not null,
  size_bytes bigint not null,
  sha256 text not null,
  page_count int,
  created_at timestamptz not null default now(),
  foreign key (document_id, user_id) references documents(id, user_id) on delete cascade,
  unique (document_id, version_number),
  unique (id, document_id, user_id)
);

-- Only one version of a document can be in flight.
create unique index one_pending_version on document_versions(document_id)
  where status in ('queued','processing');

alter table documents add foreign key (current_version_id, id, user_id)
  references document_versions(id, document_id, user_id)
  deferrable initially deferred;

create table chunks (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null,
  document_id uuid not null,
  user_id uuid not null,
  page_number int not null check (page_number > 0),
  chunk_index int not null,
  content text not null,
  token_count int not null,
  embedding vector(384) not null,
  embedding_model text not null,
  tsv tsvector generated always as (to_tsvector('english', content)) stored,
  foreign key (version_id, document_id, user_id)
    references document_versions(id, document_id, user_id) on delete cascade,
  unique (version_id, chunk_index)
);
create index on chunks (user_id, version_id);
create index on chunks using gin (tsv);

create table conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create table messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  user_id uuid not null,
  role text not null check (role in ('user','assistant')),
  content text not null,
  status text not null default 'complete'
    check (status in ('complete','insufficient','failed','redacted')),
  model text,
  created_at timestamptz not null default now(),
  foreign key (conversation_id, user_id) references conversations(id, user_id) on delete cascade
);

-- Every source given to the model, not only the ones it cited.
create table message_sources (
  message_id uuid not null references messages(id) on delete cascade,
  marker int not null,
  cited boolean not null,
  document_id uuid not null references documents(id) on delete cascade,
  version_id uuid not null references document_versions(id) on delete cascade,
  document_title text not null,
  version_number int not null,
  page_number int not null,
  snippet text,                           -- purged with the version
  primary key (message_id, marker)
);
```

Decisions:

- **Embeddings are a column on `chunks`**, because the relation is 1:1. Changing the embedding model means a migration (if the size differs) and re-indexing.
- **No ANN index.** An exact scan filtered by user is accurate and fast enough for thousands of chunks. HNSW with a per-user filter can silently return too few results. Add it when measurements justify it.
- **RLS** is enabled on every table with no policies for `anon`/`authenticated`, which blocks Supabase's auto-generated REST API. Express connects with a privileged role that bypasses RLS, so isolation in the API comes from `user_id` filters in every query, composite foreign keys, and tests. RLS is not a second guard for the API in this design.

## 4. REST API

Base `/api/v1`. All routes except `/health` need `Authorization: Bearer <Supabase JWT>`. Registration and login are handled by Supabase Auth from the browser.

Errors: `{ "error": { "code": string, "message": string, "details"?: unknown } }`.
Common: 400 `VALIDATION_ERROR`, 401 `UNAUTHENTICATED`, 404 `NOT_FOUND` (also for other users' resources), 429 `RATE_LIMITED`, 500 `INTERNAL`.

| Method and path | Request | Success | Specific errors |
|---|---|---|---|
| GET `/health` | none | 200 `{status, db, llm}` | 503 |
| GET `/me` | none | 200 `{id, email}` | |
| POST `/documents` | multipart `file`, optional `title` | 202 `Document` | 413 `FILE_TOO_LARGE`, 415 `NOT_A_PDF`, 409 `DUPLICATE_FILE` |
| GET `/documents` | `?limit&cursor` | 200 `{items: Document[], nextCursor}` | |
| GET `/documents/:id` | none | 200 `Document & {versions: Version[]}` | |
| PATCH `/documents/:id` | `{title}` | 200 `Document` | |
| POST `/documents/:id/versions` | multipart `file` | 202 `Version` | 409 `VERSION_IN_PROGRESS`, `DUPLICATE_FILE` |
| POST `/documents/:id/versions/:versionId/retry` | none | 202 `Version` | 409 `NOT_RETRYABLE` |
| GET `/documents/:id/file` | none | 200 `{url, expiresIn}` (60 s signed URL) | 409 `NOT_READY` |
| DELETE `/documents/:id` | none | 204 | 502 `STORAGE_DELETE_FAILED` (safe to retry) |
| POST `/conversations` | `{title?}` | 201 `Conversation` | |
| GET `/conversations` | `?limit&cursor` | 200 `{items, nextCursor}` | |
| GET `/conversations/:id` | none | 200 `Conversation & {messages: Message[]}` | |
| DELETE `/conversations/:id` | none | 204 | |
| POST `/conversations/:id/messages` | `{question, documentIds?}` | 200 SSE stream | 409 `NO_READY_DOCUMENTS`, 503 `LLM_UNAVAILABLE` |

SSE events:

```
event: sources  data: {sources: Source[]}
event: token    data: {text}
event: done     data: {message: Message}     // validated text and citations; replaces streamed text
event: error    data: {code, message}
```

```ts
type VersionStatus = 'queued' | 'processing' | 'ready' | 'failed' | 'superseded';
type Version  = { id; versionNumber; status: VersionStatus; errorCode?; fileName; sizeBytes; pageCount?; createdAt };
type Document = { id; title; currentVersion: Version | null; pendingVersion: Version | null; createdAt; updatedAt };
type Source   = { marker; documentId; documentTitle; versionNumber; pageNumber; snippet; score };
type Message  = { id; role; content; status; citations: Source[]; createdAt };
```

## 5. Ingestion and RAG pipeline

### Ingestion

1. **Validate**: size at most 10 MB, `%PDF-` magic bytes, at most 200 pages (configurable). The client filename is never used in the storage path.
2. **Store** at `{userId}/{documentId}/{versionId}.pdf`, insert the version as `queued`, return 202.
3. **Extract** per page with pdf.js. Encrypted, corrupt or text-less (scanned) files become `failed` with a specific code. No OCR.
4. **Clean**: normalize whitespace and Unicode, join hyphenated line breaks, strip control characters.
5. **Chunk** within a single page, so each citation has an exact page. Target about 200 tokens with 40 overlap (configurable), counted with the model's tokenizer. MiniLM truncates at 256 tokens, so larger chunks would be partly unsearchable.
6. **Embed** in batches of 8 to 16.
7. **Commit** in one transaction: insert chunks, mark `ready`, set `current_version_id`.

On startup, versions stuck in `queued` or `processing` are re-queued (their partial chunks cannot exist, because step 7 is atomic).

### Question answering

1. Verify the token; check the conversation and any `documentIds` belong to the user.
2. Build the retrieval query from the question plus the previous user question (handles follow-ups without an extra LLM call).
3. Retrieve, restricted to current versions by the join itself:
   ```sql
   select c.id, c.content, c.page_number, d.id, d.title, 1 - (c.embedding <=> $1) as score
   from chunks c
   join documents d on d.current_version_id = c.version_id and d.user_id = c.user_id
   where c.user_id = $2 and d.deleting_at is null
     and ($3::uuid[] is null or d.id = any($3))
   order by c.embedding <=> $1
   limit $4;
   ```
4. Hybrid search: merge with a Postgres full-text query using reciprocal rank fusion. This helps with names, codes and numbers, where MiniLM is weak.
5. **Gate**: if nothing clears the relevance threshold, answer "insufficient information" without calling the LLM. Calibrate the threshold on a small test set.
6. **Prompt**: the top 4 chunks, labelled `[S1]` to `[S4]`, inside delimiters, declared as untrusted data. The model must cite markers or reply `NOT_FOUND`. Earlier assistant answers are not fed back, which keeps stale-version content out and saves tokens.
7. **Validate**: remove unknown markers. Map valid markers to document and page from our own data; the model never writes titles or page numbers. An answer with no valid marker is reported as insufficient.
8. Persist the message and its sources, send `done`.

Limit of step 7: it guarantees a citation points to a real retrieved passage, not that the passage supports the claim. The UI shows the snippet so the user can check. Page numbers are the PDF's physical pages, which may differ from printed numbers.

### Evaluation

A small fixed set (2 or 3 sample PDFs, about 15 questions, some unanswerable) scored for retrieved page, correct refusal and answer correctness. Used to choose chunk size, threshold and model.

## 6. Auth, ownership, replacement, deletion

**Authentication.** The web app signs in with Supabase and sends the access token. The API verifies signature, issuer, audience and expiry with `jose` and takes `userId` from `sub`. The service-role key stays in the API.

**Ownership.** Every repository function requires `userId` and filters on it. A missing row and someone else's row both give 404. Composite foreign keys stop cross-user parent/child rows. Two-user tests cover every route.

**Replacement.**
1. Upload creates version N+1 as `queued`; version N stays current and answerable.
2. On success, one transaction inserts the new chunks, flips `current_version_id`, marks N `superseded`, deletes N's chunks and clears N's snippets.
3. Then N's file is deleted from Storage; a startup sweep retries any `superseded` version that still has a `storage_path`.
4. On failure, N stays current and the new version shows `failed`.

Version metadata remains as history. Old answers stay in chat, marked as based on an earlier version.

**Permanent deletion.**
1. Set `deleting_at`: the document leaves lists and retrieval at once.
2. Delete all of its Storage objects. On failure, return 502 and keep the rows so a retry (or the startup sweep) can finish.
3. In one transaction: redact every assistant message that had this document among its sources, then delete the document. Versions, chunks, embeddings and sources cascade.

The worker re-checks `deleting_at` before committing. Limits to state in the README: Supabase backups, and any hosted LLM provider's logs, are outside this deletion.

## 7. Local AI strategy

**Embeddings** run inside the API with the quantized all-MiniLM-L6-v2 ONNX model (small download, a few hundred MB of RAM at most). This is practical on this laptop.

**LLM** is the constraint. Candidates for Ollama:

| Model | Approx. size | Expectation |
|---|---|---|
| llama3.2:1b | 1.3 GB | Fastest usable choice; weaker reasoning |
| qwen2.5:1.5b | 1 GB | Similar footprint; compare on the test set |
| 3B and larger | 2 GB+ | Likely to swap; not recommended |

Estimate: tens of seconds to the first token for a prompt of about 1,000 tokens, then a few tokens per second. This will be benchmarked in phase 0.

Settings: `num_ctx` 2048, output cap about 300 tokens, temperature 0.1, `keep_alive` so the model stays loaded, one generation at a time, ingestion paused during generation. For demos, run `next build && next start` instead of the dev server, and close other applications.

**Provider switch** by env: `LLM_PROVIDER=ollama | openai-compatible`, `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY`. The second adapter works with several hosted services. It would give much better answers and speed, but sends document excerpts to a third party.

## 8. Risks

### Technical and performance

| Risk | Mitigation |
|---|---|
| Out of memory or swapping | 1B model, concurrency 1, production build, close apps |
| Slow generation | Streaming, short context, retrieval gate, optional hosted provider |
| Small model ignores citation or refusal rules | Server-side validation, short strict prompt, evaluation set |
| Poor extraction (columns, tables, scans) | Clear failure codes; document the limitation |
| Embedding blocks the event loop | Small batches; move to a worker thread if measured |
| English-only embedding model | Document it |
| Supabase free tier: project pausing, limits, IPv6-only direct DB host | Use the session pooler connection string; check the project before the demo |
| Node 26 is very new for native packages (onnxruntime) | Prove it in phase 0; fall back to Node LTS |

### Security

| Threat | Mitigation |
|---|---|
| Access to another user's data (IDOR) | Ownership filters, composite keys, two-user tests |
| Public Supabase REST access to tables | RLS with no policies; private bucket |
| Prompt injection from PDFs | Untrusted delimiters, delimiter escaping, no tools for the model, only the user's own chunks in context. Reduced, not eliminated |
| Data exfiltration through rendered output | Render answers as plain text: no images, links or HTML |
| Malicious or huge PDFs | Size and page limits, parse timeout, pdf.js eval disabled, patched version |
| Leaked secrets | `.env` ignored, `.env.example`, no service key in web |
| Abuse and resource exhaustion | Rate limits, per-user document quota, question length cap |
| Stale or deleted content in answers | Current-version join, redaction, no assistant history in prompts |

## 9. Revision: zero cost, 10 to 12 hours

This section replaces the earlier plan and decisions. Where it differs from section 7, this section wins.

### LLM at no cost

- One OpenAI-compatible adapter serves Groq, Google Gemini and local Ollama, selected by environment variables.
- Primary and fallback hosted providers: on a rate limit or outage, the API tries the next one before any token is streamed.
- Ollama stays supported but optional, because of this laptop's memory.
- Embeddings stay local (all-MiniLM-L6-v2 from Hugging Face, run in Node), so they cost nothing.
- Hugging Face hosted inference is not relied on: recent third-party reports say free monthly credits were removed.
- Free limits are small and change often. Check each provider's console before choosing the primary.
- Free tiers may log or train on prompts. Use only non-sensitive sample documents and say so in the README.

### UI direction: "the evidence desk"

- Idea: every answer is visibly tied to a page. Clicking a citation opens that PDF page beside the chat with the passage highlighted.
- Palette: ink #0E1324, paper #F6F1E7, highlighter amber #FFB627, teal #1FA79A, coral #FF6B5E (destructive and errors only).
- Type: a serif display face for headings, a clean sans for the interface.
- Parallax and large motion on the landing page only: layered pages with a lens that reveals highlighted text as you scroll. App screens use short transitions.
- Tailwind plus Motion (one added dependency). No 3D library. Respect reduced-motion and keep text contrast readable.

### Plan (11 hours plus 1 hour buffer)

| Phase | Work | Hours | Done when |
|---|---|---|---|
| 0 | Repo, workspaces, env, design tokens; prove embeddings, pdf.js and both LLM keys | 0.75 | All run locally |
| 1 | Migrations, RLS, JWT middleware, login and register | 1.25 | A signed-in user reaches `/me` |
| 2 | Upload, storage, ingestion, document list with status | 2.0 | A PDF becomes `ready` |
| 3 | Retrieval, relevance gate, LLM adapter with fallback, SSE, citations, chat screen | 2.5 | Cited answers and refusals work |
| 4 | Version replacement, deletion, two-user isolation tests | 1.25 | Tests pass |
| 5 | Citation page viewer, visual design, landing page parallax | 2.5 | Checked in the browser |
| 6 | Small evaluation set, README, demo rehearsal and code walkthrough | 0.75 | Setup steps verified |

Phase 5 starts only after phase 4 passes.

Cut from the first version: rename and retry endpoints, document selection in chat, hybrid search (add if time remains), conversation management beyond a simple list. If still short, drop landing page parallax before the citation viewer.

## 10. Decisions needing approval

| # | Decision | Recommendation |
|---|---|---|
| 1 | LLM | Free hosted providers with fallback; Ollama optional (CLAUDE.md names Ollama as the initial provider) |
| 2 | Old versions | Purge file, chunks and snippets; keep metadata |
| 3 | Deleting a document | Redact chat answers that used it |
| 4 | Embeddings storage | Column on `chunks` |
| 5 | Signup email confirmation | Disable for the assignment |
| 6 | UI direction | As above |
| 7 | Live deployment | Only if the assignment asks for it; it is not in the hours above |

## 11. Alignment with the assignment brief

| Brief | Consequence |
|---|---|
| 48 hours from receipt | The 11-hour plan stands; deployment is added |
| Express backend required | Express runs inside the single Next.js app |
| "A wrong answer is worse than no answer" | The model must return a supporting quote per claim; the server checks the quote exists in the cited chunk, else the claim is not shown. This proves the quote is real, not that the reasoning is right |
| "Long PDFs full of tables" | Rows rebuilt from text positions, table headers repeated across chunks, limits raised to 20 MB and 500 pages, hybrid search is now required |
| Documents written by others | Injection tests with a hostile sample PDF |
| Reviewers sign up and use it | Deployed URL needed (one command alone would need their own Supabase keys). Host to be chosen, about 1 extra hour; check its free memory limit against about 300 MB for embeddings plus Next.js |
| Submission | Commit history, README, AI setup with one AI mistake (`docs/AI_NOTES.md`), demo video recorded by you |

Known limit: multi-column page layouts are read across columns.

Decision to defend in the video: **no answer without a verified quote**.
