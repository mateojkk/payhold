import { useEffect, useState } from "react";
import { shortenAddress } from "./format";
import { DEFAULT_REALM_PATH, queryEval } from "./gno";

const USERNAME_KEY = (address: string) => `payhold.username.${address.toLowerCase()}`;

/** The username chosen on this device for an address, or "". */
export function getUsername(address: string): string {
  if (!address) return "";
  try {
    return window.localStorage.getItem(USERNAME_KEY(address)) ?? "";
  } catch {
    return "";
  }
}

export function setUsername(address: string, name: string): void {
  try {
    window.localStorage.setItem(USERNAME_KEY(address), name.toLowerCase());
  } catch {
    // Private mode: the name simply will not persist.
  }
}

/** null when valid, else a plain error message. */
export function validateUsername(name: string): string | null {
  const clean = name.trim().toLowerCase();
  if (clean.length < 3) return "Use at least 3 characters.";
  if (clean.length > 20) return "Use at most 20 characters.";
  if (!/^[a-z0-9][a-z0-9-]*$/.test(clean)) {
    return "Letters, numbers and hyphens only.";
  }
  if (isReservedUsername(clean)) return "That name is reserved.";
  return null;
}

/** @username when one was chosen on this device, else the shortened address. */
export function displayName(address: string, head = 8, tail = 5): string {
  const username = getUsername(address);
  return username ? `@${username}` : shortenAddress(address, head, tail);
}

/** Stable FNV-1a hash of a seed string. */
export function hashSeed(seed: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

const AVATAR_VARIANT_KEY = (address: string) => `payhold.avatarVariant.${address.toLowerCase()}`;

export function getAvatarVariant(address: string): number {
  if (!address) return 0;
  try {
    return Math.max(0, Number(window.localStorage.getItem(AVATAR_VARIANT_KEY(address)) ?? 0) || 0);
  } catch {
    return 0;
  }
}

export function setAvatarVariant(address: string, variant: number): void {
  try {
    window.localStorage.setItem(AVATAR_VARIANT_KEY(address), String(Math.max(0, variant)));
  } catch {
    // Private mode: variant lasts this page load only via re-render.
  }
}

/** Mirrors the realm's reserved-word rule (anti-impersonation). */
export function isReservedUsername(name: string): boolean {
  const reserved = new Set([
    "admin", "support", "official", "staff", "security", "moderator",
    "team", "help", "mod", "payhold", "makefun", "agentfun", "arbiter", "grader", "root",
  ]);
  for (const seg of name.toLowerCase().split("-")) {
    if (reserved.has(seg)) return true;
    if (seg.includes("official") || seg.includes("payhold") || seg.includes("makefun") || seg.includes("agentfun")) return true;
    for (const w of ["admin", "support", "staff", "security", "moderator"]) {
      if (seg.startsWith(w)) return true;
    }
  }
  return false;
}

const chainNameCache = new Map<string, string>();
const chainNameListeners = new Set<() => void>();

export function setChainUsernameCache(address: string, name: string): void {
  if (!address) return;
  chainNameCache.set(address, name.trim().toLowerCase());
  for (const listener of chainNameListeners) listener();
}

export async function fetchChainUsername(rpcUrl: string, address: string): Promise<string> {
  if (!address || !rpcUrl) return "";
  try {
    const raw = await queryEval(rpcUrl, `${DEFAULT_REALM_PATH}.GetUsernameJSON("${address}")`);
    const parsed = JSON.parse(raw) as { username?: string };
    const clean = (parsed.username ?? "").trim().toLowerCase();
    chainNameCache.set(address, clean);
    for (const listener of chainNameListeners) listener();
    return clean;
  } catch {
    return chainNameCache.get(address) ?? "";
  }
}

/**
 * Resolve usernames from the on-chain registry (the trustworthy
 * source - device-local names are only a fallback). Results are cached
 * per address for the session; failures cache as "" (fall back).
 */
export function useChainUsernames(addresses: string[], rpcUrl: string): Map<string, string> {
  const [names, setNames] = useState<Map<string, string>>(() => new Map(chainNameCache));
  useEffect(() => {
    const onChange = () => setNames(new Map(chainNameCache));
    chainNameListeners.add(onChange);
    return () => {
      chainNameListeners.delete(onChange);
    };
  }, []);
  const key = [...new Set(addresses.filter(Boolean))].sort().join(",");
  useEffect(() => {
    if (!key || !rpcUrl) return;
    let live = true;
    const missing = key.split(",").filter((a) => !chainNameCache.has(a));
    if (missing.length === 0) return;
    void Promise.all(
      missing.map(async (a) => {
        try {
          const raw = await queryEval(rpcUrl, `${DEFAULT_REALM_PATH}.GetUsernameJSON("${a}")`);
          const parsed = JSON.parse(raw) as { username?: string };
          chainNameCache.set(a, parsed.username ?? "");
        } catch {
          chainNameCache.set(a, "");
        }
      }),
    ).then(() => {
      if (live) setNames(new Map(chainNameCache));
    });
    return () => {
      live = false;
    };
  }, [key, rpcUrl]);
  return names;
}

/** Chain username when registered, else the device-local display name. */
export function displayNameResolved(address: string, chainNames: Map<string, string>): string {
  const onChain = chainNames.get(address);
  return onChain ? `@${onChain}` : displayName(address);
}
