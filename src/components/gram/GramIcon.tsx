import { cn } from "@/lib/utils";
/** Official GRAM (TON native) icon from STON.fi. */
export function GramIcon({ className }: { className?: string }) {
  return <img src="/gram-icon.svg" alt="GRAM" className={cn("shrink-0 rounded-full", className)} />;
}
