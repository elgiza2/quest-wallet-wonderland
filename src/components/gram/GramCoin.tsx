import { cn } from "@/lib/utils";

/** Clean STONE coin drawn in vector so it stays sharp at every size. */
export function GramCoin({ active = false, className }: { active?: boolean; className?: string }) {
  return (
    <div className={cn("relative aspect-square w-full", active && "animate-coin-float", className)}>
      <svg viewBox="0 0 100 100" role="img" aria-label="STONE coin" className="h-full w-full drop-shadow-xl">
        <defs>
          <linearGradient id="lumi-coin" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--primary)" />
            <stop offset="1" stopColor="var(--accent)" />
          </linearGradient>
          <linearGradient id="lumi-shine" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="white" stopOpacity="0.55" />
            <stop offset="0.5" stopColor="white" stopOpacity="0" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r="46" fill="url(#lumi-coin)" />
        <circle cx="50" cy="50" r="38" fill="none" stroke="white" strokeOpacity="0.35" strokeWidth="1.5" />
        <path d="M40 32v34h22" fill="none" stroke="white" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="50" cy="50" r="46" fill="url(#lumi-shine)" />
      </svg>
    </div>
  );
}
