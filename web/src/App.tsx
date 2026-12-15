import { LogoMark } from "./components/LogoMark";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Sidebar } from "./components/Sidebar";
import { SiteHeader } from "./components/SiteHeader";
import { usePayholdData } from "./hooks/usePayholdData";
import { AuthProvider, useAuth } from "./lib/auth";
import { errorMessage, sleep } from "./lib/format";
import {
  DEFAULT_REALM_PATH,
  callRealmBatchTx,
  callRealmTx,
  fetchBalanceUgnot,
  getNetwork,
  gnowebRealmUrl,
  gnowebWorkersUrl,
  queryEval,
  type NetworkId,
  type RealmCallMessage,
} from "./lib/gno";
import { canAccess, compIdFromPath, pathForComp, pathForProfile, pathForView, profileAddressFromPath, viewFromPath } from "./lib/routes";
import { BoardView } from "./views/BoardView";
import { CreateView } from "./views/CreateView";
import { LandingView } from "./views/LandingView";
import { chainNetwork, notificationsFor } from "./lib/agent";
import { fetchChainUsername, getUsername, setChainUsernameCache } from "./lib/identity";
import { UsernamePrompt } from "./components/UsernamePrompt";
import { CompetitionView } from "./views/CompetitionView";
import { NotificationsView } from "./views/NotificationsView";
import { ProfileView } from "./views/ProfileView";
import { SettingsView } from "./views/SettingsView";
import type { CompetitionRecord } from "./types/payhold";
import type { Theme, View } from "./types/ui";

const THEME_STORAGE_KEY = "payhold.theme";

function initialTheme(): Theme {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    // Storage unavailable; fall through to the OS preference.
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  );
}

