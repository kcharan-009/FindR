# FINDR: find what matters in your documents

Upload PDFs, ask questions in plain language, and get answers that show the page and the exact words they rely on. If the documents don't say, the app says so instead of guessing.

TypeScript throughout. Next.js and Tailwind CSS for the interface, an Express API, Supabase (Postgres with pgvector, Auth, Storage). One process, one port: Express serves `/api/v1` and hands everything else to Next.js.

## Run it

You need Node 22 or newer and a free Supabase project.

1. **Supabase.** Create a project. Under Authentication, Sign In / Providers, switch **Confirm email** off, so new users can sign in at once. Note the project URL, the publishable key, the secret key (copy it with the copy icon, it is about 40 characters) and the **session pooler** connection string with your database password in it.
2. **Language model.** Any OpenAI-compatible chat endpoint works. A free Gemini key from Google AI Studio is enough. Groq and local Ollama also work; see `.env.example`.
3. **Configure.**
   ```
   copy .env.example .env      (then fill in the values)
   npm install
   npm run db:migrate
   ```
4. **Start.**
   ```
   npm run serve               (builds, then starts on http://localhost:3000)
   ```
   For development, `npm run dev`. The first upload downloads the embedding model (about 25 MB), which takes a few seconds.

`npm test` runs the tests. Tests marked as integration use the database in `.env`: they create two temporary users and delete them afterwards, so use a project you don't mind them touching.

A `Dockerfile` is included for deployment. It has **not been built or run**, because Docker is not available on the development machine.

## How it works

```
Browser ── sign in ──> Supabase Auth
   │  REST + server-sent events, Bearer token
   v
server.ts ── /api/v1 ──> Express: auth, validation, ingestion queue, answering
          └─ the rest ─> Next.js pages
   v
Supabase Postgres + pgvector · private Storage bucket · language model
```

### Ingestion
1. Upload is checked: PDF signature (not the file name), size at most 20 MB, one pending version per document, no duplicate of a file you already have.
2. The file goes to private storage under `userId/documentId/versionId.pdf`; a version row is queued.
3. A background worker, one job at a time, reads each page with pdf.js and **rebuilds table rows from text positions**, so a row like `Pro | 25 USD per month | 5` stays together.
4. Text is cleaned (null bytes, soft hyphens) and cut into chunks of about 200 tokens with 40 overlap, **never crossing a page**, so every citation has an exact page. When a chunk starts mid-table, the column titles are repeated.
5. Chunks are embedded locally with all-MiniLM-L6-v2 (384 values) and saved in one transaction together with the switch to the new version. Nothing is searchable before that commit.
6. Interrupted work resumes on startup. Failures are recorded with a reason (password protected, damaged, no text, too many pages).

### Answering
1. **Search** the user's current documents two ways: by meaning (cosine similarity) and by exact words (Postgres full-text), merged with reciprocal rank fusion. The exact-word search is there for names, codes and numbers, which small embedding models handle poorly.
2. **Refuse early.** If the new question alone is not close enough to anything (similarity below 0.25), the model is never called.
3. **Ask the model** for short statements, each with a source number and a word-for-word quote. Document text is sent inside tags and declared untrusted.
4. **Verify on the server.** A statement is kept only if its quote appears word for word in the cited passage, and every number in the statement appears in the quote. Everything else is dropped, and the user is told how many statements were left out.
5. If nothing survives, the answer is "I couldn't find this in your documents, so I won't guess."
6. Citations (document, version, page, quote) come from stored data, never from the model.

### Versions and deletion
- A new version is processed beside the old one, which stays answerable. When the new one is ready, one transaction switches over, deletes the old chunks and clears quotes saved from the old version. Retrieval joins on the document's current version, so an old version cannot appear.
- Delete hides the document at once, removes every stored file, then deletes the rows (versions, chunks, embeddings, sources). Chat answers that used the document are replaced with a notice. If file deletion fails, the request fails and can be retried; startup also finishes interrupted deletions.

