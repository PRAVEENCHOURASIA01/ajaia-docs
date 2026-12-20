"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api-client";
import type { ShareEntry, UserSummary } from "@/lib/documents";
import type { ShareRole } from "@/lib/permissions";
import { Avatar } from "./Avatar";

export function ShareDialog({
  docId,
  docTitle,
  owner,
  isOwner,
  onClose,
  onChange,
}: {
  docId: string;
  docTitle: string;
  owner: UserSummary;
  isOwner: boolean;
  onClose: () => void;
  onChange: (count: number) => void;
}) {
  const [shares, setShares] = useState<ShareEntry[] | null>(null);
  const [candidates, setCandidates] = useState<UserSummary[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ShareRole>("editor");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ shares: ShareEntry[] }>(`/api/documents/${docId}/shares`)
      .then((r) => setShares(r.shares))
      .catch((e) => setError(e.message));
    if (isOwner) {
      api<{ users: UserSummary[] }>("/api/users")
        .then((r) => setCandidates(r.users))
        .catch(() => setCandidates([]));
    }
  }, [docId, isOwner]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function apply(next: ShareEntry[]) {
    setShares(next);
    onChange(next.length);
  }

  async function share(targetEmail: string, targetRole: ShareRole) {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ shares: ShareEntry[] }>(`/api/documents/${docId}/shares`, {
        method: "POST",
        json: { email: targetEmail, role: targetRole },
      });
      apply(r.shares);
      setEmail("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function revoke(userId: string) {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ shares: ShareEntry[] }>(`/api/documents/${docId}/shares/${userId}`, { method: "DELETE" });
      apply(r.shares);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const sharedIds = new Set(shares?.map((s) => s.user.id));
  const suggestions = candidates.filter((c) => !sharedIds.has(c.id));

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="share-title">
        <div className="modal-head">
          <h2 id="share-title">{isOwner ? `Share “${docTitle}”` : "People with access"}</h2>
          <button className="alert-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        {isOwner && (
          <form
            className="share-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (email.trim()) share(email.trim(), role);
            }}
          >
            <input
              className="input"
              type="email"
              list="share-candidates"
              placeholder="Add people by email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoFocus
            />
            <datalist id="share-candidates">
              {suggestions.map((c) => (
                <option key={c.id} value={c.email}>
                  {c.name}
                </option>
              ))}
            </datalist>
            <select
              className="input select"
              value={role}
              onChange={(e) => setRole(e.target.value as ShareRole)}
              aria-label="Role"
            >
              <option value="editor">Can edit</option>
              <option value="viewer">Can view</option>
            </select>
            <button className="btn btn-primary" disabled={busy || !email.trim()}>
              Share
            </button>
          </form>
        )}
        {isOwner && suggestions.length > 0 && (
          <p className="hint small">
            Demo users:{" "}
            {suggestions.map((c, i) => (
              <span key={c.id}>
                <button className="link-btn" type="button" onClick={() => setEmail(c.email)}>
                  {c.email}
                </button>
                {i < suggestions.length - 1 ? ", " : ""}
              </span>
            ))}
          </p>
        )}
        {error && (
          <p className="error-text" role="alert">
            {error}
          </p>
        )}

        <ul className="people">
          <li className="person">
            <Avatar user={owner} />
            <span className="person-text">
              <strong>{owner.name}</strong>
              <span className="muted">{owner.email}</span>
            </span>
            <span className="person-role">Owner</span>
          </li>
          {shares === null && <li className="muted">Loading…</li>}
          {shares?.map((s) => (
            <li key={s.user.id} className="person">
              <Avatar user={s.user} />
              <span className="person-text">
                <strong>{s.user.name}</strong>
                <span className="muted">{s.user.email}</span>
              </span>
              {isOwner ? (
                <span className="person-controls">
                  <select
                    className="input select select-sm"
                    value={s.role}
                    disabled={busy}
                    aria-label={`Role for ${s.user.name}`}
                    onChange={(e) => share(s.user.email, e.target.value as ShareRole)}
                  >
                    <option value="editor">Can edit</option>
                    <option value="viewer">Can view</option>
                  </select>
                  <button className="btn btn-ghost btn-sm btn-danger" disabled={busy} onClick={() => revoke(s.user.id)}>
                    Remove
                  </button>
                </span>
              ) : (
                <span className="person-role">{s.role === "editor" ? "Can edit" : "Can view"}</span>
              )}
            </li>
          ))}
        </ul>
        <div className="modal-foot">
          <button className="btn" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
