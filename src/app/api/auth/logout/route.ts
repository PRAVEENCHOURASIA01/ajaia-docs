import { handle, json } from "@/lib/http";
import { SESSION_COOKIE } from "@/lib/session";

export const POST = handle(async () => {
  const res = json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
});
