import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listShares, shareDocument } from "@/lib/documents";
import { handle, json, parseJson } from "@/lib/http";
import { shareSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const user = await requireUser();
  const { id } = await params;
  return json({ shares: await listShares(await getDb(), user.id, id) });
});

export const POST = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser();
  const { id } = await params;
  const input = await parseJson(req, shareSchema);
  return json({ shares: await shareDocument(await getDb(), user.id, id, input) });
});
