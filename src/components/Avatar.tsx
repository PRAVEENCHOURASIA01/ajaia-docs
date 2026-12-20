import type { UserSummary } from "@/lib/documents";

export function Avatar({ user, size = 28 }: { user: Pick<UserSummary, "name" | "color">; size?: number }) {
  const initials = user.name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <span
      className="avatar"
      title={user.name}
      style={{ background: user.color, width: size, height: size, fontSize: size * 0.4 }}
    >
      {initials}
    </span>
  );
}
