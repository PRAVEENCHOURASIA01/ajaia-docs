import { cookies } from "next/headers";
import { getDb } from "./db";
import { findUserById, type UserSummary } from "./documents";
import { unauthorized } from "./errors";
import { SESSION_COOKIE, verifySessionToken } from "./session";

export async function getCurrentUser(): Promise<UserSummary | null> {
  const store = await cookies();
  const userId = verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (!userId) return null;
  return findUserById(await getDb(), userId);
}

export async function requireUser(): Promise<UserSummary> {
  const user = await getCurrentUser();
  if (!user) throw unauthorized();
  return user;
}
