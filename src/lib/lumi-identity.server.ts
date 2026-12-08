import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { verifyTelegramInitData } from "./telegram-auth.server";
import { grantWelcomeGift, initialMiningState, type MiningState } from "./mining";
import { fetchPrices } from "./gram-price";
import { referralId } from "./referrals";

export async function telegramIdentity(initData: string) {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) throw new Error("Telegram is temporarily unavailable.");
  const identity = await verifyTelegramInitData(initData, token);
  await registerPlayer(identity.user.id, identity.user.first_name, referralId(identity.startParam));
  return identity.user;
}
export async function registerPlayer(id: number, firstName: string, referrer: number | null) {
  let validReferrer: number | null = null;
  if (referrer && referrer !== id) {
    const { data } = await supabaseAdmin
      .from("lumi_players")
      .select("id")
      .eq("id", referrer)
      .maybeSingle();
    validReferrer = data?.id ?? null;
  }
  const { error } = await supabaseAdmin
    .from("lumi_players")
    .upsert(
      {
        id,
        first_name: firstName,
        referrer_id: validReferrer,
        state: JSON.parse(JSON.stringify(initialMiningState())),
      },
      { onConflict: "id", ignoreDuplicates: true },
    );
  if (error) throw new Error("Could not save your Telegram account.");
}
export async function readPlayer(id: number) {
  const { data, error } = await supabaseAdmin
    .from("lumi_players")
    .select("state,version")
    .eq("id", id)
    .single();
  if (error) throw new Error("Could not load your balance.");
  return {
    state: { ...initialMiningState(), ...(data.state as unknown as Partial<MiningState>) },
    version: data.version,
  };
}

/** Read the player and credit the one-time welcome gift if it is still owed and a live price exists. */
export async function readPlayerWithGift(id: number) {
  let player = await readPlayer(id);
  if (player.state.freeGiftGranted) return player;
  const { coin } = await fetchPrices();
  for (let attempt = 0; attempt < 3; attempt++) {
    const next = grantWelcomeGift(player.state, coin);
    if (next === player.state) return player;
    const { data: saved, error } = await supabaseAdmin.rpc("lumi_save_state", {
      p_id: id,
      p_version: player.version,
      p_state: JSON.parse(JSON.stringify(next)),
    });
    if (error) throw new Error("Could not save your balance.");
    player = await readPlayer(id);
    if (saved) return player;
  }
  return player;
}
