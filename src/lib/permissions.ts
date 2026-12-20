export type Role = "owner" | "editor" | "viewer";
export type ShareRole = Exclude<Role, "owner">;
export type Action = "read" | "edit" | "rename" | "share" | "delete";

const MATRIX: Record<Role, ReadonlySet<Action>> = {
  owner: new Set<Action>(["read", "edit", "rename", "share", "delete"]),
  editor: new Set<Action>(["read", "edit", "rename"]),
  viewer: new Set<Action>(["read"]),
};

export function can(role: Role | null, action: Action): boolean {
  return role !== null && MATRIX[role].has(action);
}

export function resolveRole(ownerId: string, userId: string, shareRole: ShareRole | null): Role | null {
  if (ownerId === userId) return "owner";
  return shareRole;
}
