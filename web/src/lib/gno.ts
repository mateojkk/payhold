import type { CompetitionRecord, EntryRecord, PayholdStats } from "../types/payhold";

export const DEFAULT_REALM_PATH = "gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v22";

export type NetworkId = "local" | "onyx";

export interface NetworkPreset {
  id: NetworkId;
  label: string;
  shortLabel: string;
  rpcUrl: string;
  gnowebUrl: string;
  chainId: string;
  hint: string;
}

export const NETWORK_PRESETS: NetworkPreset[] = [
  {
    id: "onyx",
    label: "Onyx testnet",
    shortLabel: "Onyx",
    rpcUrl: "https://gno.rpc.testnet.cumulo.me",
    gnowebUrl: "https://onyx.testnets.gno.land",
    chainId: "onyx-1",
    hint: "Live Gno.land testnet",
  },
  {
    id: "local",
    label: "Local node",
    shortLabel: "Local",
    rpcUrl: "http://127.0.0.1:26657",
    gnowebUrl: "http://127.0.0.1:8888",
    chainId: "dev",
    hint: "Local node on port 26657",
  },
];

export function getNetwork(id: NetworkId): NetworkPreset {
  return NETWORK_PRESETS.find((network) => network.id === id) ?? NETWORK_PRESETS[0]!;
}

interface AdenaResponse<T = unknown> {
  code: number;
  status?: string;
  type?: string;
  message?: string;
  data?: T;
}

/** Adena's provider can leave a promise pending forever if its popup never opens. */
function withTimeout<T>(work: Promise<T>, ms: number, action: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(`Adena did not answer the ${action} request. Unlock the extension, allow its popup, then try again.`));
    }, ms);
    work.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (cause: unknown) => {
        window.clearTimeout(timer);
        reject(cause);
      },
    );
  });
}

interface AdenaProvider {
  AddEstablish: (name: string) => Promise<AdenaResponse>;
  GetAccount: () => Promise<AdenaResponse<{ address: string; coins?: string }>>;
  GetNetwork?: () => Promise<AdenaResponse<{ chainId?: string; networkId?: string }>>;
  SwitchNetwork?: (chainId: string) => Promise<AdenaResponse>;
  DoContract: (params: {
    messages: Array<{
      type: string;
      value: {
        caller: string;
        send: string;
        pkg_path: string;
        func: string;
        args: string[];
        max_deposit?: string;
      };
    }>;
    gasFee?: number;
    gasWanted?: number;
    memo?: string;
  }) => Promise<AdenaResponse<{ hash?: string }>>;
}

declare global {
  interface Window {
    adena?: AdenaProvider;
  }
}

function toBase64(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

function fromBase64(value: string): string {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new TextDecoder().decode(bytes);
}

function parseGnoStringResult(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^\(([\s\S]*)\s+string\)$/);
  const inner = match ? (match[1] ?? "").trim() : trimmed;
  if (inner.startsWith('"') && inner.endsWith('"')) {
    try {
      return JSON.parse(inner) as string;
    } catch {
      return inner.slice(1, -1);
    }
  }
  return inner;
}

/**
 * Query a realm expression through `vm/qeval`.
 *
 * Current Onyx nodes put the result in `ResponseBase.Data`; older nodes used
 * `Value`. Both are kept so the studio works on local gnodev as well.
 */
