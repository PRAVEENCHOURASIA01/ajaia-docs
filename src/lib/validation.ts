import { z } from "zod";

export const MAX_TITLE_LENGTH = 200;
export const MAX_CONTENT_BYTES = 1_000_000;
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
export const SUPPORTED_UPLOAD_EXTENSIONS = [".txt", ".md", ".markdown", ".docx"] as const;

export const titleSchema = z
  .string()
  .trim()
  .min(1, "Title can't be empty.")
  .max(MAX_TITLE_LENGTH, `Title must be ${MAX_TITLE_LENGTH} characters or fewer.`);

export const createDocumentSchema = z.object({
  title: titleSchema.optional(),
});

export const updateDocumentSchema = z
  .object({
    title: titleSchema.optional(),
    content: z.string().optional(),
    baseVersion: z.number().int().positive().optional(),
  })
  .refine((v) => v.title !== undefined || v.content !== undefined, {
    message: "Nothing to update.",
  })
  .refine((v) => v.content === undefined || v.baseVersion !== undefined, {
    message: "baseVersion is required when updating content.",
  });

export const shareSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  role: z.enum(["viewer", "editor"]).default("editor"),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
});
