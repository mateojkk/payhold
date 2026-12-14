
import { LogoMark } from "./LogoMark";

interface SiteHeaderProps {
  signedIn: boolean;
  onOpenApp: () => void;
  onSignIn: () => void;
  onAnchor: (id: string) => void;
}

const SECTIONS = [
  { id: "board", label: "Campaigns" },
  { id: "how", label: "How it works" },
];

/** Marketing chrome. Never shows app navigation: this is the public site. */
export function SiteHeader({ signedIn, onOpenApp, onSignIn, onAnchor }: SiteHeaderProps) {
  return (
    <header className="site-header">
      <div className="site-header__inner">
        <button type="button" className="brand" onClick={() => onAnchor("top")} aria-label="Payhold home">
          <LogoMark size={26} />
          <span className="brand__text">
            <strong>Payhold</strong>
          </span>
        </button>

        <nav className="nav" aria-label="Site sections">
          {SECTIONS.map((section) => (
            <button key={section.id} type="button" onClick={() => onAnchor(section.id)}>
              {section.label}
            </button>
          ))}
        </nav>


        <div className="header-actions">
          {signedIn ? (
            <button type="button" className="wallet" onClick={onOpenApp}>
              Open app
            </button>
          ) : (
            <button type="button" className="wallet" onClick={onSignIn}>
              Sign in
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
