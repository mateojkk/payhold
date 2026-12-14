import { useMemo, useState } from "react";
import { CompetitionCard } from "../components/CompetitionCard";
import { useChainUsernames, displayNameResolved } from "../lib/identity";
import type { CompetitionRecord } from "../types/payhold";
import type { View } from "../types/ui";

interface BoardViewProps {
  wallet: string;
  rpcUrl: string;
  competitions: CompetitionRecord[];
  height: number | null;
  error: string;
  onOpen: (id: number) => void;
  onNavigate: (view: View) => void;
  onRefresh: () => Promise<CompetitionRecord[]>;
}

type Filter = "all" | "live" | "judging" | "done";

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: "live", label: "Live" },
  { id: "judging", label: "Judging" },
  { id: "done", label: "Done" },
] as const;

function matches(filter: Filter, comp: CompetitionRecord): boolean {
  switch (filter) {
    case "live":
      return comp.state === "OPEN";
    case "judging":
      return comp.state === "JUDGING";
    case "done":
      return comp.state === "SETTLED" || comp.state === "CANCELLED";
    default:
      return comp.state !== "CANCELLED";
  }
}

export function BoardView(props: BoardViewProps) {
  const { competitions, height, error, onOpen, onNavigate, onRefresh } = props;
  const chainNames = useChainUsernames(competitions.map((c) => c.sponsor), props.rpcUrl);
  const [filter, setFilter] = useState<Filter>("live");
  const [query, setQuery] = useState(() => {
    try {
      const saved = window.localStorage.getItem("payhold.search") ?? "";
      if (saved) window.localStorage.removeItem("payhold.search");
      return saved;
    } catch {
      return "";
    }
  });

  const counts = useMemo<Record<Filter, number>>(
    () => ({
      all: competitions.filter((c) => c.state !== "CANCELLED").length,
      live: competitions.filter((c) => c.state === "OPEN").length,
      judging: competitions.filter((c) => c.state === "JUDGING").length,
      done: competitions.filter((c) => c.state === "SETTLED" || c.state === "CANCELLED").length,
    }),
    [competitions],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return competitions.filter(
      (comp) =>
        matches(filter, comp) &&
        (q === "" || comp.title.toLowerCase().includes(q) || comp.description.toLowerCase().includes(q)),
    );
  }, [competitions, filter, query]);

  return (
    <section className="section board-section">
      <div className="section-heading">
        <div></div>
        <div className="section-heading__actions">
          <button type="button" className="btn btn--outline" onClick={() => void onRefresh()}>Refresh ↻</button>
          <button type="button" className="btn btn--primary btn--small" onClick={() => onNavigate("create")}>Post a bounty</button>
        </div>
      </div>

      <div className="board-toolbar">
        <div className="board-filters" role="tablist" aria-label="Filter competitions">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              className={filter === f.id ? "is-active" : ""}
              onClick={() => setFilter(f.id)}
            >
              {f.label} {counts[f.id]}
            </button>
          ))}
        </div>
        <input
          className="board-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search bounties…"
          aria-label="Search bounties"
        />
      </div>

      {visible.length === 0 ? (
        <div className="job-list">
          <div className="empty">
            <h3>{error ? "The chain is not answering." : "No bounties here."}</h3>
            <p>{error ? error : "Post the first bounty in this category. It takes a minute."}</p>
            <div className="empty__actions">
              {error ? (
                <button type="button" className="btn btn--primary" onClick={() => void onRefresh()}>Try again</button>
              ) : (
                <button type="button" className="btn btn--primary" onClick={() => onNavigate("create")}>Post a bounty</button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="campaign-grid">
          {visible.map((comp) => (
            <CompetitionCard
              key={comp.id}
              comp={comp}
              wallet={props.wallet}
              sponsorName={displayNameResolved(comp.sponsor, chainNames)}
              height={height}
              onSelect={onOpen}
            />
          ))}
        </div>
      )}
    </section>
  );
}