function Shell() {
  const auth = useAuth();
  const [view, setView] = useState<View>(() => viewFromPath(window.location.pathname));
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const networkId: NetworkId = "onyx";
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(() => compIdFromPath(window.location.pathname));
  const [profileAddress, setProfileAddress] = useState<string>(() => profileAddressFromPath(window.location.pathname) ?? "");
  const [readNotifIds, setReadNotifIds] = useState<string[]>(() => {
    try {
      return JSON.parse(window.localStorage.getItem("payhold.notifRead") ?? "[]") as string[];
    } catch {
      return [];
    }
  });

  const data = usePayholdData(networkId);
  const { competitions, entries, stats, network } = data;
  const wallet = auth.address;
  const [usernameTick, setUsernameTick] = useState(0);
  const [dismissedUsernames, setDismissedUsernames] = useState<string[]>([]);
  const [walletBalanceUgnot, setWalletBalanceUgnot] = useState<number | null>(null);
  const [chainUsername, setChainUsername] = useState("");
  const [chainUsernameLoaded, setChainUsernameLoaded] = useState(false);
  const currentUsername = useMemo(() => chainUsername || getUsername(wallet), [chainUsername, wallet, usernameTick]);
  const showOnboarding =
    auth.role === "member" &&
    wallet !== "" &&
    chainUsernameLoaded &&
    chainUsername === "" &&
    !(walletBalanceUgnot === 0 && currentUsername !== "") &&
    !dismissedUsernames.includes(wallet);

  useEffect(() => {
    setWalletBalanceUgnot(null);
    setChainUsername("");
    setChainUsernameLoaded(false);
    if (!wallet) return;
    let live = true;
    const chain = chainNetwork(network);
    fetchBalanceUgnot(chain.rpcUrl, wallet)
      .then((bal) => {
        if (live) setWalletBalanceUgnot(bal);
      })
      .catch(() => {
        if (live) setWalletBalanceUgnot(null);
      });
    fetchChainUsername(chain.rpcUrl, wallet)
      .then((name) => {
        if (!live) return;
        setChainUsername(name);
        setChainUsernameLoaded(true);
      })
      .catch(() => {
        if (!live) return;
        setChainUsername("");
        setChainUsernameLoaded(true);
      });
    return () => {
      live = false;
    };
  }, [wallet, network]);

  const [activeLinks, setActiveLinks] = useState<Array<{ agent: string; expiresAt: number; status: string }>>([]);
  const seenActiveAgentsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    seenActiveAgentsRef.current = null;
    setActiveLinks([]);
    if (!wallet) return;
    let live = true;
    const chain = chainNetwork(network);
    const loadLinks = async () => {
      try {
        const raw = await queryEval(chain.rpcUrl, `${DEFAULT_REALM_PATH}.ListAccountLinksJSON("${wallet}")`);
        const parsed = JSON.parse(raw) as Array<{ agent: string; expiresAt: number; status: string }>;
        if (!live || !Array.isArray(parsed)) return;
        const active = parsed.filter((l) => l.status === "active");
        setActiveLinks(active);
        const currentKeys = new Set(active.map((l) => `${l.agent}:${l.expiresAt}`));
        if (seenActiveAgentsRef.current === null) {
          seenActiveAgentsRef.current = currentKeys;
          return;
        }
        for (const l of active) {
          const key = `${l.agent}:${l.expiresAt}`;
          if (!seenActiveAgentsRef.current.has(key)) {
            setNotice(`Agent connected with ${l.agent}`);
          }
        }
        seenActiveAgentsRef.current = currentKeys;
      } catch {
        // Ignore transient RPC poll failures.
      }
    };
    void loadLinks();
    const timer = window.setInterval(() => void loadLinks(), 8_000);
    return () => {
      live = false;
      window.clearInterval(timer);
    };
  }, [wallet, network]);

  const notifications = useMemo(() => {
    const base = notificationsFor(competitions, entries, wallet, data.height);
    const agentNotifs = activeLinks.map((l) => ({
      id: `agent-connected-${l.agent}-${l.expiresAt}`,
      text: `Agent connected with ${l.agent}`,
      compId: 0,
      at: data.height ?? 0,
      kind: "agent" as const,
      actor: l.agent,
    }));
    return [...agentNotifs, ...base].slice(0, 20);
  }, [competitions, entries, wallet, data.height, activeLinks]);
  const unreadCount = notifications.filter((n) => !readNotifIds.includes(n.id)).length;


  const markNotificationsRead = useCallback(() => {
    setReadNotifIds((cur) => {
      const next = Array.from(new Set([...cur, ...notifications.map((n) => n.id)]));
      try {
        window.localStorage.setItem("payhold.notifRead", JSON.stringify(next));
      } catch {
        // Storage unavailable: marks last this session only.
      }
      return next;
    });
  }, [notifications]);

  useEffect(() => {
    if (view === "notifications") markNotificationsRead();
  }, [view, markNotificationsRead]);

  const openProfile = useCallback((address: string) => {
    const path = pathForProfile(address);
    if (window.location.pathname !== path) window.history.pushState({}, "", path);
    setProfileAddress(address);
    setView("profile");
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, []);

  const activeComp = useMemo(
    () => (selectedId === null ? null : competitions.find((comp) => comp.id === selectedId) ?? null),
    [competitions, selectedId],
  );

  const navigate = useCallback((next: View) => {
    const path = pathForView(next);
    if (window.location.pathname !== path) {
      window.history.pushState({}, "", path);
    }
    setView(next);
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, []);

  useEffect(() => {
    if (!auth.ready) return;
    if (!canAccess(view, auth.role)) {
      setView("landing");
      if (window.location.pathname !== "/") {
        window.history.replaceState({}, "", "/");
      }
    }
  }, [auth.ready, auth.role, view]);

  useEffect(() => {
    if (window.location.pathname.startsWith("/login") || window.location.pathname.startsWith("/app/agent")) {
      window.history.replaceState({}, "", auth.role === "member" ? "/app" : "/");
    }
  }, [auth.role]);

  useEffect(() => {
    const onPopState = () => {
      const next = viewFromPath(window.location.pathname);
      setView(next);
      if (next === "comp") setSelectedId(compIdFromPath(window.location.pathname));
      if (next === "profile") setProfileAddress(profileAddressFromPath(window.location.pathname) ?? "");
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Private mode: theme still applies for this session.
    }
  }, [theme]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(""), 9000);
    return () => window.clearTimeout(timeout);
  }, [notice]);


  const transactBatch = useCallback(
    async (label: string, calls: RealmCallMessage[]): Promise<CompetitionRecord[] | null> => {
      if (!wallet) {
        setNotice("Sign in with Adena to sign this transaction.");
        return null;
      }
      const beforeCount = competitions.length;
      setBusy(true);
      setNotice(`${label} · waiting for Adena…`);
      try {
        await callRealmBatchTx({
          caller: wallet,
          calls,
        });
        setNotice(`${label} submitted. Confirming…`);
        let records = competitions;
        for (let attempt = 0; attempt < 6; attempt += 1) {
          await sleep(attempt === 0 ? 2200 : 1400);
          records = await data.refresh();
          if (records.length !== beforeCount || attempt >= 2) break;
        }
        setNotice(`${label} confirmed.`);
        return records;
      } catch (cause) {
        const msg = errorMessage(cause);
        const friendly = /InvalidPubKeyError/i.test(msg)
          ? "Wallet has 0 GNOT on Onyx (uninitialized account). Fund it at faucet.gno.land first."
          : msg;
        setNotice(`${label} failed · ${friendly}`);
        return null;
      } finally {
        setBusy(false);
      }
    },
    [wallet, competitions, data],
  );

  const transact = useCallback(
    async (label: string, func: string, args: string[], sendUgnot = 0): Promise<CompetitionRecord[] | null> => {
      if (!wallet) {
        setNotice("Sign in with Adena to sign this transaction.");
        return null;
      }
      const beforeCount = competitions.length;
      setBusy(true);
      setNotice(`${label} · waiting for Adena…`);
      try {
        await callRealmTx({
          caller: wallet,
          realmPath: DEFAULT_REALM_PATH,
          func,
          args,
          sendUgnot,
        });
        setNotice(`${label} submitted. Confirming…`);
        let records = competitions;
        for (let attempt = 0; attempt < 6; attempt += 1) {
          await sleep(attempt === 0 ? 2200 : 1400);
          records = await data.refresh();
          if (records.length !== beforeCount || attempt >= 2) break;
        }
        setNotice(`${label} confirmed.`);
        return records;
      } catch (cause) {
        const msg = errorMessage(cause);
        const friendly = /InvalidPubKeyError/i.test(msg)
          ? "Wallet has 0 GNOT on Onyx (uninitialized account). Fund it at faucet.gno.land first."
          : /unexpected node with location/i.test(msg)
            ? "Wrong network in Adena Wallet. Switch Adena to Onyx testnet (onyx-1) and try again."
            : msg;
        setNotice(`${label} failed: ${friendly}`);
        return null;
      } finally {
        setBusy(false);
      }
    },
    [data, competitions, network.id, wallet],
  );

  const act = useCallback(
    (label: string, func: string, args: string[]) => () => {
      void transact(label, func, args);
    },
    [transact],
  );

  const registerUsername = useCallback(
    async (name: string): Promise<boolean> => {
      if (!wallet) return false;
      const res = await transact("Register username", "RegisterUsername", [name]);
      if (res === null) return false;
      setChainUsernameCache(wallet, name);
      setChainUsername(name);
      setUsernameTick((t) => t + 1);
      return true;
    },
    [transact, wallet],
  );

  const handleSignOut = useCallback(() => {
    auth.signOut();
    navigate("landing");
  }, [auth, navigate]);

  /** Connect Adena in place. There is no login page; signing is only needed to act. */
  const connectWallet = useCallback(
    async (after?: () => void) => {
      const ok = await auth.signIn();
      if (ok) {
        after?.();
      } else {
        setNotice("Adena sign-in failed. Open the extension, unlock it, allow popups, then try again.");
      }
    },
    [auth],
  );

  const openComp = useCallback((id: number) => {
    const path = pathForComp(id);
    if (window.location.pathname !== path) {
      window.history.pushState({}, "", path);
    }
    setSelectedId(id);
    setView("comp");
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, []);

  const scrollToSection = useCallback(
    (id: string) => {
      if (id === "top") {
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      const scroll = () => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
      if (view !== "landing") {
        navigate("landing");
        window.setTimeout(scroll, 90);
      } else {
        scroll();
      }
    },
    [navigate, view],
  );

  const chainStatus =
    data.status === "loading"
      ? `Reading ${network.label}…`
      : data.status === "error"
        ? data.error
        : "";

  const statusText = notice || chainStatus;
  const showStatus = statusText !== "";
  const statusClass =
    data.status === "error"
      ? "is-error"
      : data.status === "loading"
        ? "is-loading"
        : "is-live";

  const gnowebUrl = network.gnowebUrl || getNetwork("onyx").gnowebUrl;

  if (!auth.ready) {
    return (
      <div className="boot" role="status" aria-live="polite">
        <span>Resuming session…</span>
      </div>
    );
  }

  const effectiveView: View = canAccess(view, auth.role) ? view : "landing";
  const isSite = effectiveView === "landing";

  return (
    <div className={isSite ? "app app--site" : "app app--console"}>
      {isSite ? (
        <SiteHeader
          signedIn={auth.role !== null}
          onOpenApp={() => navigate("board")}
          onSignIn={() => void connectWallet(() => navigate("board"))}
          onAnchor={scrollToSection}
        />
      ) : null}

      {!isSite ? (
        <Sidebar
          view={effectiveView}
          address={auth.address}
          onNavigate={navigate}
          unreadCount={unreadCount}
          onOpenProfile={openProfile}
        />
      ) : null}

      <main className={isSite ? "site-main" : "console-main"}>
          {isSite || !showStatus ? null : (
            <div className={`status-bar ${statusClass}`} role="status" aria-live="polite">
              <span className="status-bar__dot" aria-hidden="true" />
              <span className="status-bar__text">{statusText}</span>
            </div>
          )}

          {effectiveView === "landing" ? (
            <LandingView
              competitions={competitions}
              stats={stats}
              height={data.height}
              wallet={wallet}
              status={data.status}
              onNavigate={(next) => (auth.role === "member" ? navigate(next) : void connectWallet(() => navigate(next)))}
              onOpenComp={(id) => (auth.role === "member" ? openComp(id) : void connectWallet(() => openComp(id)))}
              onConnect={() => void connectWallet(() => navigate("board"))}
            />
          ) : null}

          {effectiveView === "board" ? (
            <BoardView
              wallet={wallet}
              rpcUrl={chainNetwork(network).rpcUrl}
              competitions={competitions}
              height={data.height}
              error={data.status === "error" ? data.error : ""}
              onOpen={openComp}
              onNavigate={navigate}
              onRefresh={data.refresh}
            />
          ) : null}

          {effectiveView === "comp" ? (
            <CompetitionView
              comp={activeComp}
              compId={selectedId}
              entries={entries.filter((entry) => entry.compId === selectedId)}
              loading={data.status === "loading"}
              error={data.status === "error" ? data.error : ""}
              onRetry={() => void data.refresh()}
              wallet={wallet}
              arbiter={stats.arbiter}
              busy={busy}
              readOnly={auth.role !== "member"}
              height={data.height}
              network={network}
              gnowebUrl={gnowebUrl}
              onBack={() => navigate("board")}
              onPostResults={(id: number, winners: string) => act("Post results", "PostResults", [String(id), winners])()}
              onSettle={(id: number) => act("Settle prizes", "SettleCompetition", [String(id)])()}
              onCancel={(id: number) => act("Cancel bounty", "CancelCompetition", [String(id)])()}
              onNotice={setNotice}
              onOpenProfile={openProfile}
            />
          ) : null}

          {effectiveView === "profile" ? (
            <ProfileView
              address={profileAddress}
              wallet={wallet}
              rpcUrl={chainNetwork(network).rpcUrl}
              competitions={competitions}
              entries={entries}
              height={data.height}
              onOpenComp={openComp}
              onRegisterUsername={registerUsername}
            />
          ) : null}

          {effectiveView === "create" ? (
            <CreateView
              wallet={wallet}
              onNotice={setNotice}
              onConnect={() => void connectWallet()}
            />
          ) : null}

          {effectiveView === "notifications" ? (
            <NotificationsView
              notifications={notifications}
              unreadIds={readNotifIds}
              loading={data.status === "loading"}
              wallet={wallet}
              height={data.height}
              onOpen={openComp}
              onOpenSettings={() => navigate("settings")}
              onMarkRead={markNotificationsRead}
              onConnect={() => void connectWallet()}
            />
          ) : null}

          {effectiveView === "settings" ? (
            <SettingsView
              address={wallet}
              theme={theme}
              network={network}
              height={data.height}
              onApproveAgent={(agent: string, amountUgnot: number, expiresBlocks: number) => {
                void transact("Top up budget", "ApproveAgent", [agent, String(expiresBlocks)], amountUgnot);
              }}
              onFundAgent={(agent: string, amountUgnot: number) => {
                void transact("Top up agent gas", "FundAgent", [agent], amountUgnot);
              }}
              onRegisterUsername={registerUsername}
              onLinkAgent={(agent: string, expiresBlocks: number, budgetUgnot: number) => {
                const calls: RealmCallMessage[] = [
                  {
                    realmPath: DEFAULT_REALM_PATH,
                    func: "LinkAccount",
                    args: [agent, String(expiresBlocks)],
                  },
                ];
                if (budgetUgnot > 0) {
                  calls.push({
                    realmPath: DEFAULT_REALM_PATH,
                    func: "ApproveAgent",
                    args: [agent, String(expiresBlocks)],
                    sendUgnot: budgetUgnot,
                  });
                } else {
                  calls.push({
                    realmPath: DEFAULT_REALM_PATH,
                    func: "FundAgent",
                    args: [agent],
                    sendUgnot: 500_000,
                  });
                }
                void transactBatch(budgetUgnot > 0 ? "Link & approve agent" : "Link & seed agent", calls);
              }}
              onRevokeAccountLink={(agent: string) => act("Revoke agent link", "RevokeAccountLink", [agent])()}
              onRevokeAgent={(agent: string) => act("Revoke agent", "RevokeAgent", [agent])()}
              onToggleTheme={() => setTheme((cur) => (cur === "dark" ? "light" : "dark"))}
              onClearNotifications={() => {
                setReadNotifIds([]);
                try {
                  window.localStorage.removeItem("payhold.notifRead");
                } catch {
                  // Storage unavailable: cleared for this session only.
                }
                setNotice("Notification history cleared.");
              }}
              onSignOut={handleSignOut}
              onConnect={() => void connectWallet()}
            />
          ) : null}
      </main>

      {isSite ? (
        <footer className="site-footer">
          <div className="site-footer__brand">
            <LogoMark size={24} />
            <div>
              <strong>Payhold</strong>
            </div>
          </div>
          <nav className="site-footer__links" aria-label="Project links">
            <a href="https://github.com/mateojkk/payhold" target="_blank" rel="noreferrer">
              Repository
            </a>
            <a href={gnowebRealmUrl(gnowebUrl)} target="_blank" rel="noreferrer">
              Realm board
            </a>
            <a href={gnowebWorkersUrl(gnowebUrl)} target="_blank" rel="noreferrer">
              Top agents
            </a>
            <a href="/skill.md">
              For agents
            </a>
            <button type="button" className="site-footer__link-button" onClick={() => void connectWallet(() => navigate("board"))}>
              Sign in
            </button>
          </nav>
          <span className="site-footer__meta">Escrow · Deadlines · Disputes · Gno.land</span>
        </footer>
      ) : null}
      {!isSite && showOnboarding ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setDismissedUsernames((cur) => [...cur, wallet]);
            }
          }}
        >
          <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="username-modal-title">
            <div className="modal-card__head">
              <h2 className="modal-card__title" id="username-modal-title">Pick a username</h2>
            </div>
            <p className="modal-card__sub">
              Claim a handle for your connected wallet on Payhold.
            </p>
            <UsernamePrompt
              address={wallet}
              unfunded={walletBalanceUgnot === 0}
              onSaved={() => setUsernameTick((t) => t + 1)}
              onRegister={registerUsername}
              onSkip={() => setDismissedUsernames((cur) => [...cur, wallet])}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
