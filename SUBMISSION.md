# Submission: Ajaia AI-Native Full Stack Developer Assignment

**Candidate:** Praveen Chourasia
**Live app:** https://ajaia-docs-ebon-mu.vercel.app
**Google Drive folder:** https://drive.google.com/drive/folders/1gDByp9epUQaEnps-z2q3CPtcbLswnfr4?usp=sharing
**Walkthrough video:** https://drive.google.com/file/d/1tRIzjMLes-Wqn-jhe9r600SrCSVqT8wD/view?usp=sharing (also in `VIDEO_URL.txt`)

## Test accounts (mocked auth, no password)

On the sign-in page, click an account or type its email:

- `alice@ajaia.dev`: Alice Johnson
- `bob@ajaia.dev`: Bob Martinez
- `carol@ajaia.dev`: Carol Chen

Fastest sharing check: as Alice, create a doc → **Share** → add Bob as *Can view* → sign out → sign in as Bob → the doc is under **Shared with me** and opens read-only.

## What's included

| Item | Location |
|---|---|
| Source code | `src/`, `tests/`, `scripts/`, config files at the root |
| Setup and run instructions | `README.md` |
| Architecture note | `ARCHITECTURE.md` |
| AI workflow note | `AI_WORKFLOW.md` |
| Walkthrough video URL | `VIDEO_URL.txt` |
| Sample import files | `samples/` (`.md`, `.txt`; run `npm run samples` to generate a `.docx`) |
| Automated tests | `tests/` (16 Vitest tests, run with `npm test`) |
| Browser smoke test | `scripts/e2e_smoke.py` (Playwright) |

## Status

**Working end to end**
- Create, rename, edit, delete, and reopen documents. Formatting persists across refresh.
- Bold, italic, underline, strikethrough, H1–H3, bulleted and numbered lists, quotes, undo/redo.
- Autosave with status indicator, retry on network errors, Ctrl/Cmd+S, unsaved-changes guard.
- `.txt`, `.md` and `.docx` import into a new document (2 MB limit, clear errors for other types).
- Sharing with viewer/editor roles, role change, revoke, and an owned vs shared split on the dashboard.
- Server-enforced permissions (404 for no access, 403 for insufficient role).
- Edit-conflict detection (409) with a resolve UI.
- Markdown export.

**Intentionally out of scope** (reasoning in `ARCHITECTURE.md`)
- Real-time co-editing and cursors, comments, version history, real authentication, images and tables in documents.

**Known limitations**
- Sharing works only with existing (seeded) users. There are no invite emails.
- Title edits are last-writer-wins. Only body content is version-checked.
- Embedded images and tables in `.docx` files are dropped on import.

**Next 2–4 hours:** version history built on the existing `version` column, presence indicators through polling, import into an existing document, and Playwright running in CI against preview deployments.
