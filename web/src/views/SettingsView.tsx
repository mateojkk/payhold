import { useEffect, useRef, useState } from "react";
import { Avatar } from "../components/Avatar";
import { UsernamePrompt } from "../components/UsernamePrompt";
import { displayName, displayNameResolved, getAvatarVariant, getUsername, setAvatarVariant, useChainUsernames } from "../lib/identity";
import { chainNetwork, connectPrompt } from "../lib/agent";
import { copyText } from "../lib/copy";
import { blocksForDuration, formatGnot, gnotToUgnot, timeRemaining } from "../lib/format";
import { DEFAULT_REALM_PATH, queryEval, type NetworkPreset } from "../lib/gno";
import type { AgentBudget } from "../types/payhold";

interface AccountLinkRow {
  funder: string;
  agent: string;
  status: string;
  accepted: boolean;
  expiresAt: number;
}

interface SettingsViewProps {
  address: string;
  theme: "light" | "dark";
  network: NetworkPreset;
  height: number | null;
  onApproveAgent: (agent: string, amountUgnot: number, expiresBlocks: number) => void;
  onFundAgent: (agent: string, amountUgnot: number) => void;
  onLinkAgent: (agent: string, expiresBlocks: number, budgetUgnot: number) => void;
  onRegisterUsername: (name: string) => Promise<boolean> | boolean | void;
  onRevokeAccountLink: (agent: string) => void;
  onRevokeAgent: (agent: string) => void;
  onToggleTheme: () => void;
  onClearNotifications: () => void;
  onSignOut: () => void;
  onConnect: () => void;
}

