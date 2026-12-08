import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { qualifiesReferral } from "./referral-qualification";
import { registerPlayer } from "./lumi-identity.server";
export const registerTelegramPlayer = registerPlayer;
export async function readReferralSummary(id: number, coinPrice: number | null) {
  const { data, error, count } = await supabaseAdmin
    .from("lumi_players")
    .select("first_name,created_at,verified_at", { count: "exact" })
    .eq("referrer_id", id)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error("Could not load your invites.");
  const { data: credited, error: creditError } = await supabaseAdmin.rpc("lumi_credit_referrals", {p_referrer:id,p_coin_price:coinPrice ?? 0});
  if(creditError)throw new Error("Could not credit verified referrals.");
  const {count:qualified,error:countError}=await supabaseAdmin.from("lumi_players").select("id",{count:"exact",head:true}).eq("referrer_id",id).not("verified_at","is",null);
  const {data:rewards,error:totalsError}=await supabaseAdmin.from("lumi_referral_rewards").select("coins").eq("referrer_id",id);
  if(countError || totalsError)throw new Error("Could not load referral totals.");
  const sums={coins:(rewards??[]).reduce((t,r)=>t+Number(r.coins),0),credited:(rewards??[]).length};
  void credited;
  // Qualification is server-confirmed account verification, independent of withdrawals.
  const friends = (data ?? []).map((row) => ({
    name: row.first_name,
    joinedAt: row.created_at,
    qualified: qualifiesReferral({verifiedAt:row.verified_at}),
  }));
  return {
    userId: id,
    total: count ?? 0,
    qualified: qualified ?? 0,
    pending: Math.max(0,(count ?? 0)-(qualified ?? 0)),
    earnedCoins: sums.coins,
    awaitingPriceUsd: Math.max(0,(qualified ?? 0)-sums.credited)*7,
    friends,
  };
}
