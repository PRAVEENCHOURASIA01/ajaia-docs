"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { UserSummary } from "@/lib/documents";
import { Avatar } from "./Avatar";

export function TopBar({ user, children }: { user: UserSummary; children?: React.ReactNode }) {
  const router = useRouter();

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="topbar">
      <Link href="/" className="brand" aria-label="All documents">
        <span className="brand-mark">A</span>
        <span className="brand-name">Ajaia Docs</span>
      </Link>
      <div className="topbar-center">{children}</div>
      <div className="topbar-user">
        <Avatar user={user} />
        <span className="topbar-name">{user.name}</span>
        <button className="btn btn-ghost btn-sm" onClick={signOut}>
          Sign out
        </button>
      </div>
    </header>
  );
}
