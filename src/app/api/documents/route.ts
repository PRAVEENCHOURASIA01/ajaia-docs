import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { createDocument, listDocuments } from "@/lib/documents";
import { handle, json, parseJson } from "@/lib/http";
import { createDocumentSchema } from "@/lib/validation";

export const GET = handle(async () => {
  const user = await requireUser();
  return json(await listDocuments(await getDb(), user.id));
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const input = await parseJson(req, createDocumentSchema);
  return json({ document: await createDocument(await getDb(), user.id, input) }, 201);
});
