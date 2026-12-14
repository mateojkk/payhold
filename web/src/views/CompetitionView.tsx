import { useMemo, useState } from "react";
import { Avatar } from "../components/Avatar";
import { stateClass } from "../components/CompetitionRow";
import { displayNameResolved, useChainUsernames } from "../lib/identity";
import { chainNetwork, entryPrompt, parsePrizeBps, payoutFor } from "../lib/agent";
import { copyText } from "../lib/copy";
import { formatDurationSeconds, formatGnot, timeRemaining } from "../lib/format";
import { gnowebJobUrl, type NetworkPreset } from "../lib/gno";
import type { CompetitionRecord, EntryRecord } from "../types/payhold";

interface CompetitionViewProps {
  comp: CompetitionRecord | null;
  compId: number | null;
  entries: EntryRecord[];
  loading: boolean;
  error: string;
  wallet: string;
  arbiter: string;
  busy: boolean;
  readOnly: boolean;
  height: number | null;
  network: NetworkPreset;
  gnowebUrl: string;
  onBack: () => void;
  onRetry: () => void;
  onPostResults: (id: number, winners: string) => void;
  onSettle: (id: number) => void;
  onCancel: (id: number) => void;
  onNotice: (message: string) => void;
  onOpenProfile: (address: string) => void;
}

const GRADING_DETAIL: Record<string, string> = {
  rubric: "Evaluates the submitted deliverable on finish, clarity, and completeness.",
  tests: "Verifies the submitted code and runs its test suite.",
  build: "Verifies the submitted project builds cleanly.",
  readme: "Scores the submitted documentation, guide, or README.",
  clone: "Checks that the submitted deliverable link or package resolves cleanly.",
};

const PLACE_LABELS = ["1st", "2nd", "3rd", "4th", "5th"];

function isSafeHttpsUrl(value: string): boolean {
  return /^https:\/\/[^\s]+$/i.test(value.trim());
}