### Database
`profiles`, `documents`, `document_versions`, `chunks` (text, page, `vector(384)`, full-text column), `conversations`, `messages`, `message_sources` (every passage given to the model, with a flag for the ones cited). Composite foreign keys make it impossible to attach a chunk or version to another user's document. See `supabase/migrations`.

## Decisions and trade-offs

- **Verified quotes instead of streamed text.** The user said a wrong answer is worse than none, so nothing is shown before it is checked. The cost: answers appear all at once after a few seconds, not word by word. This is the decision I would defend hardest.
- **Express inside the Next.js process.** One command and one port, no CORS. The cost: it can't run on Vercel-style serverless hosting, and heavy ingestion shares a process with page serving.
- **All data access through the API.** The browser only signs in. Row-level security is on with no policies, which blocks Supabase's public API. The server connects with a role that bypasses it, so isolation depends on the `user_id` filter in each query, the composite keys, and tests, not on RLS.
- **No vector index.** An exact scan filtered by user is accurate and fast at this size. Approximate indexes with a user filter can quietly return too few results.
- **Local embeddings, hosted language model.** Embeddings cost nothing and keep document text on the server. Answers need a stronger model than an 8 GB laptop can run, so the model is a replaceable adapter (primary plus optional fallback). Document excerpts go to that provider; free tiers may log or train on them, so use non-sensitive documents.
- **Earlier answers are not sent back to the model.** Only the previous question is, for follow-ups. This keeps text from replaced versions out of new answers.
- **Background queue in the process, state in the database.** No Redis. Simple and restart-safe; the cost is one job at a time.

## What I chose not to build

OCR for scanned PDFs (they fail with a clear message); formats other than PDF; sharing or teams; a re-ranking model; streaming text; answer history search.

## Showing the checking

- **How this was checked.** Under every answer, an expandable receipt lists the passages the model was given (document, page, version), which were used, how many statements were kept, and how many were left out and why (quote not on the page, number not in the quote, bad passage reference). It also says whether a refusal happened before the model was asked (nothing close enough) or after (nothing found, or nothing could be verified). All of it is recorded when the answer is made (migration `003_receipt.sql`), none of it is estimated, and there is no confidence score. Answers from before this feature have no recorded reasons, so they show a plain summary.
- **Tables as tables.** When a cited passage contains a table, the source panel rebuilds it as a real table and highlights the row that holds the quoted words, next to the page itself. The table is rebuilt from the extracted text, not from the page layout, so merged cells are not reproduced.
- **Ask one document.** A picker above the question box limits a question to chosen documents. "Ask about this document" in the library opens a chat limited to that file. The limit is applied inside the database query and always together with the owner filter.

## Production pages and search

- **Error pages:** a styled 404, a runtime error page (shows only a reference code, never the error text, because it could contain document text), a last-resort page for when the page frame fails, and a loading screen. API errors stay JSON.
- **Search and sharing:** page titles and descriptions, canonical addresses, Open Graph and Twitter preview image (generated), `robots.txt`, `sitemap.xml`, a web app manifest and structured data on the home page. The signed-in app is marked noindex and disallowed in `robots.txt`. Set `NEXT_PUBLIC_SITE_URL` to the real address when deploying, or links in search results will point at localhost.
- **Privacy and terms pages** describe what the app actually does, including what is sent to the language model. They are plain-language and are not legal advice.
- **Footer credit:** the author's name, plus a resume link that appears once `public/Charan-Kolaparthi-Resume.pdf` exists.

Checked by hand in the browser: the 404 page and its status code, the privacy page and footer, and that every new route responds. A production build was not rerun after this change.

## Evaluation

`npm run eval` runs 21 questions plus a cross-user isolation check through the real pipeline (production retrieval on the real database, local embeddings, the real language model) against three small generated PDFs, then writes [docs/EVAL_REPORT.md](docs/EVAL_REPORT.md) with every question, the response and why it passed or failed. It is not part of `npm test` because it calls the language model and takes about two minutes.

