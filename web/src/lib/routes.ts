import type { View } from "../types/ui";

export const PATHS: Record<View, string> = {
  landing: "/",
  board: "/app",
  comp: "/app/comp",
  create: "/app/create",
  profile: "/app/u",
  settings: "/app/settings",
  notifications: "/app/notifications",
};

/** Who may open a route: anyone, or a wallet-backed member. There is no login wall:
 * signed-out visitors browse as observers and connect only to sign. */
export type Access = "public" | "member";

export const ACCESS: Record<View, Access> = {
  landing: "public",
  board: "public",
  comp: "public",
  create: "public",
  profile: "public",
  settings: "public",
  notifications: "public",
};

export function pathForView(view: View): string {
  return PATHS[view];
}

export function pathForProfile(address: string): string {
  return `/app/u/${address}`;
}

/** The address in `/app/u/g1...`, or null on any other path. */
export function profileAddressFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/app\/u\/(g1[0-9a-z]{38})/);
  return match ? (match[1] ?? null) : null;
}

export function pathForComp(id: number): string {
  return `/app/comp/${id}`;
}

/** The competition id in `/app/comp/123` (legacy `/app/job/123` too), or null. */
export function compIdFromPath(pathname: string): number | null {
  const match = pathname.match(/^\/app\/(?:comp|job)\/(\d+)/);
  if (!match) return null;
  const id = Number(match[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function viewFromPath(pathname: string): View {
  if (pathname.startsWith("/app/create")) return "create";
  if (pathname.startsWith("/app/agent")) return "board"; // retired: agent entry is /skill.md
  if (pathname.startsWith("/app/workers")) return "board";
  if (pathname.startsWith("/app/comp") || pathname.startsWith("/app/job")) return "comp";
  if (pathname.startsWith("/app/u/")) return "profile";
  if (pathname.startsWith("/app/settings")) return "settings";
  if (pathname.startsWith("/app/notifications")) return "notifications";
  if (pathname.startsWith("/app")) return "board";
  if (pathname.startsWith("/login")) return "board"; // retired: old links land on the board
  return "landing";
}

export type Role = "member" | null;

export function canAccess(view: View, role: Role): boolean {
  return ACCESS[view] === "public" || role === "member";
}

/** Where to go when a guard rejects the current route. */
export function fallbackFor(_view: View): View {
  return "board";
}
