import type { QueryClient } from "@tanstack/react-query";
import { COMMUNITY_CHAT } from "./bot";
import homeArt from "@/assets/nft/poster-horse-1.webp.asset.json";
import referArt from "@/assets/horses/refer-horses.webp.asset.json";
import tasksArt from "@/assets/horses/tasks-horse.webp.asset.json";
import flightArt from "@/assets/arcade/drop-rush.png.asset.json";
import g2048Art from "@/assets/arcade/memory-match.png.asset.json";

const KEY = "lumi-cache-v1";
const CACHED = new Set(["lumi-mining", "lumi-tasks", "prices", "telegram-referrals"]);

/** Browser-only: shows last-known data instantly on every page, then refreshes from the server. */
export function persistQueries(client: QueryClient) {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]") as [unknown[], unknown][];
    for (const [key, data] of saved) {
      if (key[0] === "lumi-tasks" && (key[1] !== COMMUNITY_CHAT || key[2] !== 2)) continue;
      if (!client.getQueryData(key)) client.setQueryData(key, data, { updatedAt: 0 });
    }
  } catch {
    localStorage.removeItem(KEY);
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const unsubscribe = client.getQueryCache().subscribe(() => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const rows = client
        .getQueryCache()
        .getAll()
        .filter((q) => CACHED.has(String(q.queryKey[0])) && q.state.data !== undefined)
        .map((q) => [q.queryKey, q.state.data]);
      try { localStorage.setItem(KEY, JSON.stringify(rows)); } catch { /* storage full */ }
    }, 500);
  });
  // Warm the browser cache so page art appears immediately on navigation.
  for (const art of [homeArt, referArt, tasksArt, flightArt, g2048Art]) new Image().src = art.url;
  return unsubscribe;
}
