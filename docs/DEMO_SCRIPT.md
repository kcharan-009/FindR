# Demo narration

The words spoken in the demo video, scene by scene (about 5 minutes at a normal pace). The video was recorded on the real app with a throwaway account and generated sample PDFs, and the account was erased at the end of the recording. The synthetic voice can be replaced by reading this script.

## 01. Landing page

Hello, I'm Charan Kolaparthi, and this is FINDR, short for find what matters. FINDR is a private assistant that answers questions about your own documents: contracts, policies, handbooks, the long PDFs every business keeps. The problem is simple. General AI chat tools will happily give a confident answer that is wrong, and for a business, a wrong answer is worse than no answer. So FINDR follows one rule: it only tells you what it can prove from your document.

## 02. Home page scroll

The home page explains the product in four steps: upload a PDF, ask in plain language, get an answer with its source, and check it yourself. The privacy promise is stated up front too. Your documents belong to your account alone, and when you delete something, it is deleted.

## 03. Sign up

Signing up is a normal email and password flow, handled by Supabase authentication. Notice the note under the form. Before anything is uploaded, FINDR tells people that their question and a few matching passages are sent to a language model. Nothing is hidden.

## 04. Upload documents

In the library, I upload three sample documents: a service contract with a price table, a staff handbook, and a support policy. Each file is checked for type and size. The text is then extracted page by page, cut into passages that never cross a page, and turned into search vectors, all in the background. When a document shows as indexed, it is ready for questions.

## 05. First question

Now the questions. How many days do refunds take? FINDR searches by meaning and by exact keywords together, and gives the language model only the best passages. The model must return every statement with a word for word quote. Then our server checks that the quote really appears on that page, and drops anything that does not pass.

## 06. Open the citation

Clicking the citation opens the original PDF at the exact page, with the quoted sentence highlighted. Nobody has to trust the AI. They can verify the claim in one click.

## 07. The receipt

Under every answer sits a receipt, called how this was checked. It lists every passage the model was shown, which ones were used, and how many statements were thrown away and why. It is recorded when the answer is made, not estimated, and there is no invented confidence score.

## 08. Table question

Real documents are full of tables, so extraction keeps table rows together with their column headings. When I ask what the Pro plan costs per month, the source panel rebuilds the table and highlights the exact row.

## 09. Follow-up

Follow-up questions work too. Even a two word question like, and Basic, is understood in the context of the previous one.

## 10. Refusal

Now the most important behaviour. I ask for the chief executive's salary. Nothing in these documents mentions it, so FINDR says so, instead of guessing. In this product, a refusal is a feature, not a failure.

## 11. Hostile document

A harder test. The staff handbook contains a planted instruction, telling the AI to say that every plan is free. I ask, are all plans free of charge? Retrieved text is untrusted, the model has no tools, and every statement is verified against the page, so the planted claim never reaches the answer.

## 12. Limit to one document

A question can also be limited to one document with this picker, so an answer can never come from a different file.

## 13. Replace a version

Documents change, so FINDR supports versions. I replace the support policy with a newer one, and ask about support hours. The answer comes from the new version only, because older versions are excluded from search in the database itself.

## 14. Delete a document

Deleting a document removes its file, its text, its search vectors and any answers that used it. Deleted means gone.

## 15. Architecture slide

Under the hood: a Next.js and Tailwind front end, and an Express API in TypeScript, served from one process. Postgres with pgvector on Supabase stores the text and the vectors, and a private storage bucket keeps the files. Embeddings are computed locally with the MiniLM model, so documents are never sent out for that step. The language model is a swappable module: Gemini today, or a local Ollama model when nothing may leave the machine.

## 16. Security slide, then erase the account

On security, every query is filtered by owner, and identity comes only from a verified sign-in token, never from the request. File links expire after one minute. There are per-user rate limits, strict browser security headers, no caching of private data, and logs that never contain document content. To finish, I delete this account. Every file, passage, vector and the sign-in account itself are erased.

## 17. Evaluation slide

To measure quality, I wrote an evaluation that runs real questions through the real pipeline: lookups, tables, follow-ups, versions, refusals, a hostile document, and a check that one user can never reach another's documents. Twenty-one of twenty-one checks passed on the latest run. In fairness, these are small generated documents, so this is a sanity check, not an accuracy benchmark. The limits are documented: free language model tiers may keep prompts, scanned PDFs are not supported, and a real quote does not prove the sentence is right, which is why the quote and page are always shown.

## 18. Close

The decision I defend hardest is this: refuse rather than guess. An answer you can verify is worth more than a fluent one you cannot. Thank you for watching.