/** POST to the node with a deadline and retries; the RPC can stall. */
// The Onyx RPC sits behind an ALB whose targets answer only intermittently
// (fast 502s from a dead backend, occasional hangs). A single attempt is a
// coin flip, so reads retry through to the healthy backend: 502s fail in
// under a second, making extra attempts cheap when they matter most.
async function rpcPost(rpcUrl: string, body: unknown, attempts = 5, timeoutMs = 5_000): Promise<Response> {
  // The official Onyx RPC sits behind an ALB whose targets flap between fast
  // 502s and full hangs, so the default preset now points at Cumulo's public
  // onyx-1 node (measured: same chain, ~1s qeval). The official endpoint
  // stays as an automatic fallback if the primary ever dies.
  const endpoints =
    rpcUrl.includes("cumulo") && !rpcUrl.includes("onyx")
      ? [rpcUrl, "https://rpc.onyx.testnets.gno.land:443"]
      : [rpcUrl];
  let lastError: unknown = new Error("RPC unreachable");
  for (const endpoint of endpoints) {
    const tries = endpoint === rpcUrl ? attempts : 2;
    let hangs = 0;
    for (let attempt = 0; attempt < tries; attempt += 1) {
      // A hung backend eats the full deadline per attempt. Two hangs in a row
      // means that endpoint is wedged; move on instead of burning minutes.
      // Fast 502s stay cheap, so they still get every attempt.
      if (hangs >= 2) break;
      if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`RPC HTTP ${response.status}`);
        return response;
      } catch (cause) {
        lastError = cause;
        if (cause instanceof DOMException && cause.name === "AbortError") hangs += 1;
      } finally {
        window.clearTimeout(timer);
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error("RPC unreachable");
}

export async function queryEval(rpcUrl: string, expression: string): Promise<string> {
  const response = await rpcPost(rpcUrl, {
    jsonrpc: "2.0",
    id: Date.now(),
    method: "abci_query",
    params: {
      path: "vm/qeval",
      data: toBase64(expression),
    },
  });

  const payload = (await response.json()) as {
    error?: { message?: string };
    result?: {
      response?: {
        ResponseBase?: {
          Error?: string | null;
          Log?: string;
          Data?: string | null;
        };
        Error?: string;
        Log?: string;
        Value?: string | null;
      };
    };
  };

  if (payload.error) {
    throw new Error(payload.error.message || "JSON-RPC error");
  }

  const result = payload.result?.response;
  if (!result) {
    throw new Error("Empty ABCI response");
  }

  const error = result.ResponseBase?.Error ?? result.Error;
  if (error) {
    throw new Error(error || result.ResponseBase?.Log || result.Log || "ABCI error");
  }

  const encoded = result.ResponseBase?.Data ?? result.Value;
  if (!encoded) {
    throw new Error("No value returned from vm/qeval");
  }

  return parseGnoStringResult(fromBase64(encoded));
}

/** Fetches every page of `ListCompetitionsJSON`, newest first, plus entries. */
export async function fetchCompetitions(
  rpcUrl: string,
  realmPath: string,
): Promise<{ competitions: CompetitionRecord[]; entries: EntryRecord[]; stats: PayholdStats }> {
  // Stats and page zero go out together: serial round-trips double the
  // exposure to a flaky node. Further pages (rare) follow from the count.
  const [statsRaw, firstPage] = await Promise.all([
    queryEval(rpcUrl, `${realmPath}.GetStatsJSON()`),
    queryEval(rpcUrl, `${realmPath}.ListCompetitionsJSON(0,50)`),
  ]);
  const stats = JSON.parse(statsRaw) as PayholdStats;
  const pages = Math.ceil(stats.totalCompetitions / 50);
  let competitions: CompetitionRecord[] = (JSON.parse(firstPage) as CompetitionRecord[]).sort(
    (a, b) => b.id - a.id,
  );
  if (pages > 1) {
    const rest = await Promise.all(
      Array.from({ length: pages - 1 }, (_, i) =>
        queryEval(rpcUrl, `${realmPath}.ListCompetitionsJSON(${(i + 1) * 50},50)`),
      ),
    );
    competitions = [firstPage, ...rest]
      .flatMap((page) => JSON.parse(page) as CompetitionRecord[])
      .sort((left, right) => right.id - left.id);
  }
  const entryPages = await Promise.all(
    competitions.map((comp) => fetchCompetitionEntries(rpcUrl, realmPath, comp.id)),
  );
  return { competitions, entries: entryPages.flat(), stats };
}

export async function fetchCompetitionEntries(
  rpcUrl: string,
  realmPath: string,
  compId: number,
): Promise<EntryRecord[]> {
  const raw = await queryEval(rpcUrl, `${realmPath}.ListEntriesJSON(${compId})`);
  return JSON.parse(raw) as EntryRecord[];
}

/** Latest chain height for deadline countdowns (ABCI status). */
export async function fetchBalanceUgnot(rpcUrl: string, address: string): Promise<number | null> {
  if (!rpcUrl || !address) return null;
  try {
    const response = await rpcPost(
      rpcUrl,
      {
        jsonrpc: "2.0",
        id: Date.now(),
        method: "abci_query",
        params: {
          path: `bank/balances/${address}`,
          data: "",
        },
      },
      2,
      4_000,
    );
    const payload = (await response.json()) as {
      result?: {
        response?: {
          ResponseBase?: { Data?: string | null };
          Value?: string | null;
        };
      };
    };
    const encoded = payload.result?.response?.ResponseBase?.Data ?? payload.result?.response?.Value;
    if (!encoded) return 0;
    const raw = fromBase64(encoded).replace(/"/g, "").trim();
    const match = raw.match(/(?:^|,)(\d+)ugnot(?:,|$)/);
    return match ? Number(match[1]) : 0;
  } catch {
    return null;
  }
}

export async function fetchChainHeight(rpcUrl: string): Promise<number | null> {
  try {
    const response = await rpcPost(
      rpcUrl,
      // This server rejects the legacy empty-array params ("expected 1
      // parameters ([heightGte])"); an empty object returns sync_info.
      { jsonrpc: "2.0", id: 1, method: "status", params: {} },
      1,
      4_000,
    );
    const payload = (await response.json()) as {
      result?: { sync_info?: { latest_block_height?: string } };
    };
    const height = Number(payload.result?.sync_info?.latest_block_height ?? "0");
    return Number.isFinite(height) && height > 0 ? height : null;
  } catch {
    return null;
  }
}

export function hasAdena(): boolean {
  return typeof window !== "undefined" && typeof window.adena !== "undefined";
}

export async function ensureAdenaOnyxNetwork(): Promise<void> {
  const adena = window.adena;
  if (!adena?.GetNetwork) return;
  try {
    const net = await withTimeout(adena.GetNetwork(), 8_000, "network check");
    const activeChain = net?.data?.chainId || net?.data?.networkId || "";
    if (!activeChain || activeChain === "onyx-1") return;
    if (!adena.SwitchNetwork) {
      throw new Error(`Adena Wallet is on "${activeChain}". Switch Adena to Onyx (onyx-1) and try again.`);
    }
    const switched = await withTimeout(adena.SwitchNetwork("onyx-1"), 30_000, "network switch");
    if (switched.code !== 0 && !/already|onyx-1/i.test(switched.message ?? "")) {
      throw new Error(switched.message || "Switch Adena Wallet to Onyx (onyx-1) and try again.");
    }
  } catch (err) {
    if (err instanceof Error && /onyx-1|Switch Adena/i.test(err.message)) {
      throw err;
    }
  }
}

export async function connectAdena(): Promise<string> {
  const adena = window.adena;
  if (!adena) {
    throw new Error("Adena Wallet not detected. Install the extension, or reload the page if it is already installed.");
  }

  const establishment = await withTimeout(adena.AddEstablish("Payhold"), 120_000, "connection");
  if (establishment.code !== 0 && !/already|exist/i.test(establishment.message ?? "")) {
    throw new Error(establishment.message || "Adena rejected the connection request.");
  }

  await ensureAdenaOnyxNetwork().catch(() => {});

  const account = await withTimeout(adena.GetAccount(), 20_000, "account");
  const address = account.data?.address;
  if (!address) {
    throw new Error(account.message || "Adena did not return an account.");
  }
  return address;
}

/** Try to restore a previously approved Adena session without prompting. */
export async function restoreAdena(): Promise<string> {
  if (!hasAdena() || !readStoredWallet()) return "";
  try {
    const account = await withTimeout(window.adena!.GetAccount(), 10_000, "session");
    return account?.data?.address ?? "";
  } catch {
    return "";
  }
}

const WALLET_STORAGE_KEY = "payhold.wallet.address";

export function readStoredWallet(): string {
  try {
    return window.localStorage.getItem(WALLET_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function storeWallet(address: string): void {
  try {
    window.localStorage.setItem(WALLET_STORAGE_KEY, address);
  } catch {
    // Storage can be unavailable in private mode; the session still works.
  }
}

export function clearStoredWallet(): void {
  try {
    window.localStorage.removeItem(WALLET_STORAGE_KEY);
  } catch {
    // Ignore.
  }
}

export interface RealmCallMessage {
  realmPath: string;
  func: string;
  args: string[];
  sendUgnot?: number;
  maxDepositUgnot?: number;
}

export async function callRealmBatchTx(params: {
  caller: string;
  calls: RealmCallMessage[];
  memo?: string;
}): Promise<string> {
  const adena = window.adena;
  if (!adena) {
    throw new Error("Adena Wallet not detected.");
  }

  await ensureAdenaOnyxNetwork();

  const result = await withTimeout(
    adena.DoContract({
      messages: params.calls.map((call) => ({
        type: "/vm.m_call",
        value: {
          caller: params.caller,
          send: call.sendUgnot && call.sendUgnot > 0 ? `${call.sendUgnot}ugnot` : "",
          pkg_path: call.realmPath,
          func: call.func,
          args: call.args,
          max_deposit: call.maxDepositUgnot && call.maxDepositUgnot > 0 ? `${call.maxDepositUgnot}ugnot` : "2000000ugnot",
        },
      })),
      gasFee: 500_000,
      gasWanted: 10_000_000,
      memo: params.memo ?? "Payhold",
    }),
    180_000,
    "transaction",
  );

  if (result.code !== 0) {
    throw new Error(result.message || "Adena rejected the transaction.");
  }
  return result.data?.hash ?? "submitted";
}

export async function callRealmTx(params: {
  caller: string;
  realmPath: string;
  func: string;
  args: string[];
  sendUgnot?: number;
  memo?: string;
}): Promise<string> {
  return callRealmBatchTx({
    caller: params.caller,
    calls: [
      {
        realmPath: params.realmPath,
        func: params.func,
        args: params.args,
        sendUgnot: params.sendUgnot,
      },
    ],
    memo: params.memo,
  });
}

export function buildCreateCompetitionArgs(params: {
  title: string;
  description: string;
  entryBlocks: number;
  challengeBlocks: number;
  prizeBps: string;
  grading: string;
}): string[] {
  return [
    params.title,
    params.description,
    String(params.entryBlocks),
    String(params.challengeBlocks),
    params.prizeBps,
    params.grading,
  ];
}

export function buildGnokeyCallCmd(params: {
  realmPath: string;
  func: string;
  args: string[];
  chainId: string;
  remote: string;
  sendUgnot?: number;
}): string {
  const argFlags = params.args.map((arg) => `-args ${JSON.stringify(arg)}`).join(" ");
  const sendFlag =
    params.sendUgnot && params.sendUgnot > 0 ? ` -send "${params.sendUgnot}ugnot"` : "";
  // 500k fee cap: the signer only needs this much upfront balance (the
  // unused part is refunded), not the old 1 GNOT.
  return `gnokey maketx call -pkgpath "${params.realmPath}" -func "${params.func}" ${argFlags}${sendFlag} -gas-fee 500000ugnot -gas-wanted 10000000 -chainid "${params.chainId}" -remote "${params.remote}" <KEY_NAME>`;
}

function realmRoute(): string {
  return DEFAULT_REALM_PATH.replace(/^gno\.land\/r\//, "");
}

export function gnowebRealmUrl(gnowebUrl: string): string {
  return `${gnowebUrl.replace(/\/$/, "")}/r/${realmRoute()}`;
}

export function gnowebJobUrl(gnowebUrl: string, id: number): string {
  return `${gnowebRealmUrl(gnowebUrl)}:j/${id}`;
}

export function gnowebWorkersUrl(gnowebUrl: string): string {
  return `${gnowebRealmUrl(gnowebUrl)}:workers`;
}
