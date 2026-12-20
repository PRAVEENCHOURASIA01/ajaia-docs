# Ajaia Docs

A lightweight collaborative document editor: create, edit and format documents in the browser, import `.txt` / `.md` / `.docx` files, and share documents with teammates as **viewer** or **editor**.

**Live demo:** see `SUBMISSION.md`
**Architecture and tradeoffs:** [`ARCHITECTURE.md`](./ARCHITECTURE.md)
**AI workflow note:** [`AI_WORKFLOW.md`](./AI_WORKFLOW.md)

---

## Demo accounts

Authentication is mocked with seeded accounts, so no passwords are needed. On the sign-in page, click an account (or type its email).

| User | Email |
|---|---|
| Alice Johnson | `alice@ajaia.dev` |
| Bob Martinez | `bob@ajaia.dev` |
| Carol Chen | `carol@ajaia.dev` |

**Suggested review flow (about 2 minutes)**

1. Sign in as **Alice**, then click **+ New document**. Rename it by clicking the title, then type with headings, bold/italic/underline and lists. Watch the save indicator change to "All changes saved".
2. Refresh the page. Content, formatting and title persist.
3. Click **Share**, add `bob@ajaia.dev` as **Can view**, and add `carol@ajaia.dev` as **Can edit**.
4. Go back to the dashboard. The document shows "Shared with 2 people" under **My documents**.
5. Sign out and sign in as **Bob**. The document appears under **Shared with me** with a "View only" badge. Opening it shows a read-only view with no toolbar. The API also rejects edits with a 403.
6. Sign in as **Carol**. She can edit and rename the document, but she can't reshare or delete it.
7. As anyone, click **Import file** (or drag a file onto the dashboard) and choose one of the files in [`samples/`](./samples). It becomes a new editable document. Run `npm run samples` first to generate `samples/project-brief.docx`.
8. Optional: open the same document in two tabs as Alice and edit both. The second save is rejected with an edit-conflict banner offering **Load their version** or **Keep mine**.

## Features

- **Documents:** create, rename, edit, delete (owner only), with autosave (800 ms debounce), a save-status indicator, Ctrl/Cmd+S, and a warning about unsaved changes when you leave the page.
- **Rich text (Tiptap):** bold, italic, underline, strikethrough, Heading 1–3, bulleted and numbered lists, quotes, undo/redo, clear formatting.
- **File import:** `.txt`, `.md`/`.markdown`, `.docx`, up to **2 MB**. Each file becomes a **new** document. The limits are shown in the UI and enforced on the server.
- **Sharing:** owner plus per-user roles (`viewer` / `editor`). Roles can be changed or revoked. The dashboard keeps **My documents** and **Shared with me** separate.
- **Persistence:** Postgres. Content is stored as sanitized HTML, so formatting round-trips exactly.
- **Conflict safety:** optimistic concurrency with a `version` column. Stale writes get a 409 instead of silently overwriting someone else's work.
- **Export:** download any document you can read as Markdown.

## Run locally

Requirements: Node 20+ and npm. **No database setup is needed.**

```bash
npm install
npm run dev
```

Open http://localhost:3000.

Without `DATABASE_URL`, the app uses **PGlite** (embedded Postgres compiled to WASM) and stores its data in `./.data/pglite`. The schema and seed users are created automatically on first request. To reset, delete `.data/`.

To run against a real Postgres (for example Supabase or Neon), copy `.env.example` to `.env.local` and set:

```bash
DATABASE_URL=postgres://user:pass@host:5432/db
SESSION_SECRET=any-random-string-of-16+-chars
```

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build && npm start` | Production build and serve |
| `npm test` | Vitest suite (16 tests, uses in-memory PGlite, no setup) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run samples` | Generates `samples/project-brief.docx` for trying `.docx` import |
| `python3 scripts/e2e_smoke.py` | Optional Playwright browser smoke test against a running server (`BASE_URL` env) |

## Deploying

The app is a standard Next.js app and is deployed on Vercel.

1. Create a Postgres database. Any provider works; a free Neon or Supabase project is enough. Tables are created automatically on first request.
2. Import the repo into Vercel and set these environment variables:
   - `DATABASE_URL`: the pooled connection string (Supabase: the "Transaction pooler", port 6543)
   - `SESSION_SECRET`: a random string of 16+ characters
3. Deploy. Production refuses to start without `SESSION_SECRET` when it's connected to a real database.

## Supported file types

| Type | Handling |
|---|---|
| `.txt` | Blank lines become paragraph breaks; single newlines become line breaks. All markup is escaped. |
| `.md` / `.markdown` | GitHub-flavored Markdown is converted to HTML, then sanitized |
| `.docx` | Converted with `mammoth` (headings, bold/italic, lists), then sanitized. A ZIP header check rejects fake files. |

Other types are rejected with a clear 415 error. Images, tables and other embedded objects in `.docx` files are dropped, because the editor's schema doesn't support them.

## Project layout

```
src/
  app/                 Next.js routes (pages + /api route handlers)
  components/          Dashboard, DocumentEditor, Toolbar, ShareDialog
  lib/
    db.ts              Postgres adapter (pg in prod, PGlite locally/tests) + auto-migrate/seed
    documents.ts       Repository: every read/write goes through access checks here
    permissions.ts     Role -> allowed actions matrix
    importers.ts       txt/md/docx -> sanitized HTML
    sanitize.ts        HTML allowlist (defense against stored XSS)
    session.ts         HMAC-signed session cookie
    validation.ts      zod schemas and limits
tests/                 Vitest: access control, conflicts, import, sessions
samples/               Files for trying the import flow
```