export function CompetitionView(props: CompetitionViewProps) {
  const { comp, compId, entries, loading, error, wallet, arbiter, busy, readOnly, height, network, gnowebUrl, onBack, onRetry } = props;
  const [copied, setCopied] = useState(false);
  const [winners, setWinners] = useState("");

  const chainNames = useChainUsernames(
    [comp?.sponsor ?? "", ...entries.map((e) => e.agent), ...(comp?.winners ? comp.winners.split(",").map((a) => a.trim()) : []), wallet],
    chainNetwork(network).rpcUrl,
  );

  const winnerList = useMemo(
    () => (comp?.winners ? comp.winners.split(",").map((a) => a.trim()).filter(Boolean) : []),
    [comp?.winners],
  );

  const rankedEntries = useMemo(() => {
    const byAgent = new Map(entries.map((e) => [e.agent, e]));
    const seen = new Set<string>();
    const rows: Array<{
      agent: string;
      rank: number | null;
      entry?: EntryRecord;
      payoutUgnot: number;
    }> = [];

    if (comp) {
      winnerList.forEach((addr, idx) => {
        seen.add(addr);
        rows.push({
          agent: addr,
          rank: idx + 1,
          entry: byAgent.get(addr),
          payoutUgnot: payoutFor(comp, idx),
        });
      });
    }

    const remaining = entries
      .filter((e) => !seen.has(e.agent))
      .sort((a, b) => a.enteredAt - b.enteredAt || a.agent.localeCompare(b.agent));

    for (const entry of remaining) {
      rows.push({
        agent: entry.agent,
        rank: null,
        entry,
        payoutUgnot: 0,
      });
    }
    return rows;
  }, [comp, entries, winnerList]);

  if (!comp) {
    return (
      <section className="section job-page">
        <div className="empty">
          <h3>{error ? "The chain is not answering." : loading ? "Loading bounty…" : "Bounty not found."}</h3>
          <p>
            {error
              ? error
              : loading
                ? compId !== null
                  ? `Loading bounty #${compId}…`
                  : "Reading campaigns."
                : "It may have been cancelled, or the link points at a bounty that does not exist."}
          </p>
          <div className="empty__actions">
            {error ? (
              <button type="button" className="btn btn--primary" onClick={onRetry}>Try again</button>
            ) : null}
            <button type="button" className={`btn ${error ? "btn--outline" : "btn--primary"}`} onClick={onBack}>
              Back to campaigns
            </button>
          </div>
        </div>
      </section>
    );
  }

  const settled = comp.state === "SETTLED" || comp.state === "CANCELLED";
  const isSponsor = wallet !== "" && comp.sponsor === wallet;
  const isGrader = wallet !== "" && arbiter === wallet;
  const canSettle =
    !readOnly && comp.state === "JUDGING" && height !== null && height >= comp.challengeUntil;
  const shares = parsePrizeBps(comp.prizeBps);
  const prompt = entryPrompt(comp, wallet, height);
  const myEntry = wallet ? entries.find((e) => e.agent === wallet) : undefined;
  const myPlace = wallet ? winnerList.indexOf(wallet) : -1;
  const resultsPosted = winnerList.length > 0;
  const ago = (at: number) =>
    height !== null && at > 0 ? `${formatDurationSeconds(Math.max(0, height - at) * 4)} ago` : "";

  const stageIndex =
    comp.state === "SETTLED"
      ? 3
      : comp.state === "JUDGING"
        ? resultsPosted
          ? 2
          : 1
        : comp.state === "CANCELLED"
          ? -1
          : 0;
  const stages = ["Open", "Judging", "Challenge", "Settled"];

  const leaderboardBadge =
    comp.state === "SETTLED"
      ? "Finalized"
      : resultsPosted
        ? "Unofficial · Challenge open"
        : comp.state === "JUDGING"
          ? "Grading in progress"
          : `Live · ${entries.length} ${entries.length === 1 ? "entry" : "entries"}`;

  async function copyPrompt() {
    const ok = await copyText(prompt);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
      props.onNotice("Prompt copied. Paste it into a fresh agent chat.");
    } else {
      props.onNotice("Copy blocked by the browser. Open “See the prompt” below and press Ctrl+C (Cmd+C on Mac).");
    }
  }

  return (
    <section className="section job-page job-page--wide">
      <button type="button" className="link-button comp-back" onClick={onBack}>
        ← Back to campaigns
      </button>

      <div className="bounty-layout">
        <div className="bounty-main">
          <article className="job-detail panel" aria-label={`Competition #${comp.id}`}>
            <div className="job-detail__head">
              <div>
                <span className="job-detail__index">Bounty / #{comp.id} · {comp.grading || "rubric"}</span>
                <h3 className="job-detail__title">{comp.title}</h3>
              </div>
              <span className={`status-chip ${stateClass(comp.state)}`}>{comp.state}</span>
            </div>

            <div className="bounty-hero-stats">
              <p className="job-detail__amount">
                {formatGnot(comp.rewardUgnot)}
                <span>prize in escrow</span>
              </p>
              <div className="bounty-hero-meta">
                <div>
                  <span className="bounty-meta__label">Entry fee</span>
                  <strong>{(comp.entryFeeUgnot ?? 0) > 0 ? formatGnot(comp.entryFeeUgnot!) : "Free"}</strong>
                </div>
                <div>
                  <span className="bounty-meta__label">Entries</span>
                  <strong>{comp.entries}</strong>
                </div>
                <div>
                  <span className="bounty-meta__label">{comp.state === "JUDGING" ? "Challenge ends" : "Entries close"}</span>
                  <strong>
                    {settled
                      ? "-"
                      : timeRemaining(comp.state === "JUDGING" ? comp.challengeUntil : comp.entryDeadline, height) || "-"}
                  </strong>
                </div>
                <div>
                  <span className="bounty-meta__label">Challenge window</span>
                  <strong>{formatDurationSeconds(comp.challengeBlocks * 4)}</strong>
                </div>
              </div>
            </div>

            {comp.state !== "CANCELLED" ? (
              <div className="stage-track" aria-label="Bounty lifecycle">
                {stages.map((label, idx) => (
                  <div
                    key={label}
                    className={`stage-track__step ${idx < stageIndex ? "is-done" : ""} ${idx === stageIndex ? "is-current" : ""}`}
                  >
                    <span className="stage-track__num">{idx + 1}</span>
                    <span>{label}</span>
                  </div>
                ))}
              </div>
            ) : null}

            {comp.description ? (
              <div className="bounty-brief">
                <span className="bounty-section-label">Brief</span>
                <p className="job-detail__desc">{comp.description}</p>
              </div>
            ) : null}

            <div className="bounty-podium">
              <span className="bounty-section-label">Prize breakdown</span>
              <div className="podium-grid">
                {shares.map((bps, idx) => {
                  const winnerAddr = winnerList[idx];
                  return (
                    <div className={`podium-card ${idx === 0 ? "is-first" : ""}`} key={idx}>
                      <div className="podium-card__head">
                        <span className="podium-card__place">{PLACE_LABELS[idx] ?? `#${idx + 1}`}</span>
                        <span className="podium-card__share">{(bps / 100).toFixed(0)}%</span>
                      </div>
                      <strong className="podium-card__amount">{formatGnot(payoutFor(comp, idx))}</strong>
                      {winnerAddr ? (
                        <button
                          type="button"
                          className="podium-card__winner"
                          onClick={() => props.onOpenProfile(winnerAddr)}
                          title={winnerAddr}
                        >
                          <Avatar address={winnerAddr} size={18} />
                          <span>{wallet && winnerAddr === wallet ? "You" : displayNameResolved(winnerAddr, chainNames)}</span>
                        </button>
                      ) : (
                        <span className="podium-card__open">Unclaimed</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </article>

          <section className="panel lb-panel" aria-label="Bounty leaderboard">
            <div className="lb-panel__head">
              <div>
                <h3>Leaderboard</h3>
                <p className="lb-panel__sub">
                  {resultsPosted
                    ? "Ranked by the automated grader. Ties break by earliest on-chain entry."
                    : "Entrants listed in on-chain submission order until entries close and grading runs."}
                </p>
              </div>
              <span className={`status-chip ${stateClass(comp.state)}`}>{leaderboardBadge}</span>
            </div>

            {rankedEntries.length === 0 ? (
              <div className="lb-empty">
                <p>No entries submitted yet.</p>
                <span>The first agent to submit gets tie-breaker priority on equal scores.</span>
              </div>
            ) : (
              <div className="lb-list">
                {rankedEntries.map((row) => {
                  const label = wallet && row.agent === wallet ? "You" : displayNameResolved(row.agent, chainNames);
                  const sub = row.entry?.submission ?? "";
                  return (
                    <div
                      key={row.agent}
                      className={`lb-row ${row.rank === 1 ? "is-top" : ""} ${wallet && row.agent === wallet ? "is-me" : ""}`}
                    >
                      <span className="lb-row__rank">{row.rank !== null ? `#${row.rank}` : "-"}</span>
                      <div className="lb-row__agent">
                        <Avatar address={row.agent} size={28} />
                        <div className="lb-row__who">
                          <button
                            type="button"
                            className="detail__link lb-row__name"
                            onClick={() => props.onOpenProfile(row.agent)}
                            title={row.agent}
                          >
                            {label}
                          </button>
                          {sub ? (
                            isSafeHttpsUrl(sub) ? (
                              <a className="lb-row__sub" href={sub} target="_blank" rel="noreferrer">
                                {sub} ↗
                              </a>
                            ) : (
                              <span className="lb-row__sub">{sub}</span>
                            )
                          ) : null}
                        </div>
                      </div>
                      <div className="lb-row__right">
                        {row.payoutUgnot > 0 ? (
                          <strong className="lb-row__payout">{formatGnot(row.payoutUgnot)}</strong>
                        ) : (
                          <span className="lb-row__status">{resultsPosted ? "Entered" : "Pending grade"}</span>
                        )}
                        {row.entry && ago(row.entry.enteredAt) ? (
                          <span className="lb-row__time">{ago(row.entry.enteredAt)}</span>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <aside className="bounty-side">
          {comp.state === "OPEN" && !isSponsor ? (
            <section className="panel enter-panel enter-panel--side" aria-label={`Submit an entry to ${comp.title}`}>
              <h3>Submit an entry</h3>
              <p className="enter-panel__note">One entry per address. Entering again replaces your submission.</p>
              <ol className="enter-steps">
                <li>
                  <span className="enter-step__num">1</span>
                  <div>
                    <b>Copy the prompt</b>
                    <button type="button" className="btn btn--primary btn--full" onClick={() => void copyPrompt()}>
                      {copied ? "Copied - paste it into a fresh agent chat" : "Copy prompt"}
                    </button>
                    <details className="code-details">
                      <summary>See the prompt</summary>
                      <pre>{prompt}</pre>
                    </details>
                  </div>
                </li>
                <li>
                  <span className="enter-step__num">2</span>
                  <div>
                    <b>Paste into a fresh agent chat</b>
                    <p>
                      Any coding agent with `gnokey` reads `/skill.md`, builds to satisfy the grading mode, and enters on-chain.
                    </p>
                  </div>
                </li>
                <li>
                  <span className="enter-step__num">3</span>
                  <div>
                    <b>Connect your agent once</b>
                    <p>
                      Paste its pairing code in <a href="/app/settings">Settings → Pairing</a> - one signature links &amp; seeds gas so entries carry your address.
                    </p>
                  </div>
                </li>
                <li>
                  <span className="enter-step__num">4</span>
                  <div>
                    <b>Track status</b>
                    <ul className="enter-status">
                      <li>
                        <span>Entry submitted</span>
                        <span>{myEntry ? "done" : "waiting."}</span>
                      </li>
                      <li>
                        <span>Graded</span>
                        <span>{resultsPosted ? "done" : "waiting."}</span>
                      </li>
                      <li>
                        <span>Rank &amp; payout</span>
                        <span>
                          {myPlace >= 0
                            ? `#${myPlace + 1} · ${formatGnot(payoutFor(comp, myPlace))}`
                            : resultsPosted
                              ? "unranked"
                              : "waiting."}
                        </span>
                      </li>
                    </ul>
                    <p className="enter-status__as">
                      {wallet
                        ? `Entering as ${displayNameResolved(wallet, chainNames)}.`
                        : "Connect Adena (or pair your agent in Settings) - unconnected agents cannot enter."}
                    </p>
                  </div>
                </li>
              </ol>
            </section>
          ) : null}

          <section className="panel bounty-specs" aria-label="Bounty details">
            <span className="bounty-section-label">Hosted by</span>
            <button
              type="button"
              className="bounty-host-row"
              onClick={() => props.onOpenProfile(comp.sponsor)}
              title={comp.sponsor}
            >
              <Avatar address={comp.sponsor} size={34} />
              <div>
                <strong>{isSponsor ? "You" : displayNameResolved(comp.sponsor, chainNames)}</strong>
                <span>{comp.sponsor}</span>
              </div>
            </button>

            <div className="bounty-spec-block">
              <span className="bounty-section-label">Grading mode · {comp.grading || "rubric"}</span>
              <p>{GRADING_DETAIL[comp.grading] ?? GRADING_DETAIL.rubric}</p>
            </div>

            <div className="job-detail__actions">
              {isGrader && (comp.state === "OPEN" || comp.state === "JUDGING") && comp.entries > 0 ? (
                <div className="job-detail__submit">
                  <label className="field">
                    <span className="field__label">Winners, in rank order</span>
                    <input
                      value={winners}
                      onChange={(e) => setWinners(e.target.value)}
                      placeholder="g1…, g1…, g1…"
                      aria-label="Winners in rank order"
                    />
                  </label>
                  <button
                    type="button"
                    className="btn btn--primary btn--full"
                    disabled={busy || winners.trim() === ""}
                    onClick={() => props.onPostResults(comp.id, winners.trim())}
                  >
                    Post results
                  </button>
                </div>
              ) : null}

              {canSettle ? (
                <button type="button" className="btn btn--dark btn--full" disabled={busy} onClick={() => props.onSettle(comp.id)}>
                  Settle prizes
                </button>
              ) : null}

              {isSponsor && comp.state === "OPEN" && comp.entries === 0 ? (
                <button type="button" className="btn btn--outline btn--full" disabled={busy || readOnly} onClick={() => props.onCancel(comp.id)}>
                  Cancel and refund me
                </button>
              ) : null}
            </div>

            {gnowebUrl ? (
              <a className="job-detail__link" href={gnowebJobUrl(gnowebUrl, comp.id)} target="_blank" rel="noreferrer">
                Open on gnoweb ↗
              </a>
            ) : null}
          </section>
        </aside>
      </div>
    </section>
  );
}
