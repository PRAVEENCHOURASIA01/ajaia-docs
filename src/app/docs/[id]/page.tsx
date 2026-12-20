import Link from "next/link";
import { redirect } from "next/navigation";
import { DocumentEditor } from "@/components/DocumentEditor";
import { TopBar } from "@/components/TopBar";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getDocument, type DocumentDetail } from "@/lib/documents";
import { AppError } from "@/lib/errors";

export const dynamic = "force-dynamic";

export default async function DocPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;

  let doc: DocumentDetail | null = null;
  let message = "";
  try {
    doc = await getDocument(await getDb(), user.id, id);
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    message = e.message;
  }

  if (!doc) {
    return (
      <>
        <TopBar user={user} />
        <main className="not-found">
          <h1>{message || "Document not found"}</h1>
          <p className="muted">It may have been deleted, or it hasn&apos;t been shared with {user.email}.</p>
          <Link href="/" className="btn btn-primary">
            Back to documents
          </Link>
        </main>
      </>
    );
  }

  return <DocumentEditor key={doc.id} user={user} initialDoc={doc} />;
}
