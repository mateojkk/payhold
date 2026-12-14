interface LogoMarkProps {
  size?: number;
}

/**
 * The Payhold seal: an escrow octagon with a P cut through it and the
 * bounty spark at lower right - funds sealed in, work let out.
 */
export function LogoMark({ size = 26 }: LogoMarkProps) {
  return (
    <svg
      className="logo-mark"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      focusable="false"
      aria-hidden="true"
    >
      <path
        d="M12 1.8 19 5l3.2 7L19 19l-7 3.2L5 19l-3.2-7L5 5Z"
        fill="currentColor"
      />
      <path
        d="M9.2 17.2V6.8h4.4a3.9 3.9 0 0 1 0 7.8H9.2"
        fill="none"
        stroke="var(--bg)"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M16.6 15.2l.85 1.85 1.85.85-1.85.85-.85 1.85-.85-1.85-1.85-.85 1.85-.85Z" fill="var(--bg)" />
    </svg>
  );
}
