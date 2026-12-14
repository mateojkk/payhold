import { useState } from "react";
import { setUsername, validateUsername } from "../lib/identity";

interface UsernamePromptProps {
  address: string;
  initial?: string;
  unfunded?: boolean;
  onSaved: (name: string) => void;
  onRegister?: (name: string) => void;
  onSkip?: () => void;
}

export function UsernamePrompt({ address, initial = "", unfunded = false, onSaved, onRegister, onSkip }: UsernamePromptProps) {
  const [name, setName] = useState(initial);
  const [error, setError] = useState<string | null>(null);

  function submit() {
    const clean = name.trim().toLowerCase();
    const problem = validateUsername(clean);
    if (problem) {
      setError(problem);
      return;
    }
    setUsername(address, clean);
    onSaved(clean);
    if (!unfunded) {
      onRegister?.(clean);
    }
  }

  return (
    <form
      className="username-prompt"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <input
        value={name}
        onChange={(e) => {
          setName(e.target.value);
          setError(null);
        }}
        placeholder="Choose a username"
        aria-label="Choose a username"
        autoComplete="off"
        spellCheck={false}
        autoFocus
      />
      <div className="username-prompt__actions">
        <button type="submit" className="btn btn--primary btn--small">
          {unfunded ? "Save locally" : "Save"}
        </button>
        {onSkip ? (
          <button type="button" className="btn btn--ghost btn--small" onClick={onSkip}>
            Skip
          </button>
        ) : null}
      </div>
      {unfunded ? (
        <p className="username-prompt__hint">
          This wallet has 0 GNOT on Onyx, so on-chain registration isn&apos;t available yet.{" "}
          <a href="https://faucet.gno.land" target="_blank" rel="noreferrer">
            Get testnet GNOT from the faucet
          </a>{" "}
          to register on-chain, or save locally for now.
        </p>
      ) : null}
      {error ? <span className="field__error">{error}</span> : null}
    </form>
  );
}
