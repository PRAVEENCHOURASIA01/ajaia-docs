import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listUsers } from "@/lib/documents";
import { handle, json } from "@/lib/http";

export const GET = handle(async () => {
  const me = await requireUser();
  const users = await listUsers(await getDb());
  return json({ users: users.filter((u) => u.id !== me.id) });
});
