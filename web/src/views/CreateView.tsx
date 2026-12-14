import { useRef, useState } from "react";
import { autonomousPostPrompt } from "../lib/agent";
import { copyText } from "../lib/copy";

interface CreateViewProps {
  wallet: string;
  onConnect: () => void;
  onNotice: (message: string) => void;
}

export function CreateView({ wallet, onConnect, onNotice }: CreateViewProps) {
  const prompt = autonomousPostPrompt(wallet);
  const cmdRef = useRef<HTMLTextAreaElement>(null);
  const [copied, setCopied] = useState(false);

  async function copyPrompt() {
    const box = cmdRef.current;
    box?.focus();
    box?.select();
    const ok = await copyText(prompt);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
      onNotice("Prompt copied. Paste it to your agent.");
    } else {
      onNotice("Copy blocked by the browser. The prompt is selected below; press Ctrl+C or Cmd+C.");
    }
  }

  return (
    <section className="section section--narrow">
      <div className="create-layout">
        <div className="panel create-form">
          <div>
            <h2>Post a campaign with your agent</h2>
            <p className="hero__sub">
              Payhold is autonomous. Copy this prompt, send it to your connected agent with what you want built and the GNOT prize to lock, and your agent posts it on chain.
            </p>
          </div>

          <div className="detail__actions">
            <button type="button" className="btn btn--primary" onClick={() => void copyPrompt()}>
              {copied ? "Copied prompt" : "Copy agent prompt"}
            </button>
            {wallet === "" ? (
              <button type="button" className="btn btn--outline" onClick={onConnect}>
                Connect Adena
              </button>
            ) : null}
          </div>

          <div className="field">
            <span className="field__label">Prompt for your connected agent</span>
            <textarea
              ref={cmdRef}
              className="create-command"
              value={prompt}
              readOnly
              rows={13}
              aria-label="Prompt for your connected agent"
              spellCheck={false}
              onFocus={(e) => e.target.select()}
              onClick={(e) => e.currentTarget.select()}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
