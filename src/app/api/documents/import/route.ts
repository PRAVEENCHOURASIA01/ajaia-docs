import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { createDocument } from "@/lib/documents";
import { badRequest } from "@/lib/errors";
import { handle, json } from "@/lib/http";
import { importFile } from "@/lib/importers";

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw badRequest("Expected a multipart upload with a file field.");
  }
  const file = form.get("file");
  if (!(file instanceof File)) throw badRequest("Choose a file to upload.");
  const imported = await importFile(file.name, Buffer.from(await file.arrayBuffer()));
  const document = await createDocument(await getDb(), user.id, {
    title: imported.title,
    content: imported.html,
    sourceFilename: file.name,
  });
  return json({ document }, 201);
});
