import { redirect } from "next/navigation";
import { Dashboard } from "@/components/Dashboard";
import { TopBar } from "@/components/TopBar";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listDocuments } from "@/lib/documents";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const docs = await listDocuments(await getDb(), user.id);
  return (
    <>
      <TopBar user={user} />
      <Dashboard initialOwned={docs.owned} initialShared={docs.shared} />
    </>
  );
}