export function SettingsView({
  address,
  theme,
  network,
  height,
  onApproveAgent,
  onFundAgent,
  onLinkAgent,
  onRegisterUsername,
  onRevokeAccountLink,
  onRevokeAgent,
  onToggleTheme,
  onClearNotifications,
  onSignOut,
  onConnect,
}: SettingsViewProps) {
  const [tick, setTick] = useState(0);
  const [agentAddr, setAgentAddr] = useState("");
  const [budgetAmount, setBudgetAmount] = useState("10");
  const [durationDays, setDurationDays] = useState(30);
  const [budgets, setBudgets] = useState<AgentBudget[]>([]);
  const [links, setLinks] = useState<AccountLinkRow[]>([]);
  const [pairingCode, setPairingCode] = useState("");
  const [pairingMsg, setPairingMsg] = useState("");
  const [linkInfo, setLinkInfo] = useState<{ status: string; expiresAt?: number } | null>(null);

  const agentClean = agentAddr.trim();
  const agentValid = /^g1[0-9a-z]{38}$/.test(agentClean) && agentClean !== address;
  useEffect(() => {
    if (!address) return;
    let live = true;
    const chain = chainNetwork(network);
    const load = async () => {
      try {
        const data = await queryEval(chain.rpcUrl, `${DEFAULT_REALM_PATH}.ListAgentBudgetsJSON("${address}")`);
        if (live) setBudgets(JSON.parse(data) as AgentBudget[]);
      } catch {
        if (live) setBudgets([]);
      }
      try {
        const data = await queryEval(chain.rpcUrl, `${DEFAULT_REALM_PATH}.ListAccountLinksJSON("${address}")`);
        const parsed = JSON.parse(data) as AccountLinkRow[];
        if (live) setLinks(Array.isArray(parsed) ? parsed : []);
      } catch {
        if (live) setLinks([]);
      }
      if (agentValid) {
        try {
          const data = await queryEval(
            chain.rpcUrl,
            `${DEFAULT_REALM_PATH}.GetAccountLinkJSON("${address}","${agentClean}")`,
          );
          if (live) setLinkInfo(JSON.parse(data) as { status: string; expiresAt?: number });
        } catch {
          if (live) setLinkInfo(null);
        }
      } else if (live) {
        setLinkInfo(null);
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), 8_000);
    return () => {
      live = false;
      window.clearInterval(timer);
    };
  }, [address, network, agentClean, agentValid]);

  const chainNames = useChainUsernames(
    [address, ...links.map((l) => l.agent), ...budgets.map((b) => b.agent)],
    chainNetwork(network).rpcUrl,
  );
  const chainUsername = address ? chainNames.get(address) ?? "" : "";
  const budgetUgnot = budgetAmount.trim() === "" || budgetAmount.trim() === "0" ? 0 : gnotToUgnot(budgetAmount);
  // The realm rejects expiries past MaxBlocks (1,000,000 blocks ≈ 46 days
  // at ~4s/block) - chips stay under it and the clamp guarantees it.
  const expiryBlocks = Math.min(blocksForDuration(durationDays * 86400), 1_000_000);
  const visibleLinks = links.filter((l) => l.status === "active" || l.status === "pending");
  const isLinked = linkInfo?.status === "active";
  const linkLine = !agentClean
    ? ""
    : !agentValid
      ? "Enter a full agent address. It cannot be your own."
      : linkInfo === null
        ? "Checking link status…"
        : linkInfo.status === "active"
          ? `Linked · expires ${linkInfo.expiresAt ? timeRemaining(linkInfo.expiresAt, height) : "soon"}.`
          : linkInfo.status === "pending"
            ? "Waiting for the agent to accept."
            : linkInfo.status === "revoked"
              ? "Revoked. Link again to re-offer."
              : linkInfo.status === "expired"
                ? "Expired. Link again to re-offer."
                : "Not linked yet.";

  function connectFromPairing(input: string, autoTriggered = false) {
    const raw = input.trim();
    const pairMatch = raw.match(/^(?:PAYHOLD-)?(\d{8})-(g1[0-9a-z]{38})$/i);
    if (pairMatch) {
      const code = pairMatch[1]!;
      const matchedAddr = pairMatch[2]!.toLowerCase();
      if (matchedAddr === address) {
        setPairingMsg("That pairing code uses your own wallet address. Ask your agent to use its own signing key.");
        return;
      }
      setAgentAddr(matchedAddr);
      setPairingCode("");
      const amount = budgetUgnot ?? 0;
      setPairingMsg(
        `Code ${code} verified for ${displayNameResolved(matchedAddr, chainNames)} - opening Adena to ${amount > 0 ? `link & approve ${formatGnot(amount)}` : "link & seed 0.5 GNOT gas"}…`,
      );
      onLinkAgent(matchedAddr, expiryBlocks, amount);
      setLinkInfo({ status: "pending" });
      return;
    }
    if (autoTriggered) return;
    if (/^g1[0-9a-z]{38}$/i.test(raw)) {
      const matchedAddr = raw.toLowerCase();
      if (matchedAddr === address) {
        setPairingMsg("That is your own wallet address. Enter your agent's signing address.");
        return;
      }
      setAgentAddr(matchedAddr);
      setPairingCode("");
      const amount = budgetUgnot ?? 0;
      setPairingMsg(`Connecting ${displayNameResolved(matchedAddr, chainNames)} - opening Adena…`);
      onLinkAgent(matchedAddr, expiryBlocks, amount);
      setLinkInfo({ status: "pending" });
      return;
    }
    setPairingMsg("Paste the pairing code your agent sent (PAYHOLD-12345678-g1… or its g1… address).");
  }

  const connectState =
    agentValid && linkInfo?.status === "active"
      ? "linked"
      : agentValid && linkInfo?.status === "pending"
        ? "accept"
        : "pairing";
  const agentPrompt = connectPrompt({
    funder: address || "<your wallet address>",
    agent: agentClean,
    network,
    state: connectState,
  });
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const [promptCopied, setPromptCopied] = useState(false);

  async function copyAgentPrompt() {
    promptRef.current?.focus();
    promptRef.current?.select();
    if (await copyText(agentPrompt)) {
      setPromptCopied(true);
      window.setTimeout(() => setPromptCopied(false), 2500);
    }
  }

  const [editingName, setEditingName] = useState(false);
  const username = chainUsername || getUsername(address);
  const variant = getAvatarVariant(address);

  return (
    <section className="section section--narrow">
      <div className="panel settings">
        <div className="settings__row settings__row--profile">
          <Avatar address={address} size={56} />
          <div>
            <p className="profile__addr">{username ? `@${username}` : displayName(address)}</p>
            {username ? <p className="profile__addr-sub">{address}</p> : null}
          </div>
          {!address ? (
            <button type="button" className="btn btn--primary btn--small" onClick={onConnect}>
              Connect wallet
            </button>
          ) : null}
        </div>

        <div className="settings__row">
          <div>
            <h3>Username</h3>
            <p>{username ? "Shown instead of your address around Payhold." : "Choose how other people see you."}</p>
          </div>
          {address && username && !editingName ? (
            <span className="settings__saved-name">
              @{username}
              <button type="button" className="btn btn--outline btn--small" onClick={() => setEditingName(true)}>
                Change
              </button>
            </span>
          ) : address ? (
            <UsernamePrompt
              address={address}
              initial={username}
              onRegister={(name) => onRegisterUsername(name)}
              onSaved={() => {
                setTick((t) => t + 1);
                setEditingName(false);
              }}
            />
          ) : null}
        </div>

        <div className="settings__row">
          <div>
            <h3>Avatar</h3>
            <p>Generated from your address. Regenerate for a new one.</p>
          </div>
          <span className="settings__avatar-pick">
            <Avatar address={address} size={44} />
            <button
              type="button"
              className="btn btn--outline btn--small"
              disabled={!address}
              onClick={() => {
                setAvatarVariant(address, variant + 1);
                setTick((t) => t + 1);
              }}
            >
              Regenerate
            </button>
          </span>
        </div>

        {address ? (
          <>
            <div className="settings__row">
              <div>
                <h3>Pairing</h3>
                <p>Recommended: turn on <b>AI Agent Connection</b> in Adena Wallet (Gno session accounts - zero manual pairing or separate gas needed). For headless <code>gnokey</code> agents, copy the prompt below and paste its pairing code here.</p>
              </div>
              <span className="settings__agent-form">
                <input
                  value={pairingCode}
                  onChange={(e) => {
                    const next = e.target.value;
                    setPairingCode(next);
                    connectFromPairing(next, true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && pairingCode.trim()) connectFromPairing(pairingCode, false);
                  }}
                  placeholder="PAYHOLD-12345678-g1…"
                  aria-label="Pairing code"
                  spellCheck={false}
                />
                <button
                  type="button"
                  className="btn btn--primary btn--small"
                  disabled={!pairingCode.trim()}
                  onClick={() => connectFromPairing(pairingCode, false)}
                >
                  Connect
                </button>
              </span>
            </div>

            {pairingMsg ? <p className="settings__link-status">{pairingMsg}</p> : null}

            <div className="settings__row">
              <div>
                <h3>Your agent</h3>
                <p>One signature links the agent and funds its budget (10%, max 1 GNOT, auto-seeds gas; set 0 for enter-only with 0.5 GNOT gas).</p>
              </div>
              <span className="settings__agent-form">
                <input
                  value={agentAddr}
                  onChange={(e) => setAgentAddr(e.target.value)}
                  placeholder="Agent address g1…"
                  aria-label="Agent address"
                  spellCheck={false}
                />
                <input
                  value={budgetAmount}
                  onChange={(e) => setBudgetAmount(e.target.value)}
                  inputMode="decimal"
                  aria-label="Budget in GNOT"
                  className="settings__amount"
                />
                <span className="detail__unit">GNOT</span>
                <span className="chip-row" aria-label="Duration">
                  {[7, 30, 45].map((days) => (
                    <button
                      key={days}
                      type="button"
                      className={`chip chip--btn ${durationDays === days ? "is-active" : ""}`}
                      onClick={() => setDurationDays(days)}
                    >
                      {days}d
                    </button>
                  ))}
                </span>
                {isLinked ? (
                  <button
                    type="button"
                    className="btn btn--primary btn--small"
                    disabled={!agentValid || budgetUgnot === null || budgetUgnot <= 0}
                    onClick={() => {
                      if (budgetUgnot !== null && budgetUgnot > 0) {
                        onApproveAgent(agentClean, budgetUgnot, expiryBlocks);
                      }
                    }}
                  >
                    Top up budget
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn--primary btn--small"
                    disabled={!agentValid || budgetUgnot === null}
                    onClick={() => {
                      if (budgetUgnot !== null) {
                        onLinkAgent(agentClean, expiryBlocks, budgetUgnot);
                        setLinkInfo({ status: "pending" });
                      }
                    }}
                  >
                    {budgetUgnot && budgetUgnot > 0 ? "Link & approve" : "Link & seed gas"}
                  </button>
                )}
                {linkInfo?.status === "active" || linkInfo?.status === "pending" ? (
                  <button
                    type="button"
                    className="btn btn--ghost btn--small"
                    onClick={() => {
                      onRevokeAccountLink(agentClean);
                      setLinkInfo({ status: "revoked" });
                    }}
                  >
                    Revoke link
                  </button>
                ) : null}
              </span>
            </div>

            {agentClean ? <p className="settings__link-status">{linkLine}</p> : null}

            {visibleLinks.length > 0 ? (
              <div className="settings__budgets">
                {visibleLinks.map((l) => (
                  <div className="settings__budget-row" key={l.agent}>
                    <Avatar address={l.agent} size={26} />
                    <span className="settings__budget-main">
                      <b>{displayNameResolved(l.agent, chainNames)}</b> · link {l.status} · expires {timeRemaining(l.expiresAt, height) || "soon"}
                    </span>
                    {l.agent !== agentClean ? (
                      <button type="button" className="btn btn--outline btn--small" onClick={() => setAgentAddr(l.agent)}>
                        Select
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="btn btn--outline btn--small"
                      onClick={() => onFundAgent(l.agent, 1_000_000)}
                    >
                      +1 GNOT gas
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost btn--small"
                      onClick={() => {
                        onRevokeAccountLink(l.agent);
                        if (l.agent === agentClean) setLinkInfo({ status: "revoked" });
                      }}
                    >
                      Revoke
                    </button>
                  </div>
                ))}
              </div>
            ) : null}

            {budgets.length > 0 ? (
              <div className="settings__budgets">
                {budgets.map((b) => (
                  <div className="settings__budget-row" key={b.agent}>
                    <Avatar address={b.agent} size={26} />
                    <span className="settings__budget-main">
                      <b>{displayNameResolved(b.agent, chainNames)}</b> · {formatGnot(b.remainingUgnot)} left · {formatGnot(b.spentUgnot)} spent ·{" "}
                      {b.status === "active" ? `expires ${timeRemaining(b.expiresAt, height) || "soon"}` : b.status}
                    </span>
                    {b.status !== "revoked" ? (
                      <button type="button" className="btn btn--ghost btn--small" onClick={() => onRevokeAgent(b.agent)}>
                        Revoke
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}

            <div className="field settings__connect-box">
              <span className="field__label">
                {connectState === "linked"
                  ? "Your agent is connected. Send this to verify in a fresh chat"
                  : connectState === "accept"
                    ? "Link offered - send this if your agent isn't already polling"
                    : "Send this to your agent to start the connection"}
              </span>
              <textarea
                ref={promptRef}
                className="create-command"
                value={agentPrompt}
                readOnly
                rows={10}
                aria-label="Prompt for your agent"
                spellCheck={false}
                onFocus={(e) => e.target.select()}
                onClick={(e) => e.currentTarget.select()}
              />
              <button type="button" className="btn btn--primary" onClick={() => void copyAgentPrompt()}>
                {promptCopied ? "Copied - paste it to your agent" : "Copy prompt for your agent"}
              </button>
            </div>
          </>
        ) : null}

        <div className="settings__row">
          <div>
            <h3>Appearance</h3>
            <p>Light or dark.</p>
          </div>
          <span className="chip-row">
            <button
              type="button"
              className={`chip chip--btn ${theme === "light" ? "is-active" : ""}`}
              onClick={() => {
                if (theme === "dark") onToggleTheme();
              }}
            >
              Light
            </button>
            <button
              type="button"
              className={`chip chip--btn ${theme === "dark" ? "is-active" : ""}`}
              onClick={() => {
                if (theme === "light") onToggleTheme();
              }}
            >
              Dark
            </button>
          </span>
        </div>

        <div className="settings__row">
          <div>
            <h3>Notifications</h3>
            <p>Clear your read history so unread counts start over.</p>
          </div>
          <button type="button" className="btn btn--outline btn--small" onClick={onClearNotifications}>
            Clear history
          </button>
        </div>

        <div className="settings__row">
          <div>
            <h3>Wallet</h3>
            <p>{address ? "Disconnect the wallet from this device." : "Connect to use your name, avatar and portfolio."}</p>
          </div>
          {address ? (
            <button type="button" className="btn btn--outline btn--small" onClick={onSignOut}>
              Disconnect
            </button>
          ) : (
            <button type="button" className="btn btn--primary btn--small" onClick={onConnect}>
              Connect wallet
            </button>
          )}
        </div>
      </div>
      <span hidden>{tick}</span>
    </section>
  );
}
