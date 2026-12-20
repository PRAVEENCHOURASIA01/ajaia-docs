import TurndownService from "turndown";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getDocument } from "@/lib/documents";
import { handle } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const user = await requireUser();
  const { id } = await params;
  const doc = await getDocument(await getDb(), user.id, id);
  const turndown = new TurndownService({ headingStyle: "atx", bulletListMarker: "-" });
  turndown.addRule("underline", { filter: ["u"], replacement: (content) => `<u>${content}</u>` });
  const markdown = `# ${doc.title}\n\n${turndown.turndown(doc.content || "")}\n`;
  const filename = (doc.title.replace(/[^\w\- ]+/g, "").trim() || "document").replace(/\s+/g, "-");
  return new Response(markdown, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}.md"`,
    },
  });
});
