"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Avatar } from "@/components/Avatar";
import { api } from "@/lib/api-client";
import type { UserSummary } from "@/lib/documents";

export function LoginForm({ users }: { users: UserSummary[] }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  async function signIn(target: string) {
    setError(null);
    setPending(target);
    try {
      await api("/api/auth/login", { method: "POST", json: { email: target } });
      router.push("/");
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setPending(null);
    }
  }

  return (
    <div className="login-form">
      <div className="account-list">
        {users.map((u) => (
          <button key={u.id} className="account-btn" onClick={() => signIn(u.email)} disabled={pending !== null}>
            <Avatar user={u} size={34} />
            <span className="account-text">
              <strong>{u.name}</strong>
              <span className="muted">{u.email}</span>
            </span>
            <span className="account-cta">{pending === u.email ? "Signing in…" : "Continue →"}</span>
          </button>
        ))}
      </div>
      <form
        className="login-email"
        onSubmit={(e) => {
          e.preventDefault();
          if (email.trim()) signIn(email.trim());
        }}
      >
        <label htmlFor="email" className="sr-only">
          Email
        </label>
        <input
          id="email"
          type="email"
          className="input"
          placeholder="or type a demo email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button className="btn btn-primary" type="submit" disabled={pending !== null}>
          Sign in
        </button>
      </form>
      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
