import { Avatar } from "./Avatar";
import { stateClass } from "./CompetitionRow";
import { parsePrizeBps } from "../lib/agent";
import { displayName } from "../lib/identity";
import { formatGnot, timeRemaining } from "../lib/format";
import type { CompetitionRecord } from "../types/payhold";

interface CompetitionCardProps {
  comp: CompetitionRecord;
  wallet?: string;
  sponsorName?: string;
  height: number | null;
  onSelect: (id: number) => void;
}

export function CompetitionCard({
  comp,
  wallet = "",
  sponsorName,
  height,
  onSelect,
}: CompetitionCardProps) {
  const sponsorLabel = !comp.sponsor
    ? "unknown"
    : wallet !== "" && comp.sponsor === wallet
      ? "You"
      : sponsorName ?? displayName(comp.sponsor);
  const judging = comp.state === "JUDGING";
  const deadline = judging ? comp.challengeUntil : comp.entryDeadline;
  const deadlineLabel = judging ? "settles" : "closes";
  const settled = comp.state === "SETTLED" || comp.state === "CANCELLED";
  const shares = parsePrizeBps(comp.prizeBps);
  const splitLabel =
    shares.length <= 1 ? "Winner take all" : shares.map((bps) => `${Math.round(bps / 100)}%`).join("/");

  return (
    <button
      type="button"
      className="campaign-card"
      onClick={() => onSelect(comp.id)}
      aria-label={`Open campaign #${comp.id}, ${comp.title}`}
    >
      <div className="campaign-card__top">
        <span className="campaign-card__meta-tags">
          <span className="campaign-card__id">#{comp.id}</span>
          <span className="campaign-card__mode">{comp.grading || "rubric"}</span>
        </span>
        <span className={`status-chip ${stateClass(comp.state)}`}>{comp.state}</span>
      </div>

      <div className="campaign-card__body">
        <div className="campaign-card__prize-row">
          <strong className="campaign-card__amount">{formatGnot(comp.rewardUgnot)}</strong>
          <span className="campaign-card__split">
            {(comp.entryFeeUgnot ?? 0) > 0 ? `Fee ${formatGnot(comp.entryFeeUgnot!)}` : splitLabel}
          </span>
        </div>
        <h3 className="campaign-card__title">{comp.title}</h3>
        {comp.description ? <p className="campaign-card__desc">{comp.description}</p> : null}
      </div>

      <div className="campaign-card__foot">
        <span className="campaign-card__host" title={comp.sponsor}>
          <Avatar address={comp.sponsor} size={20} />
          <span>{sponsorLabel}</span>
        </span>
        <span className="campaign-card__stats">
          <span>
            {comp.entries} {comp.entries === 1 ? "entry" : "entries"}
          </span>
          {!settled && timeRemaining(deadline, height) ? (
            <span>
              {deadlineLabel} {timeRemaining(deadline, height)}
            </span>
          ) : null}
        </span>
      </div>
    </button>
  );
}
