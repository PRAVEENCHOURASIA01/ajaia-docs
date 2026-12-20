import { getDb } from "@/lib/db";
import { findUserByEmail } from "@/lib/documents";
import { notFound } from "@/lib/errors";
import { handle, json, parseJson } from "@/lib/http";
import { createSessionToken, SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from "@/lib/session";
import { loginSchema } from "@/lib/validation";

export const POST = handle(async (req: Request) => {
  const { email } = await parseJson(req, loginSchema);
  const user = await findUserByEmail(await getDb(), email);
  if (!user) throw notFound("No demo account with that email. Use one of the accounts listed below.");
  const res = json({ user });
  res.cookies.set(SESSION_COOKIE, createSessionToken(user.id), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return res;
});
