import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { readPlayer } from "./lumi-identity.server";
import { applySpin, dailyPrizes, pickSlice } from "./wheel";
import { dayKey } from "./mining";

export async function spinForPlayer(id: number) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const player = await readPlayer(id);
    const now = Date.now();
    const prizes = dailyPrizes(dayKey(now));
    const r = (crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) / 4294967296;
    const index = pickSlice(prizes, r);
    const result = applySpin(player.state, now, index);
    if (!result) throw new Error("You already spun today. Come back tomorrow!");
    const { data: saved, error } = await supabaseAdmin.rpc("lumi_save_state", {
      p_id: id,
      p_version: player.version,
      p_state: JSON.parse(JSON.stringify(result.state)),
    });
    if (error) throw new Error("Could not save your prize.");
    if (saved) return { state: result.state, index, amount: result.amount, multiplier: result.multiplier, streak: result.streak, label: result.prize.label, kind: result.prize.kind };
  }
  throw new Error("Busy, try again.");
}
