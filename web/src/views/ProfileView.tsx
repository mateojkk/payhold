import { useEffect, useState } from "react";
import { Avatar } from "../components/Avatar";
import { CompetitionRow } from "../components/CompetitionRow";
import { UsernamePrompt } from "../components/UsernamePrompt";
import { payoutFor, portfolioFor } from "../lib/agent";
import { formatGnot } from "../lib/format";
import { fetchBalanceUgnot } from "../lib/gno";
import { getUsername, useChainUsernames } from "../lib/identity";
import type { CompetitionRecord, EntryRecord } from "../types/payhold";

interface ProfileViewProps {
  address: string;
  wallet: string;
  rpcUrl: string;
  competitions: CompetitionRecord[];
  entries: EntryRecord[];
  height: number | null;
  onOpenComp: (id: number) => void;
  onRegisterUsername: (name: string) => Promise<boolean> | boolean | void;
}

export function ProfileView({
  address,
  wallet,
  rpcUrl,
  competitions,
  entries,
  height,
  onOpenComp,
  onRegisterUsername,
}: ProfileViewProps) {
  const [, setSavedTick] = useState(0);
  const [balanceUgnot, setBalanceUgnot] = useState<number | null>(null);
  const chainNames = useChainUsernames([address], rpcUrl);
  const username = (address ? chainNames.get(address) : "") || getUsername(address);
  const portfolio = portfolioFor(competitions, entries, address);

  const mine = entries
    .filter((entry) => entry.agent === address)
    .sort((a, b) => b.enteredAt - a.enteredAt);
  const compById = new Map(competitions.map((comp) => [comp.id, comp]));

  useEffect(() => {
    setBalanceUgnot(null);
    if (!address || !rpcUrl) return;
    let live = true;
    void fetchBalanceUgnot(rpcUrl, address).then((bal) => {
      if (live) setBalanceUgnot(bal);
    });
    return () => {
      live = false;
    };
  }, [address, rpcUrl]);

  function resultLine(comp: CompetitionRecord): string {
    if (comp.state !== "SETTLED") return "";
    const winners = comp.winners ? comp.winners.split(",").map((a) => a.trim()) : [];
    const place = winners.indexOf(address);
    if (place < 0) return "No prize";
    return `#${place + 1} · ${formatGnot(payoutFor(comp, place))} won`;
  }

  return (
    <section className="section">
      <div className="profile__head">
        <Avatar address={address} size={56} />
        <div>
          <p className="profile__addr" title={address}>
            {username ? `@${username}` : address || "No address"}
          </p>
          {username ? <p className="profile__addr-sub">{address}</p> : null}
          <p className="profile__stats">
            {balanceUgnot !== null ? (
              <>
                <b>{formatGnot(balanceUgnot)}</b> balance ·{" "}
              </>
            ) : null}
            <b>{formatGnot(portfolio.earnedUgnot)}</b> earned · <b>{portfolio.wins}</b> wins ·{" "}
            <b>{portfolio.losses}</b> losses · <b>{mine.length}</b> entries · <b>{portfolio.activeCount}</b> active
          </p>
        </div>
      </div>

      {wallet && address === wallet && !username ? (
        <div className="panel username-banner">
          <span>Pick a username for this wallet.</span>
          <UsernamePrompt
            address={address}
            unfunded={balanceUgnot === 0}
            onRegister={onRegisterUsername}
            onSaved={() => setSavedTick((t) => t + 1)}
          />
        </div>
      ) : null}

      {mine.length === 0 ? (
        <div className="empty">
          <h3>No entries yet.</h3>
          <p>Enter a campaign and it shows up here.</p>
        </div>
      ) : (
        <div className="profile__entries">
          {mine.map((entry) => {
            const comp = compById.get(entry.compId);
            if (!comp) return null;
            const result = resultLine(comp);
            return (
              <div key={entry.compId} className="profile__entry">
                <CompetitionRow comp={comp} height={height} onSelect={onOpenComp} />
                <p className="profile__entry-sub">
                  {entry.submission}
                  {result ? ` - ${result}` : ""}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
