"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { api, relativeTime } from "@/lib/api-client";
import type { DocumentDetail, DocumentSummary } from "@/lib/documents";
import { Avatar } from "./Avatar";

const ACCEPT = ".txt,.md,.markdown,.docx";

export function Dashboard({
  initialOwned,
  initialShared,
}: {
  initialOwned: DocumentSummary[];
  initialShared: DocumentSummary[];
}) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [owned, setOwned] = useState(initialOwned);
  const [busy, setBusy] = useState<"create" | "import" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  async function createDoc() {
    setBusy("create");
    setError(null);
    try {
      const { document } = await api<{ document: DocumentDetail }>("/api/documents", { method: "POST", json: {} });
      router.push(`/docs/${document.id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  }

  async function importDoc(file: File) {
    setBusy("import");
    setError(null);
    try {
      const body = new FormData();
      body.append("file", file);
      const { document } = await api<{ document: DocumentDetail }>("/api/documents/import", { method: "POST", body });
      router.push(`/docs/${document.id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  async function deleteDoc(doc: DocumentSummary) {
    if (!confirm(`Delete "${doc.title}"? Anyone it's shared with will lose access. This can't be undone.`)) return;
    const previous = owned;
    setOwned((list) => list.filter((d) => d.id !== doc.id));
    try {
      await api(`/api/documents/${doc.id}`, { method: "DELETE" });
    } catch (e) {
      setOwned(previous);
      setError((e as Error).message);
    }
  }

  return (
    <main
      className={`dashboard ${dragging ? "is-dragging" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const file = e.dataTransfer.files[0];
        if (file) importDoc(file);
      }}
    >
      <section className="dash-hero">
        <div>
          <h1>Documents</h1>
          <p className="muted">Create a document, or import a file to start from existing content.</p>
        </div>
        <div className="dash-actions">
          <button className="btn btn-primary" onClick={createDoc} disabled={busy !== null}>
            {busy === "create" ? "Creating…" : "+ New document"}
          </button>
          <button className="btn" onClick={() => fileInput.current?.click()} disabled={busy !== null}>
            {busy === "import" ? "Importing…" : "Import file"}
          </button>
          <input
            ref={fileInput}
            type="file"
            accept={ACCEPT}
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) importDoc(f);
            }}
          />
        </div>
      </section>
      <p className="hint">
        Import supports <code>.txt</code>, <code>.md</code> and <code>.docx</code> files up to 2 MB. Each file becomes a
        new editable document. You can also drop a file anywhere on this page.
      </p>
      {error && (
        <div className="alert alert-error" role="alert">
          {error}
          <button className="alert-close" onClick={() => setError(null)} aria-label="Dismiss">
            ×
          </button>
        </div>
      )}

      <DocSection
        title="My documents"
        empty="You haven't created any documents yet."
        docs={owned}
        renderMeta={(d) => (
          <>
            {d.shareCount > 0 && (
              <span className="badge badge-shared">
                Shared with {d.shareCount} {d.shareCount === 1 ? "person" : "people"}
              </span>
            )}
          </>
        )}
        renderAction={(d) => (
          <button
            className="btn btn-ghost btn-sm btn-danger"
            onClick={() => deleteDoc(d)}
            aria-label={`Delete ${d.title}`}
          >
            Delete
          </button>
        )}
      />

      <DocSection
        title="Shared with me"
        empty="Nothing has been shared with you yet."
        docs={initialShared}
        renderMeta={(d) => (
          <>
            <span className="owner-chip">
              <Avatar user={d.owner} size={18} /> {d.owner.name}
            </span>
            <span className={`badge ${d.role === "editor" ? "badge-editor" : "badge-viewer"}`}>
              {d.role === "editor" ? "Can edit" : "View only"}
            </span>
          </>
        )}
      />
    </main>
  );
}

function DocSection({
  title,
  empty,
  docs,
  renderMeta,
  renderAction,
}: {
  title: string;
  empty: string;
  docs: DocumentSummary[];
  renderMeta: (d: DocumentSummary) => React.ReactNode;
  renderAction?: (d: DocumentSummary) => React.ReactNode;
}) {
  return (
    <section className="doc-section">
      <h2>
        {title} <span className="count">{docs.length}</span>
      </h2>
      {docs.length === 0 ? (
        <p className="empty">{empty}</p>
      ) : (
        <ul className="doc-list">
          {docs.map((d) => (
            <li key={d.id} className="doc-row">
              <Link href={`/docs/${d.id}`} className="doc-link">
                <span className="doc-icon" aria-hidden>
                  ▤
                </span>
                <span className="doc-title">{d.title}</span>
              </Link>
              <span className="doc-meta">{renderMeta(d)}</span>
              <span className="doc-time muted">{relativeTime(d.updatedAt)}</span>
              <span className="doc-action">{renderAction?.(d)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
