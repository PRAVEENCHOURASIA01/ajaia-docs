import { marked } from "marked";
import { badRequest, tooLarge, unsupported } from "./errors";
import { escapeHtml, sanitizeDocumentHtml } from "./sanitize";
import { MAX_UPLOAD_BYTES, SUPPORTED_UPLOAD_EXTENSIONS } from "./validation";

export interface ImportedDocument {
  title: string;
  html: string;
}

function extensionOf(filename: string): string {
  const idx = filename.lastIndexOf(".");
  return idx === -1 ? "" : filename.slice(idx).toLowerCase();
}

function titleFromFilename(filename: string): string {
  const base = filename
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .trim();
  return (base || "Imported document").slice(0, 200);
}

export function plainTextToHtml(text: string): string {
  const normalized = text.replace(/\r\n?/g, "\n").trim();
  if (!normalized) return "";
  return normalized
    .split(/\n{2,}/)
    .map((para) => `<p>${para.split("\n").map(escapeHtml).join("<br>")}</p>`)
    .join("");
}

export function markdownToHtml(md: string): string {
  return marked.parse(md, { async: false, gfm: true }) as string;
}

async function docxToHtml(buffer: Buffer): Promise<string> {
  if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
    throw badRequest("This file doesn't look like a valid .docx document.");
  }
  const mammoth = await import("mammoth");
  const result = await mammoth.convertToHtml({ buffer });
  return result.value;
}

export async function importFile(filename: string, buffer: Buffer): Promise<ImportedDocument> {
  const ext = extensionOf(filename);
  if (!(SUPPORTED_UPLOAD_EXTENSIONS as readonly string[]).includes(ext)) {
    throw unsupported(
      `Unsupported file type "${ext || "none"}". Supported: ${SUPPORTED_UPLOAD_EXTENSIONS.join(", ")}.`,
    );
  }
  if (buffer.length === 0) throw badRequest("The file is empty.");
  if (buffer.length > MAX_UPLOAD_BYTES) throw tooLarge("Files must be 2 MB or smaller.");

  let rawHtml: string;
  if (ext === ".docx") {
    rawHtml = await docxToHtml(buffer);
  } else {
    const text = buffer.toString("utf8");
    if (text.includes("\u0000")) throw badRequest("This file looks binary, not text.");
    rawHtml = ext === ".txt" ? plainTextToHtml(text) : markdownToHtml(text);
  }

  const html = sanitizeDocumentHtml(rawHtml);
  if (!html) throw badRequest("No readable text was found in this file.");
  return { title: titleFromFilename(filename), html };
}
