import { randomUUID } from "node:crypto";
import type { Db } from "./db";
import { badRequest, conflict, forbidden, notFound, tooLarge } from "./errors";
import { can, resolveRole, type Action, type Role, type ShareRole } from "./permissions";
import { sanitizeDocumentHtml } from "./sanitize";
import { MAX_CONTENT_BYTES } from "./validation";

export interface UserSummary {
  id: string;
  email: string;
  name: string;
  color: string;
}

export interface DocumentSummary {
  id: string;
  title: string;
  updatedAt: string;
  owner: UserSummary;
  role: Role;
  shareCount: number;
}

export interface DocumentDetail extends DocumentSummary {
  content: string;
  version: number;
  sourceFilename: string | null;
}

export interface ShareEntry {
  user: UserSummary;
  role: ShareRole;
}

interface DocRow {
  id: string;
  title: string;
  content: string;
  version: number;
  source_filename: string | null;
  updated_at: string | Date;
  owner_id: string;
  owner_email: string;
  owner_name: string;
  owner_color: string;
  share_role: ShareRole | null;
  share_count: number;
}

const DOC_SELECT = `
  SELECT d.id, d.title, d.content, d.version, d.source_filename, d.updated_at, d.owner_id,
         o.email AS owner_email, o.name AS owner_name, o.color AS owner_color,
         s.role AS share_role,
         (SELECT count(*)::int FROM document_shares ds WHERE ds.document_id = d.id) AS share_count
  FROM documents d
  JOIN users o ON o.id = d.owner_id
  LEFT JOIN document_shares s ON s.document_id = d.id AND s.user_id = $2
`;

function toIso(v: string | Date): string {
  return v instanceof Date ? v.toISOString() : new Date(v).toISOString();
}

function toDetail(row: DocRow, userId: string): DocumentDetail {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    version: row.version,
    sourceFilename: row.source_filename,
    updatedAt: toIso(row.updated_at),
    owner: { id: row.owner_id, email: row.owner_email, name: row.owner_name, color: row.owner_color },
    role: resolveRole(row.owner_id, userId, row.share_role) as Role,
    shareCount: Number(row.share_count),
  };
}

async function loadAuthorized(db: Db, userId: string, docId: string, action: Action): Promise<DocumentDetail> {
  const rows = await db.query<DocRow>(`${DOC_SELECT} WHERE d.id = $1`, [docId, userId]);
  const row = rows[0];
  if (!row) throw notFound("Document not found.");
  const role = resolveRole(row.owner_id, userId, row.share_role);
  if (!role) throw notFound("Document not found.");
  if (!can(role, action)) {
    throw forbidden(
      action === "edit" || action === "rename"
        ? "You have view-only access to this document."
        : "Only the document owner can do that.",
    );
  }
  return toDetail(row, userId);
}

function prepareContent(html: string): string {
  const clean = sanitizeDocumentHtml(html);
  if (Buffer.byteLength(clean, "utf8") > MAX_CONTENT_BYTES) {
    throw tooLarge("This document is too large to save (limit is about 1 MB of text).");
  }
  return clean;
}

export async function listDocuments(
  db: Db,
  userId: string,
): Promise<{ owned: DocumentSummary[]; shared: DocumentSummary[] }> {
  const rows = await db.query<DocRow>(
    `${DOC_SELECT} WHERE d.owner_id = $1 OR s.user_id = $1 ORDER BY d.updated_at DESC`,
    [userId, userId],
  );
  const summaries = rows.map((r) => {
    const { content: _c, version: _v, sourceFilename: _s, ...summary } = toDetail(r, userId);
    return summary;
  });
  return {
    owned: summaries.filter((d) => d.role === "owner"),
    shared: summaries.filter((d) => d.role !== "owner"),
  };
}

export async function getDocument(db: Db, userId: string, docId: string): Promise<DocumentDetail> {
  return loadAuthorized(db, userId, docId, "read");
}

