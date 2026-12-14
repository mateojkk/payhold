import { displayName } from "../lib/identity";
import { formatGnot, timeRemaining } from "../lib/format";
import type { CompetitionRecord } from "../types/payhold";

interface CompetitionRowProps {
  comp: CompetitionRecord;
  wallet?: string;
  sponsorName?: string;
  selected?: boolean;
  height: number | null;
  onSelect: (id: number) => void;
}

export function stateClass(state: string): string {
  switch (state) {
    case "OPEN":
      return "is-open";
    case "JUDGING":
      return "is-submitted";
    case "SETTLED":
      return "is-released";
    default:
      return "is-closed";
  }
}

export function CompetitionRow({ comp, wallet = "", sponsorName, selected = false, height, onSelect }: CompetitionRowProps) {
  // The sponsor is the poster - even when their agent operated the
  // account, the bounty is theirs. Say "You" for your own.
  const sponsorLabel = !comp.sponsor ? "unknown" : wallet !== "" && comp.sponsor === wallet ? "You" : sponsorName ?? displayName(comp.sponsor);
  const judging = comp.state === "JUDGING";
  const deadline = judging ? comp.challengeUntil : comp.entryDeadline;
  const deadlineLabel = judging ? "settles in" : "entries close";
  const settled = comp.state === "SETTLED" || comp.state === "CANCELLED";

  return (
    <button
      type="button"
      className={`job-row ${selected ? "is-selected" : ""}`}
      onClick={() => onSelect(comp.id)}
      aria-pressed={selected}
      aria-label={`Open competition #${comp.id}, ${comp.title}`}
    >
      <span className="job-row__amount">{formatGnot(comp.rewardUgnot)}</span>
      <span className="job-row__body">
        <span className="job-row__title">
          <strong>{comp.title}</strong>
          <small>#{comp.id}</small>
        </span>
        <span className="job-row__meta">
          {sponsorLabel} · {comp.entries}{" "}
          {comp.entries === 1 ? "entry" : "entries"}
        </span>
      </span>
      <span className="job-row__deadline">
        {settled ? "-" : `${deadlineLabel}: ${timeRemaining(deadline, height) || "-"}`}
      </span>
      <span className={`status-chip ${stateClass(comp.state)}`}>{comp.state}</span>
    </button>
  );
}
