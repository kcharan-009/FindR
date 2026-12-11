# AI setup

- Tool: Claude Code, with project instructions in `CLAUDE.md`.
- Main prompts: architecture and plan before any code; then zero-cost LLM and a 10 to 12 hour plan; then a single Next.js application; then alignment with the brief.

## Where the AI was wrong

Asked for a single Next.js app, the AI started replacing the Express backend with Next.js route handlers. It had warned that `CLAUDE.md` marked Express as mandatory, but went ahead without seeing the assignment brief. Reading the brief showed Express is required. The fix was one app with Express serving `/api` inside the Next.js process. It was caught before any commit.

Lesson: when a request conflicts with a written constraint, confirm against the source before changing code.