The latest run passed all 21 checks. The first run had one failure: a short follow-up such as "And Basic?" was refused, because relevance was judged on the new question alone. Questions of four words or fewer that follow another question are now judged together with it, which fixed that case. A topic change ("And the weather?") is still refused, since the answer must still be found and quoted word for word in a page. Longer vague follow-ups ("what about the other one?") may still be refused. The set is small and simple, and a run can differ because the model is not deterministic, so treat it as a sanity check, not an accuracy figure.

## Biggest risks

- **A real quote does not prove a correct statement.** The checks prove the quote is on the page and numbers match. They can't prove the sentence follows from the quote, or that a document's own hostile instruction wasn't repeated. That is why the quote and page are shown next to each statement. A test records this limit.
- **Prompt injection** is reduced, not eliminated: untrusted tags, no tools for the model, answers rendered as plain text, and verification. A hostile document can still lead the model to quote the hostile text itself.
- **Extraction quality.** Multi-column page layouts are read across columns; scans yield nothing; complex tables with merged cells may lose structure.
- **Answer quality is only lightly measured.** The relevance threshold was chosen from 12 example questions (related scored 0.39 to 0.87, unrelated 0.11 or less). There is no proper evaluation set. English only. A vague follow-up such as "what about the other one?" may be refused.
- **Third-party processing and free tiers.** Excerpts go to the language model provider; free limits are small and change; Supabase free projects pause when idle.
- **Deletion has limits.** Backups kept by Supabase and logs kept by the model provider are outside the app's control.
- **Not load-tested.** Behaviour with very large PDFs, many users, or slow models is unmeasured.

## Security and privacy

**What protects each user's data**

- Every API route needs a valid Supabase sign-in token. The server checks its signature, issuer and audience, and takes the user ID only from the token. A user ID in a request body, query or header is never read.
- Every query filters on the owner's ID, and foreign keys tie chunks, versions and messages to the same owner. Other users' IDs give "not found", not "forbidden". Row-level security is on for every table with no policies, so the database's public REST interface returns nothing.
- Stored PDFs are in a private bucket. A file is only reachable through a link that lasts 60 seconds and is issued after an ownership check.
- All SQL is parameterised. Uploads are checked by size and file signature, names are cleaned, and the PDF parser runs with embedded fonts and extra fetching off.
- Nothing the API returns can be cached: `Cache-Control: no-store` on every API response and on the signed-in page. The source viewer fetches the PDF with no-store too, so a copy is not kept on disk by the browser.
- Pages send a Content-Security-Policy (scripts from this site only, no framing, connections only to this site and Supabase), HSTS in production, a restrictive Permissions-Policy and the usual nosniff and referrer headers.
- Rate limits are counted per signed-in user: 60 requests a minute to documents, 10 uploads, 15 questions, and 3 account deletions an hour.
- Errors are logged by kind and message only. Questions, passages, file contents and database row values are never written to logs.
- Users can delete one document, one conversation, or their whole account. Account deletion removes stored files, extracted text, embeddings, conversations and the sign-in account.
- No secret reaches the browser: the browser bundle holds only the public Supabase URL and publishable key. `.env` is git-ignored and was never committed (checked across the full history).

**What the language model sees**

To write an answer, the server sends the user's question, the previous question in that conversation, and up to six short passages from the user's own documents. It does not send whole documents, file names, document titles, the email address or the user ID. Embeddings are computed locally and never leave the server. FINDR stores nothing at the model provider, but the provider receives that text. Read your provider's retention terms: for example, free Gemini API tiers may use prompts to improve Google's products. For sensitive documents use a paid tier with no-training terms or a local model (Ollama, set in `.env`), in which case nothing leaves the machine.

Answers are shown as plain text with no links or images, so a hostile document cannot make the page load an outside address, and every statement is checked against the stored text before it is shown.

