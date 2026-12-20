"use client";

import Placeholder from "@tiptap/extension-placeholder";
import Underline from "@tiptap/extension-underline";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, relativeTime } from "@/lib/api-client";
import type { DocumentDetail, UserSummary } from "@/lib/documents";
import { Avatar } from "./Avatar";
import { ShareDialog } from "./ShareDialog";
import { Toolbar } from "./Toolbar";

type SaveStatus = "saved" | "dirty" | "saving" | "error" | "conflict";

const AUTOSAVE_DELAY_MS = 800;
const RETRY_DELAY_MS = 3000;

export function DocumentEditor({ user, initialDoc }: { user: UserSummary; initialDoc: DocumentDetail }) {
  const isOwner = initialDoc.role === "owner";
  const [canEdit, setCanEdit] = useState(initialDoc.role !== "viewer");
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState(initialDoc.updatedAt);
  const [title, setTitle] = useState(initialDoc.title);
  const [savedTitle, setSavedTitle] = useState(initialDoc.title);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareCount, setShareCount] = useState(initialDoc.shareCount);

  const versionRef = useRef(initialDoc.version);
  const editCounter = useRef(0);
  const inflight = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const statusRef = useRef<SaveStatus>("saved");
  const flushRef = useRef<() => Promise<void>>(async () => {});

  const setSaveStatus = useCallback((s: SaveStatus) => {
    statusRef.current = s;
    setStatus(s);
  }, []);

  const schedule = useCallback((delay = AUTOSAVE_DELAY_MS) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flushRef.current(), delay);
  }, []);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      Underline,
      Placeholder.configure({ placeholder: canEdit ? "Start writing…" : "This document is empty." }),
    ],
    content: initialDoc.content,
    editable: canEdit,
    immediatelyRender: false,
    editorProps: { attributes: { class: "prose", spellcheck: "true", "aria-label": "Document body" } },
    onUpdate: () => {
      editCounter.current += 1;
      if (statusRef.current === "conflict") return;
      setSaveStatus("dirty");
      schedule();
    },
  });

  const flush = useCallback(async () => {
    if (!editor || inflight.current || statusRef.current === "conflict") return;
    if (timer.current) clearTimeout(timer.current);
    if (statusRef.current === "saved") return;
    inflight.current = true;
    const startedAt = editCounter.current;
    setSaveStatus("saving");
    try {
      const { document } = await api<{ document: DocumentDetail }>(`/api/documents/${initialDoc.id}`, {
        method: "PATCH",
        json: { content: editor.getHTML(), baseVersion: versionRef.current },
      });
      versionRef.current = document.version;
      setUpdatedAt(document.updatedAt);
      setErrorMessage(null);
      if (editCounter.current !== startedAt) {
        setSaveStatus("dirty");
        schedule(0);
      } else {
        setSaveStatus("saved");
      }
    } catch (e) {
      const err = e as ApiError;
      if (err.status === 409) {
        setSaveStatus("conflict");
      } else if (err.status === 403 || err.status === 404) {
        setSaveStatus("error");
        setErrorMessage(err.message);
        setCanEdit(false);
        editor.setEditable(false);
      } else {
        setSaveStatus("error");
        setErrorMessage(err.message);
        schedule(RETRY_DELAY_MS);
      }
    } finally {
      inflight.current = false;
    }
  }, [editor, initialDoc.id, schedule, setSaveStatus]);

  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void flushRef.current();
      }
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (statusRef.current !== "saved") e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeunload", onBeforeUnload);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  async function resolveConflict(keepMine: boolean) {
    if (!editor) return;
    try {
      const { document } = await api<{ document: DocumentDetail }>(`/api/documents/${initialDoc.id}`);
      versionRef.current = document.version;
      setUpdatedAt(document.updatedAt);
      if (keepMine) {
        setSaveStatus("dirty");
        await flushRef.current();
      } else {
        editor.commands.setContent(document.content, false);
        setTitle(document.title);
        setSavedTitle(document.title);
        setSaveStatus("saved");
      }
    } catch (e) {
      setErrorMessage((e as Error).message);
    }
  }

  async function commitTitle() {
    const next = title.trim();
    if (next === savedTitle) {
      setTitle(savedTitle);
      return;
    }
    if (!next) {
      setTitle(savedTitle);
      setTitleError("Title can't be empty.");
      return;
    }
    setTitleError(null);
    try {
      const { document } = await api<{ document: DocumentDetail }>(`/api/documents/${initialDoc.id}`, {
        method: "PATCH",
        json: { title: next },
      });
      setTitle(document.title);
      setSavedTitle(document.title);
      setUpdatedAt(document.updatedAt);
    } catch (e) {
      setTitle(savedTitle);
      setTitleError((e as Error).message);
    }
  }

  return (
    <div className="editor-page">
      <div className="editor-chrome">
        <header className="editor-header">
          <Link href="/" className="back-link" aria-label="Back to all documents">
            <span className="brand-mark">A</span>
          </Link>
          <div className="title-block">
            <input
              className="title-input"
              value={title}
              aria-label="Document title"
              maxLength={200}
              readOnly={!canEdit}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
                if (e.key === "Escape") {
                  setTitle(savedTitle);
                  e.currentTarget.blur();
                }
              }}
            />
            <div className="title-meta">
              <SaveIndicator
                status={status}
                updatedAt={updatedAt}
                canEdit={canEdit}
                onRetry={() => void flushRef.current()}
              />
              {titleError && <span className="error-text">{titleError}</span>}
            </div>
          </div>
          <div className="editor-actions">
            {!isOwner && (
              <span className="owner-chip" title={`Owned by ${initialDoc.owner.email}`}>
                <Avatar user={initialDoc.owner} size={20} /> Owned by {initialDoc.owner.name}
              </span>
            )}
            <a className="btn btn-sm" href={`/api/documents/${initialDoc.id}/export`} download>
              Export .md
            </a>
            <button className="btn btn-primary btn-sm" onClick={() => setShareOpen(true)}>
              {isOwner ? "Share" : "People"}
              {shareCount > 0 && <span className="pill">{shareCount}</span>}
            </button>
            <Avatar user={user} />
          </div>
        </header>

        {canEdit && <Toolbar editor={editor} />}

        {!canEdit && (
          <div className="banner banner-info">
            {errorMessage ?? `You have view-only access. Ask ${initialDoc.owner.name} for edit access.`}
          </div>
        )}
        {status === "conflict" && (
          <div className="banner banner-warn" role="alert">
            <span>
              Someone else saved changes to this document while you were editing. Your latest edits are not saved.
            </span>
            <span className="banner-actions">
              <button className="btn btn-sm" onClick={() => resolveConflict(false)}>
                Load their version
              </button>
              <button className="btn btn-sm btn-primary" onClick={() => resolveConflict(true)}>
                Keep mine
              </button>
            </span>
          </div>
        )}
        {canEdit && status === "error" && errorMessage && (
          <div className="banner banner-error" role="alert">
            Couldn&apos;t save: {errorMessage} Retrying automatically…
          </div>
        )}
      </div>
      {initialDoc.sourceFilename && <div className="source-note muted">Imported from {initialDoc.sourceFilename}</div>}

      <main className="paper-wrap">
        <div className="paper">
          <EditorContent editor={editor} />
        </div>
      </main>

      {shareOpen && (
        <ShareDialog
          docId={initialDoc.id}
          docTitle={title}
          owner={initialDoc.owner}
          isOwner={isOwner}
          onClose={() => setShareOpen(false)}
          onChange={setShareCount}
        />
      )}
    </div>
  );
}

function SaveIndicator({
  status,
  updatedAt,
  canEdit,
  onRetry,
}: {
  status: SaveStatus;
  updatedAt: string;
  canEdit: boolean;
  onRetry: () => void;
}) {
  if (!canEdit) return <span className="save-status muted">Last edited {relativeTime(updatedAt)}</span>;
  const label: Record<SaveStatus, string> = {
    saved: `All changes saved · ${relativeTime(updatedAt)}`,
    dirty: "Unsaved changes…",
    saving: "Saving…",
    error: "Save failed",
    conflict: "Save paused: edit conflict",
  };
  return (
    <span className={`save-status save-${status}`} aria-live="polite">
      {label[status]}
      {status === "error" && (
        <button className="link-btn" onClick={onRetry}>
          Retry now
        </button>
      )}
    </span>
  );
}
