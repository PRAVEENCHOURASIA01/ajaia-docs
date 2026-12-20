# Architecture note

## Goal and framing

The brief asks for the strongest *working* slice of a Docs-like product in a 4–6 hour timebox. I prioritized depth in three places where I think a real product succeeds or fails:

1. **The editing loop has to be trustworthy.** Typing, formatting, autosave, refresh, and nothing lost.
2. **Access control has to be correct on the server**, not just hidden in the UI.
3. **Reviewers need to be able to run and verify it in minutes.**

Everything else was weighed against those three.

## Stack

| Layer | Choice | Why |
|---|---|---|
| App | Next.js 15 (App Router) + TypeScript | One deployable unit for UI and API, typed end to end, first-class on Vercel |
| Editor | Tiptap 2 (ProseMirror) | A schema-based editor gives correct lists, headings and marks. `contentEditable` + `execCommand` is deprecated and inconsistent across browsers. |
| DB | Postgres via `pg` in production, **PGlite** locally and in tests | The same SQL dialect everywhere. Local setup and tests need zero install, with no SQLite-vs-Postgres drift. |
| Validation | zod | One schema for each request body, with a clear message per field |
| Import | `marked` (md), `mammoth` (docx) | Mature converters. Both feed into the same sanitizer. |

## Data model

```
users(id, email UNIQUE, name, color)
documents(id, owner_id -> users, title, content, version, source_filename, created_at, updated_at)
document_shares(document_id -> documents ON DELETE CASCADE, user_id -> users, role IN ('viewer','editor'), PK(document_id, user_id))
```

- **Ownership is a column, not a share row.** There's exactly one owner, and it can't be revoked by accident.
- **Content is stored as sanitized HTML.** I chose this over ProseMirror JSON because HTML is the shared format of every import path (md → HTML, docx → HTML), it exports trivially to Markdown, and a strict tag allowlist on the server makes stored XSS a non-issue even if a client is bypassed. The tradeoff is that JSON would make future features like structured diffs or CRDTs easier. That's a reasonable migration later.
- **`version`** gives optimistic concurrency (see below).
- **Row-level security is enabled with no policies.** The app connects as the database owner, so it's unaffected. On hosts like Supabase this stops the auto-generated public Data API from exposing these tables. Authorization lives in the app layer and is tested there.

## Access control

All reads and writes go through `src/lib/documents.ts`, where `loadAuthorized(user, doc, action)` resolves the caller's role and checks it against one matrix in `permissions.ts`:

| Action | owner | editor | viewer |
|---|---|---|---|
| read / export | ✓ | ✓ | ✓ |
| edit content / rename | ✓ | ✓ | |
| share / revoke / delete | ✓ | | |

- Route handlers never touch SQL directly. They authenticate, validate, and call the repository. That makes the repository the single choke point, and the tests target it directly.
- A user with no access gets **404, not 403**, so document IDs don't leak their existence.
- The UI mirrors these rules (read-only editor and no toolbar for viewers, owner-only share controls), but the UI is never what enforces them.

## Saving and conflicts

- The client autosaves 800 ms after the last keystroke. One request is in flight at a time. Edits made during a save trigger a follow-up save, so the newest content always wins locally.
- Every content save sends `baseVersion`. The update is `UPDATE … WHERE id = $1 AND version = $2`. If no row matches, someone else saved first, and the API returns **409** instead of silently overwriting their work. The editor pauses autosave and offers **Load their version** or **Keep mine**.
- Network and 5xx errors retry automatically. A 403 or 404 (access revoked mid-session) switches the editor to read-only.
- Title changes are saved separately and aren't version-checked. Last-writer-wins is fine for a title, and it avoids false conflicts.

## Auth

The brief allows mocked auth, so the app has seeded users and one-click sign-in. The session is still built properly: an **HMAC-signed, httpOnly, SameSite=Lax cookie** with an expiry, compared in constant time. Swapping in real auth (OAuth or magic link) only means replacing the login route. Everything downstream relies on `requireUser()` alone.

## What I deliberately did not build

| Deprioritized | Why |
|---|---|
| Real-time co-editing (CRDT/Yjs, cursors) | It's the largest single feature in Docs and needs a websocket layer, which Vercel functions don't host. Optimistic concurrency gives **safety** (no lost writes) at about 2% of the cost. |
| Comments, suggestions, version history | Each is a project of its own. I'd rather ship the core loop solidly. |
| Real auth / invite emails | Explicitly allowed to mock. Sharing is limited to existing users, and the UI tells you when an email isn't found. |
| Importing into an existing doc, attachments | One clear upload path (file → new doc) is more useful than three shallow ones. |
| Images, tables, links in the editor | They widen the sanitizer, importer and export surface. Left out of the schema on purpose. |

**Stretch work that was included:** role-based sharing (viewer vs editor) and Markdown export. Both were cheap given the permission matrix and the HTML storage format.

## Testing strategy

- **`tests/documents.test.ts`** runs the real repository against in-memory Postgres (PGlite). It covers the full lifecycle, formatting persistence, XSS stripping, version conflicts, the owned/shared split, every viewer/editor/owner permission boundary, role upgrades, revocation, and cascade on delete.
- **`tests/importers.test.ts`** covers md/txt/docx conversion (including a real `.docx` built at test time), sanitization of embedded HTML, and rejection of unsupported, empty, fake and oversized files. It also tests the session token's tamper and expiry checks.
- **`scripts/e2e_smoke.py`** is a Playwright script that drives the real UI: create, format, refresh, share, viewer read-only, import, and the two-tab conflict.

## What I'd build next with another 2–4 hours

1. Version history: a `document_revisions` table written on save, with a side panel to view or restore. This builds directly on `version`.
2. Presence indicators ("Bob is viewing"): heartbeat polling every 15 s against a `presence` table. No websockets needed.
3. Import into the current document (append or replace) with a preview.
4. Playwright running in CI against a preview deployment, plus rate limiting on the import and login endpoints.
