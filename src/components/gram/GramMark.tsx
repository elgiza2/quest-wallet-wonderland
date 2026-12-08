/** STONE rounded U mark. */
export function GramMark({ className }: { className?: string }) {
  return <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
    <rect x="2" y="2" width="44" height="44" rx="14" fill="currentColor" />
    <path className="stroke-background" fill="none" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" d="M16 14v12a8 8 0 0 0 16 0V14" />
  </svg>;
}
