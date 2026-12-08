import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { getTelegramUser, type TgUser } from "@/lib/telegram";
import { COIN_SYMBOL } from "@/lib/mining";
import { GramMark } from "./GramMark";

export function UserHeader({ balance }: { balance: number }) {
  const [user, setUser] = useState<TgUser | null>(null);
  useEffect(() => setUser(getTelegramUser()), []);

  const name = user ? [user.first_name, user.last_name].filter(Boolean).join(" ") : "Miner";
  const handle = user?.username ? `@${user.username}` : "STONE Miner";

  return (
    <header className="mb-5 flex items-center justify-between gap-3 border-b border-border/70 pb-4" data-enter>
      <div className="flex min-w-0 items-center gap-2.5">
        {user?.photo_url ? (
          <img
            src={user.photo_url}
            alt={name}
            className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-primary/30"
          />
        ) : (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 font-display text-sm font-bold text-primary ring-1 ring-primary/35">
            {name.charAt(0).toUpperCase()}
          </div>
        )}
        <div className="min-w-0">
          <p className="truncate font-display text-sm font-bold leading-tight">{name}</p>
          <p className="truncate text-[11px] text-muted-foreground">{handle}</p>
        </div>
      </div>

      <Link
        to="/wallet"
        className="flex min-w-0 shrink-0 items-center gap-2 rounded-xl border border-border bg-card px-2.5 py-1.5 transition hover:border-primary/45"
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/15 text-primary">
          <GramMark className="h-3.5 w-3.5" />
        </span>
        <span className="max-w-[130px] truncate font-display text-xs font-bold tabular-nums">
          {balance.toLocaleString("en-US", { maximumFractionDigits: 2, minimumFractionDigits: 2 })} <span className="text-primary">{COIN_SYMBOL}</span>
        </span>
        <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
      </Link>
    </header>
  );
}