**Known limits**

- A sign-in token stays valid until it expires (about an hour) even after sign-out, because tokens are checked offline.
- The server connects to the database with a role that bypasses row-level security, so isolation depends on the owner filters in the code. Tests cover them, but a least-privilege database role would be a stronger second layer.
- Email confirmation is off in the Supabase project so reviewers can sign up instantly. That means an email address is not proven to belong to the person who registered it, and sign-up can reveal whether an address is already registered. Turn it on for real use. Also raise the minimum password length in Supabase (the form asks for 8, the project default is 6).
- Behind a proxy, set `TRUST_PROXY=1`, or all users share one IP for the global rate limit.
- A hostile PDF could make the parser slow; page and size limits bound it, but there is no hard per-file timeout.
- The page policy keeps `'unsafe-inline'` for scripts because Next.js needs it; a nonce-based policy would be stricter. The signed-in source viewer under this policy was not tested with a live account.
- Backups kept by Supabase and logs kept by the model provider are outside the app's control.

## Testing

`npm test` runs unit tests (text extraction including tables, chunking, quote verification, queue, token checks, highlighting) and integration tests against the real database and the real embedding model, with file storage held in memory and the language model scripted. Those cover ownership on every document and chat route, the recorded reasons behind each answer, per-user upload limits, full account erasure that leaves other users untouched, replacement, deletion while processing, redaction, and only-current-version search. A separate script, `scripts/try-model.ts`, runs the real model on fixed passages. Real file storage was checked with `scripts/check-storage.ts`.

Not covered by automated tests: the browser interface (checked by hand), the Dockerfile, and the real JWT sign-in path against a live Supabase user (the token check is unit tested with generated keys).

## Repository guide

`server.ts` entry · `src/server` API, ingestion, retrieval, providers · `src/app`, `src/components` interface · `src/shared` API types · `supabase/migrations` schema · `test`, `scripts` · `docs/ARCHITECTURE.md` (planning notes; the code and this file are the source of truth) · `docs/AI_NOTES.md` and `CLAUDE.md` (how AI was used).

## Design system

FINDR's interface is built from a small set of tokens and components, so every screen shares one look.

- **Tokens** live in `src/app/globals.css` (`@theme`): midnight surfaces, silver text, and a single brass accent that is only used for things that were *found* (citations, highlights, primary actions). Status colours are mint, amber and rose.
- **Type:** Bricolage Grotesque for the interface and headlines, Newsreader for answers and quotes, so reading text looks different from controls.
- **Logo:** `src/components/brand/Logo.tsx`. The mark is an F whose middle arm ends in a lens. It has dark, light and single-colour variants, and `src/app/icon.svg` is the favicon.
- **Components:** `src/components/ui` (button, input, dialog/sheet, dropdown, tooltip, toast, progress, skeleton, empty and error states) are built on Radix primitives and styled from the tokens. `src/components/evidence` holds the citation marker.
- **Motion:** only transform and opacity animate. The hero is CSS 3D (no WebGL), plays once, then pauses off screen. Everything respects `prefers-reduced-motion`. No scroll library is used; native smooth scrolling is enough.
- **Added dependencies:** `lucide-react` (icons), `@radix-ui/react-{dialog,dropdown-menu,tooltip}` (accessible overlays), `sonner` (toasts), `class-variance-authority`, `clsx`, `tailwind-merge` (component variants).

### What was and was not checked in the redesign

Checked in a browser: landing page at 1440, 1280, 768 and 390 px wide; sign-in/register page; the app shell, library, research view and source inspector at desktop and phone widths, using mocked API data and a generated sample PDF (a temporary harness, since removed). Type check, production build and the 61 existing tests pass.

Not checked: the signed-in flows against the real backend after the redesign (sign-up, upload, processing, chat, versioning, deletion), because that needs a live account. The backend and API contracts were not changed. There is no lint script in this project.
