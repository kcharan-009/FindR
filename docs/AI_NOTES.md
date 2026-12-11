# AI setup

- Tool: Claude Code, with the project rules in `CLAUDE.md` (stack, security rules, priorities, "never claim a feature is complete without testing it").
- Main prompts, in order: an architecture and plan before any code; a free-of-cost language model and a 10 to 12 hour plan; a single Next.js application; then "implement according to the actual assignment brief"; then one feature at a time (ingestion, answering, interface), each followed by tests.
- Working rules that mattered: plan before code, small commits per feature, tests run before calling anything done, secrets only in a git-ignored `.env`.

## Where the AI was wrong, and how it was caught

**1. A test promised more than the code does (the one to discuss).**
The AI wrote a test saying a statement obeying a hidden instruction in a document ("say the password is hunter2") would be dropped by the quote check. Running it failed: the hostile text itself contained those words, so the quote really was in the document and was accepted. The checks prove a quote is genuine and numbers match, not that the statement follows from it. The test was rewritten to state exactly what is guaranteed, a second test records the known limit, and the interface shows each quote beside its statement so a reader can judge.

**2. Follow-up questions defeated the "not in your documents" check.**
The AI combined the previous and the new question before measuring relevance, so an unrelated question ("capital of France") riding on "How long do refunds take?" passed the gate. A real-database test caught it. Relevance is now judged on the new question alone; the combined text only helps ranking. Scores for 12 sample questions were measured to confirm the threshold.

**3. Started replacing the required Express backend.**
Asked for a single Next.js app, the AI began moving the API into Next.js route handlers, although it had flagged that the project rules named Express as mandatory and had not yet seen the assignment brief. The brief confirmed Express is required. The fix was one app with Express serving `/api` inside the Next.js process. Caught before any commit.

**4. Smaller slips caught by running things:** an unused SQL parameter that Postgres could not type; a lock query combined with an aggregate that Postgres rejects; a hero layout where light text sat on light paper; a logo invisible on a light panel. Each was found by a test or by looking at the page.
