import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { AppError, badRequest } from "./errors";

export function json<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function handle<Args extends unknown[]>(fn: (...args: Args) => Promise<Response>) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (err) {
      if (err instanceof AppError) {
        return json({ error: { code: err.code, message: err.message, details: err.details } }, err.status);
      }
      console.error("Unhandled API error", err);
      return json({ error: { code: "internal", message: "Something went wrong. Please try again." } }, 500);
    }
  };
}

export async function parseJson<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw badRequest("Request body must be valid JSON.");
  }
  try {
    return schema.parse(body);
  } catch (err) {
    if (err instanceof ZodError)
      throw badRequest(
        err.issues[0]?.message ?? "Invalid request.",
        err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      );
    throw err;
  }
}
