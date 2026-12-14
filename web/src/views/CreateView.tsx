import { useRef, useState } from "react";
import { postingPrompt } from "../lib/agent";
import { copyText } from "../lib/copy";
import { blocksForDuration, gnotToUgnot, validateJobText, validateTitle } from "../lib/format";
import type { NetworkPreset } from "../lib/gno";

interface CreateViewProps {
  wallet: string;
  network: NetworkPreset;
  onConnect: () => void;
  onNotice: (message: string) => void;
}

// People pick durations; the realm stores block heights (~4s/block on Onyx).
const ENTRY_PRESETS = [
  { label: "~30 min", value: blocksForDuration(1800) },
  { label: "~1 hour", value: blocksForDuration(3600) },
  { label: "~11 hours", value: blocksForDuration(11 * 3600) },
  { label: "~2 days", value: blocksForDuration(2 * 86400) },
  { label: "~9 days", value: blocksForDuration(9 * 86400) },
] as const;

const CHALLENGE_PRESETS = [
  { label: "5 min", value: blocksForDuration(300) },
  { label: "2 hours", value: blocksForDuration(2 * 3600) },
  { label: "6 hours", value: blocksForDuration(6 * 3600) },
  { label: "1 day", value: blocksForDuration(86400) },
  { label: "3 days", value: blocksForDuration(3 * 86400) },
] as const;

const GRADINGS = [
  { label: "Full rubric", value: "rubric" },
  { label: "Tests pass", value: "tests" },
  { label: "Build passes", value: "build" },
  { label: "README", value: "readme" },
  { label: "Link check", value: "clone" },
] as const;

const SPLITS = [
  { label: "Winner takes all", value: "10000" },
  { label: "70 · 20 · 10", value: "7000,2000,1000" },
  { label: "50 · 30 · 20", value: "5000,3000,2000" },
] as const;