export async function createDocument(
  db: Db,
  userId: string,
  input: { title?: string; content?: string; sourceFilename?: string | null },
): Promise<DocumentDetail> {
  const id = randomUUID();
  const title = input.title?.trim() || "Untitled document";
  const content = prepareContent(input.content ?? "");
  await db.query(`INSERT INTO documents (id, owner_id, title, content, source_filename) VALUES ($1, $2, $3, $4, $5)`, [
    id,
    userId,
    title,
    content,
    input.sourceFilename ?? null,
  ]);
  return getDocument(db, userId, id);
}

export async function updateDocument(
  db: Db,
  userId: string,
  docId: string,
  input: { title?: string; content?: string; baseVersion?: number },
): Promise<DocumentDetail> {
  if (input.title !== undefined) {
    await loadAuthorized(db, userId, docId, "rename");
    await db.query(`UPDATE documents SET title = $2, updated_at = now() WHERE id = $1`, [docId, input.title.trim()]);
  }
  if (input.content !== undefined) {
    if (input.baseVersion === undefined) throw badRequest("baseVersion is required when updating content.");
    await loadAuthorized(db, userId, docId, "edit");
    const content = prepareContent(input.content);
    const updated = await db.query<{ id: string }>(
      `UPDATE documents SET content = $2, version = version + 1, updated_at = now()
       WHERE id = $1 AND version = $3 RETURNING id`,
      [docId, content, input.baseVersion],
    );
    if (updated.length === 0) {
      const current = await getDocument(db, userId, docId);
      throw conflict("This document was changed by someone else since you opened it.", {
        currentVersion: current.version,
      });
    }
  }
  return getDocument(db, userId, docId);
}

export async function deleteDocument(db: Db, userId: string, docId: string): Promise<void> {
  await loadAuthorized(db, userId, docId, "delete");
  await db.query(`DELETE FROM documents WHERE id = $1`, [docId]);
}

export async function listShares(db: Db, userId: string, docId: string): Promise<ShareEntry[]> {
  await loadAuthorized(db, userId, docId, "read");
  const rows = await db.query<UserSummary & { role: ShareRole }>(
    `SELECT u.id, u.email, u.name, u.color, s.role
     FROM document_shares s JOIN users u ON u.id = s.user_id
     WHERE s.document_id = $1 ORDER BY u.name`,
    [docId],
  );
  return rows.map(({ role, ...user }) => ({ user, role }));
}

export async function shareDocument(
  db: Db,
  userId: string,
  docId: string,
  input: { email: string; role: ShareRole },
): Promise<ShareEntry[]> {
  const doc = await loadAuthorized(db, userId, docId, "share");
  const target = (
    await db.query<UserSummary>(`SELECT id, email, name, color FROM users WHERE email = $1`, [input.email])
  )[0];
  if (!target) throw notFound(`No user found with email ${input.email}.`);
  if (target.id === doc.owner.id) throw badRequest("The owner already has full access.");
  await db.query(
    `INSERT INTO document_shares (document_id, user_id, role) VALUES ($1, $2, $3)
     ON CONFLICT (document_id, user_id) DO UPDATE SET role = EXCLUDED.role`,
    [docId, target.id, input.role],
  );
  return listShares(db, userId, docId);
}

export async function revokeShare(db: Db, userId: string, docId: string, targetUserId: string): Promise<ShareEntry[]> {
  await loadAuthorized(db, userId, docId, "share");
  await db.query(`DELETE FROM document_shares WHERE document_id = $1 AND user_id = $2`, [docId, targetUserId]);
  return listShares(db, userId, docId);
}

export async function listUsers(db: Db): Promise<UserSummary[]> {
  return db.query<UserSummary>(`SELECT id, email, name, color FROM users ORDER BY name`);
}

export async function findUserById(db: Db, id: string): Promise<UserSummary | null> {
  const rows = await db.query<UserSummary>(`SELECT id, email, name, color FROM users WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

export async function findUserByEmail(db: Db, email: string): Promise<UserSummary | null> {
  const rows = await db.query<UserSummary>(`SELECT id, email, name, color FROM users WHERE email = $1`, [email]);
  return rows[0] ?? null;
}
