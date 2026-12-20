import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { SEED_USERS } from "@/lib/schema";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/");
  return (
    <main className="login-page">
      <div className="login-card">
        <div className="login-brand">
          <span className="brand-mark brand-mark-lg">A</span>
          <h1>Ajaia Docs</h1>
          <p className="muted">Write, import and share documents with your team.</p>
        </div>
        <LoginForm users={SEED_USERS.map((u) => ({ ...u }))} />
        <p className="login-note">
          Demo environment: authentication is mocked with seeded accounts so reviewers can switch users quickly. Sign in
          as one user, share a document, then sign in as another to see it under &ldquo;Shared with me&rdquo;.
        </p>
      </div>
    </main>
  );
}
