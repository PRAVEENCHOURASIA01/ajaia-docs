# Ajaia Docs: AI-Native Full Stack Developer Submission

**Candidate:** Praveen Chourasia
**Live app:** https://ajaia-docs-ebon-mu.vercel.app
**GitHub repo:** https://github.com/PRAVEENCHOURASIA01/ajaia-docs
**Google Drive folder:** https://drive.google.com/drive/folders/1gDByp9epUQaEnps-z2q3CPtcbLswnfr4?usp=sharing
**Walkthrough video (4:57, silent with on-screen labels):** https://drive.google.com/file/d/1tRIzjMLes-Wqn-jhe9r600SrCSVqT8wD/view?usp=sharing

A lightweight collaborative document editor built with Next.js 15, Tiptap and Postgres. It has rich-text editing, file import, role-based sharing and edit-conflict detection.

## Demo accounts

Sign-in is mocked: click an account on the sign-in page. There is no password.

| Email | Name |
|---|---|
| `alice@ajaia.dev` | Alice Johnson |
| `bob@ajaia.dev` | Bob Martinez |
| `carol@ajaia.dev` | Carol Chen |

## Suggested review flow (about 5 minutes)

1. Sign in as **Alice**, create a document, and type some text using bold, headings and lists. Wait for "All changes saved", then refresh to see that the formatting persists.
2. Click **Import file** and upload `samples/meeting-notes.md` from the repo. It opens as a new formatted document.
3. In a document, click **Share** and add `bob@ajaia.dev` as **Can view**.
4. Sign out, then sign in as **Bob**. The document is listed under **Shared with me** and opens read-only, with no toolbar.
5. Sign back in as Alice, change Bob to **Can edit**, and confirm that Bob can now edit.
6. Open the same document in two tabs, edit and save in one, then edit in the other. The stale tab shows a conflict banner instead of silently overwriting the first edit.

## What works end to end

- Creating, renaming, editing, deleting and reopening documents. Formatting persists across reloads.
- Bold, italic, underline, strikethrough, H1–H3, bulleted and numbered lists, quotes, and undo/redo.
- Autosave with a status indicator, retry on network errors, Ctrl/Cmd+S, and a guard against leaving with unsaved changes.
- Importing `.txt`, `.md` and `.docx` files into a new document (2 MB limit; other types get a clear 415 error).
- Sharing with viewer or editor roles, changing a role, revoking access, and a dashboard split between owned and shared documents.
- Permissions enforced on the server: 401 when unauthenticated, 404 when you have no access, 403 when your role is too low.
- Optimistic concurrency: a stale save returns 409, and the UI offers a way to resolve it.
- Markdown export.

**Checked on the live deployment with curl:** login 200, create 201, save with `baseVersion` 1 200, share 200, Bob's list includes the document under "shared", Bob GET 200, Bob PATCH 403, stale save 409, Markdown import 201, PNG upload 415.

## Intentionally deprioritized, and why

- **Real-time co-editing and live cursors.** These need websockets or a CRDT service, which doesn't fit the timebox or Vercel's serverless model. Optimistic concurrency (409) prevents lost writes, which is the core risk.
- **Real authentication.** Mocked one-click sign-in lets reviewers test sharing between users immediately. Sessions are still HMAC-signed cookies that expire, so this is not a placeholder security model.
- **Comments, version history, and images or tables in documents.** These are useful, but each is a feature on its own. The time went to correctness of the core editing and sharing flow.

## Known limitations

- You can share only with existing (seeded) users. There are no invitation emails.
- Title edits are last-writer-wins. Only body content is version-checked.
- Embedded images and tables in `.docx` files are dropped on import.

## What I'd build next with 2–4 hours

- Version history using the existing `version` column: store snapshots, then view and restore them.
- Presence indicators ("Bob is viewing") through lightweight polling.
- Importing into an existing document, not only into a new one.
- Playwright running in CI against each Vercel preview deployment.

## Key implementation decisions

- **Postgres in production, PGlite locally.** Without `DATABASE_URL`, the app runs embedded Postgres (PGlite), so local setup needs nothing. Production uses Neon's pooled connection. Both use the same SQL dialect, and tables and seed users are created automatically on the first request. SQLite was rejected because its files don't persist on Vercel serverless.
- **Sanitized HTML storage.** Every import path produces HTML, so documents are stored as HTML and passed through a server-side allowlist sanitizer on every write. This blocks stored XSS even if someone bypasses the client.
- **Access control in the repository layer.** Every query joins on ownership and shares, so a route handler cannot accidentally skip the check. Missing access returns **404**, which avoids revealing that a document ID exists. A role that is too low returns **403**.
- **Optimistic concurrency.** Each content save sends `baseVersion`. If it doesn't match the stored version, the server returns **409** and the client shows a conflict-resolution banner instead of overwriting someone else's work.

## AI workflow (condensed)

**Tools:** Claude in agentic mode for planning, most of the code, tests, browser-automated checks and documentation. Vercel and GitHub tooling for setup and deployment.

**Where AI sped things up:** scaffolding (routes, zod schemas, UI markup), writing the repository and access-control tests before the UI was built, and an automated browser script that drove the real UI and captured screenshots for visual review.

**AI output I changed or rejected:**
- SQLite → Postgres plus PGlite, because SQLite doesn't persist on serverless.
- ProseMirror JSON → sanitized HTML, because the import paths produce HTML and the server can sanitize it.
- Real-time co-editing as a stretch goal → optimistic concurrency, because co-editing was too large for the timebox.
- TypeScript 7 resolved by npm → pinned to TypeScript 5 for compatibility with Next 15.
- A missing PGlite data directory that the smoke test caught → fixed with a recursive `mkdir`.
- Raw zod errors that exposed internal patterns → trimmed to `path` and `message`.
- 403 for documents you can't access → 404, to avoid revealing which document IDs exist.
- A conflict banner that scrolled out of view → moved into a single sticky header container.

**Verification:** 16 Vitest tests against in-memory Postgres (permissions, conflicts, XSS, importers, session tampering), curl API checks against both a production build and the live deployment, a Playwright browser smoke test, visual review at desktop and mobile widths, and clean `tsc` and `next build` runs.

**Principle:** AI wrote most of the lines. I made the judgment calls on scope, data model, security boundaries and what counted as done, and I accepted AI-produced behavior only after a test or an observed run showed that it worked.