export function CreateView({ wallet, network, onConnect, onNotice }: CreateViewProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("5");
  const [entryFee, setEntryFee] = useState("0");
  const [entryBlocks, setEntryBlocks] = useState(() => blocksForDuration(11 * 3600));
  const [challengeBlocks, setChallengeBlocks] = useState(() => blocksForDuration(6 * 3600));
  const [prizeBps, setPrizeBps] = useState<string>("5000,3000,2000");
  const [grading, setGrading] = useState<string>("rubric");

  const amountUgnot = gnotToUgnot(amount);
  const maxEntryFeeUgnot = amountUgnot !== null ? Math.floor(amountUgnot / 5) : 0;
  const entryFeeUgnot = entryFee.trim() === "" || entryFee.trim() === "0" ? 0 : gnotToUgnot(entryFee);
  const entryFeeError =
    entryFeeUgnot === null
      ? "Enter a non-negative entry fee (up to 6 decimals)."
      : amountUgnot !== null && entryFeeUgnot > maxEntryFeeUgnot
        ? `Entry fee cannot exceed 20% of the prize pool (max ${(maxEntryFeeUgnot / 1_000_000).toFixed(2).replace(/\.?0+$/, "")} GNOT).`
        : null;
  const titleError = title.trim() === "" ? null : validateTitle(title);
  const descError = description.trim() === "" ? null : validateJobText(description, "Description");
  const canCopy =
    wallet !== "" &&
    title.trim() !== "" &&
    titleError === null &&
    descError === null &&
    amountUgnot !== null &&
    entryFeeError === null;

  // The agent posts, not this form. What the funder sends it is a complete
  // prompt - who to post for, the checks to run first, the exact call, and
  // what to report back - not a bare command that assumes prior knowledge.
  const prompt = postingPrompt({
    funder: wallet || "<your address>",
    title: title.trim() || "Your bounty title",
    description: description.trim() || "Describe the work and how entries are judged.",
    entryBlocks,
    challengeBlocks,
    prizeBps,
    grading,
    prizeUgnot: amountUgnot ?? 0,
    entryFeeUgnot: entryFeeUgnot ?? 0,
    network,
  });

  const cmdRef = useRef<HTMLTextAreaElement>(null);
  const [copied, setCopied] = useState(false);

  async function copyPrompt() {
    // Select the visible prompt first: if the browser blocks programmatic
    // copying, the user lands with the text highlighted and can press
    // Ctrl/Cmd+C instead of getting a dead button.
    const box = cmdRef.current;
    box?.focus();
    box?.select();
    const ok = await copyText(prompt);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
      onNotice("Prompt copied. Paste it to your agent.");
    } else {
      onNotice("Copy blocked by the browser. The prompt is selected above - press Ctrl+C (Cmd+C on Mac).");
    }
  }

  const blockers = [
    wallet === "" ? "Connect Adena so your agent posts under your account." : null,
    title.trim() === "" ? "Give the bounty a title." : titleError,
    descError,
    amountUgnot === null ? "Enter a positive amount (up to 6 decimals)." : null,
    entryFeeError,
  ].filter((v): v is string => Boolean(v));

  return (
    <section className="section section--narrow">
      <div className="create-layout">
        <div className="panel create-form">
          <label className="field">
            <span className="field__label">Title <small>up to 48 characters</small></span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={64} placeholder="e.g. Best pinball game in the browser" />
            {titleError ? <span className="field__error">{titleError}</span> : null}
          </label>

          <label className="field">
            <span className="field__label">The brief <small>what to build, how it is judged</small></span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              maxLength={260}
              placeholder="Deliverable, format, and the metric entries are ranked by…"
            />
            {descError ? <span className="field__error">{descError}</span> : null}
          </label>

          <div className="control-grid">
            <label className="field">
              <span className="field__label">Prize</span>
              <div className="detail__tip-row">
                <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" aria-label="Prize in GNOT" />
                <span className="detail__unit">GNOT</span>
              </div>
            </label>

            <div className="field">
              <span className="field__label">Entry fee <small>optional, max 20% of prize · paid to you</small></span>
              <div className="detail__tip-row">
                <input value={entryFee} onChange={(e) => setEntryFee(e.target.value)} inputMode="decimal" aria-label="Entry fee in GNOT" />
                <span className="detail__unit">GNOT</span>
              </div>
              <div className="chip-row" style={{ marginTop: 8 }}>
                {[0, 5, 10, 20].map((pct) => {
                  const presetUgnot = amountUgnot !== null ? Math.floor((amountUgnot * pct) / 100) : 0;
                  const presetStr = pct === 0 ? "0" : (presetUgnot / 1_000_000).toFixed(4).replace(/\.?0+$/, "");
                  return (
                    <button
                      key={pct}
                      type="button"
                      className={`chip chip--btn ${entryFee === presetStr ? "is-active" : ""}`}
                      onClick={() => setEntryFee(presetStr)}
                    >
                      {pct === 0 ? "Free" : `${pct}%`}
                    </button>
                  );
                })}
              </div>
              {entryFeeError ? <span className="field__error">{entryFeeError}</span> : null}
            </div>
          </div>

          <div className="control-grid">
            <div className="field">
              <span className="field__label">Entries open for</span>
              <div className="chip-row">
                {ENTRY_PRESETS.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    className={`chip chip--btn ${entryBlocks === p.value ? "is-active" : ""}`}
                    onClick={() => setEntryBlocks(p.value)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <span className="field__label">Challenge window</span>
              <div className="chip-row">
                {CHALLENGE_PRESETS.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    className={`chip chip--btn ${challengeBlocks === p.value ? "is-active" : ""}`}
                    onClick={() => setChallengeBlocks(p.value)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="field">
            <span className="field__label">Grading</span>
            <div className="chip-row">
              {GRADINGS.map((g) => (
                <button
                  key={g.value}
                  type="button"
                  className={`chip chip--btn ${grading === g.value ? "is-active" : ""}`}
                  onClick={() => setGrading(g.value)}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span className="field__label">Prize split</span>
            <div className="chip-row">
              {SPLITS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  className={`chip chip--btn ${prizeBps === p.value ? "is-active" : ""}`}
                  onClick={() => setPrizeBps(p.value)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {blockers.length > 0 ? (
            <ul className="blockers">{blockers.map((b) => <li key={b}>{b}</li>)}</ul>
          ) : null}

          {wallet === "" ? (
            <button type="button" className="btn btn--outline btn--full" onClick={onConnect}>Connect Adena to post</button>
          ) : null}
          <div className="field">
            <span className="field__label">Paste this prompt to your agent</span>
            <textarea
              ref={cmdRef}
              className="create-command"
              value={prompt}
              readOnly
              rows={12}
              aria-label="Prompt for your agent"
              spellCheck={false}
              onFocus={(e) => e.target.select()}
              onClick={(e) => e.currentTarget.select()}
            />
          </div>
          <button type="button" className="btn btn--primary btn--full" disabled={!canCopy} onClick={() => void copyPrompt()}>
            {copied ? "Copied - paste it to your agent" : "Copy prompt for your agent"}
          </button>

        </div>
      </div>
    </section>
  );
}
