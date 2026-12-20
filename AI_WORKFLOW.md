# AI workflow note

## Tools used

- **Claude (Anthropic), agentic mode:** used to plan scope, generate most of the code, run the test suite, run the browser-automated checks, and draft the documentation, all in a sandboxed Linux workspace with Node and headless Chrome.
- **Vercel / GitHub connectors:** used for repo setup and deployment.

## Where AI materially sped things up

- **Scaffolding and boilerplate.** API route handlers, zod schemas, CSS and dialog markup took minutes instead of hours.
- **Writing the test suite alongside the core logic.** The repository and access-control tests were written *before* the UI and passed on the first run, so the UI was built on verified behavior.
- **End-to-end verification.** An automated browser script drove the real UI (create → format → refresh → share → viewer read-only → import → two-tab conflict) and captured screenshots. Visual issues were caught from those screenshots rather than from manual clicking.

## AI output that was changed or rejected

| What was proposed or generated | What happened | Why |
|---|---|---|
| SQLite for persistence | **Rejected** in favor of Postgres plus PGlite | SQLite files don't persist on Vercel serverless. PGlite keeps local setup at zero while using the same SQL dialect as production. |
| Storing ProseMirror JSON | **Rejected** in favor of sanitized HTML | Every import path produces HTML anyway, export is simpler, and a server-side allowlist closes stored XSS even if the client is bypassed |
| Real-time co-editing as the stretch goal | **Rejected** | Too large for the timebox and needs websockets. Replaced with optimistic concurrency (409 on stale saves), which prevents lost writes. |
| `npm install` resolving TypeScript 7 | **Pinned to TypeScript 5** | TS 7 isn't what Next 15's type-check integration targets. Avoided a toolchain risk. |
| PGlite data directory | **Bug found and fixed** | The first server run failed because the nested `.data/pglite` directory didn't exist. The fix was a recursive `mkdir`. The smoke test caught it, not the unit tests, since those run in memory. |
| Validation error responses | **Trimmed** | The raw zod issues leaked internal regex patterns to clients. Now only `path` and `message` are returned. |
| Sticky header layout | **Changed** | Screenshots showed the conflict banner scrolling out of view on long docs. Header, toolbar and banners were grouped into one sticky container. |
| Returning 403 for documents you can't access | **Changed to 404** | Avoids revealing that a document ID exists |

## How correctness, UX and reliability were verified

1. **Unit and integration tests (16, Vitest):** the real repository runs against in-memory Postgres. They cover permission boundaries for every role, version conflicts, cascade deletes, XSS stripping, importer edge cases including a real `.docx` generated at test time, and session-token tampering and expiry.
2. **API smoke test with curl against a production build:** unauthenticated → 401, non-shared → 404, viewer edit → 403, stale save → 409, invalid email and empty title → 400, `.png` upload → 415, md/docx import → 201, export → Markdown.
3. **Browser test (Playwright, `scripts/e2e_smoke.py`):** asserts that formatting survives a reload, viewers get `contenteditable=false` and no toolbar, and the conflict flow works across two tabs. No console errors besides the expected 409.
4. **Visual review** of screenshots at desktop and mobile widths. Two layout issues were fixed as a result.
5. **`tsc --noEmit` and `next build`** are clean.

## Principle

AI wrote most of the lines. The judgment calls were scope, data model, security boundaries, what to cut, and what counted as "done". Every AI-produced behavior was accepted only after a test or an observed run showed it worked.
