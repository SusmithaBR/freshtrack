export function Logo() {
  return (
    <span className="logo">
      <svg viewBox="0 0 32 32" aria-hidden="true" className="logo__mark">
        <path d="M16 3c6 4 10 9.5 10 15a10 10 0 0 1-20 0C6 12.5 10 7 16 3Z" fill="currentColor" />
        <path d="M16 11v15M16 17l4.5-3.5M16 21l-4-3" stroke="var(--paper)" strokeWidth="2" strokeLinecap="round" fill="none" />
      </svg>
      FreshTrack
    </span>
  );
}
