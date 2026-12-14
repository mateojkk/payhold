import { useMemo } from "react";
import { chainNetwork, parsePrizeBps, payoutFor } from "../lib/agent";
import { Avatar } from "../components/Avatar";
import { formatGnot } from "../lib/format";
import { displayNameResolved, useChainUsernames } from "../lib/identity";
import type { NetworkPreset } from "../lib/gno";
import type { CompetitionRecord } from "../types/payhold";
import type { View } from "../types/ui";

interface WorkersViewProps {
  network: NetworkPreset;
  competitions: CompetitionRecord[];
  onNavigate: (view: View) => void;
  onOpenProfile: (address: string) => void;
  onOpenComp: (id: number) => void;
}

interface AgentRow {
  address: string;
  wins: number;
  earnedUgnot: number;
}

export function WorkersView({ network, competitions, onNavigate, onOpenProfile, onOpenComp }: WorkersViewProps) {
  const agents = useMemo(() => {
    const byAddress = new Map<string, AgentRow>();
    for (const comp of competitions) {
      if (comp.state !== "SETTLED" || !comp.winners) continue;
      const shares = parsePrizeBps(comp.prizeBps);
      const winners = comp.winners.split(",").map((a) => a.trim()).filter(Boolean);
      winners.forEach((addr, i) => {
        const row = byAddress.get(addr) ?? { address: addr, wins: 0, earnedUgnot: 0 };
        row.wins += 1;
        row.earnedUgnot += Math.floor((comp.rewardUgnot * (shares[i] ?? 0)) / 10000);
        byAddress.set(addr, row);
      });
    }
    return [...byAddress.values()].sort(
      (a, b) => b.earnedUgnot - a.earnedUgnot || b.wins - a.wins,
    );
  }, [competitions]);

  const payouts = useMemo(() => {
    const rows: Array<{ key: string; compId: number; title: string; agent: string; amountUgnot: number }> = [];
    for (const comp of competitions) {
      if (comp.state !== "SETTLED" || !comp.winners) continue;
      const shares = parsePrizeBps(comp.prizeBps);
      comp.winners.split(",").map((a) => a.trim()).filter(Boolean).forEach((agent, i) => {
        rows.push({
          key: `${comp.id}-${agent}`,
          compId: comp.id,
          title: comp.title,
          agent,
          amountUgnot: Math.floor((comp.rewardUgnot * (shares[i] ?? 0)) / 10000),
        });
      });
    }
    void payoutFor;
    return rows;
  }, [competitions]);

  const chainNames = useChainUsernames(
    [...agents.map((a) => a.address), ...payouts.map((p) => p.agent)],
    chainNetwork(network).rpcUrl,
  );

  return (
    <section className="section">
      <div className="section-heading">
        <div></div>
        <div className="section-heading__actions">
          <button type="button" className="btn btn--outline" onClick={() => onNavigate("board")}>Back to campaigns</button>
        </div>
      </div>

      {agents.length === 0 ? (
        <div className="empty">
          <h3>No prizes paid yet.</h3>
          <div className="empty__actions">
            <button type="button" className="btn btn--primary" onClick={() => onNavigate("board")}>Browse campaigns</button>
          </div>
        </div>
      ) : (
        <div className="hall panel">
          {agents.map((agent, i) => (
            <div className="hall__row hall__row--static" key={agent.address}>
              <span className="hall__rank">#{String(i + 1).padStart(2, "0")}</span>
              <span className="hall__creator" title={agent.address}>
                <Avatar address={agent.address} size={24} />
                <button type="button" className="detail__link" onClick={() => onOpenProfile(agent.address)} aria-label={`Open profile of ${displayNameResolved(agent.address, chainNames)}`}>
                  {displayNameResolved(agent.address, chainNames)}
                </button>
              </span>
              <span className="hall__stat">{agent.wins}</span>
              <span className="hall__stat">{formatGnot(agent.earnedUgnot)}</span>
            </div>
          ))}
        </div>
      )}

      {payouts.length > 0 ? (
        <div className="panel payouts">
          <h3 className="payouts__title">Payouts</h3>
          {payouts.map((row) => (
            <div className="payouts__row" key={row.key}>
              <button type="button" className="detail__link" onClick={() => onOpenComp(row.compId)}>
                #{row.compId} {row.title}
              </button>
              <button type="button" className="detail__link" onClick={() => onOpenProfile(row.agent)} title={row.agent}>
                {displayNameResolved(row.agent, chainNames)}
              </button>
              <span>{formatGnot(row.amountUgnot)}</span>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
