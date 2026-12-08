import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { telegramIdentity, readPlayer } from "./lumi-identity.server";
import {
  claimSession,
  startSession,
  completeTask,
  convertCoins,
  creditGameScore,
  usdToCoins,
  TASK_USD,
  type GameId,
} from "./mining";
import { replayDrop, replayMemory } from "./arcade";
import { fetchPrices } from "./gram-price";
import { telegramCall } from "./lumi-bot.server";
import { replay2048, replayFlight, type GameProof } from "./game-replay";
export async function performMiningAction(data: {
  initData: string;
  action: string;
  taskId?: string | undefined;
  amount?: number | undefined;
  game?: GameId | undefined;
  score?: number | undefined;
  reference?: string | undefined;
  serverId?: string | undefined;
  proof?: GameProof | undefined;
}) {
  const user = await telegramIdentity(data.initData);
  const now = Date.now();
  let verifiedScore = 0;
  if (data.action === "game") {
    if (!data.proof || !data.game) throw new Error("Game session required.");
    const { data: run, error } = await supabaseAdmin
      .from("lumi_game_runs")
      .select("*")
      .eq("id", data.proof.runId)
      .eq("player_id", user.id)
      .maybeSingle();
    if (error || !run || run.game !== data.game) throw new Error("Invalid game session.");
    if (run.finished_at) return (await readPlayer(user.id)).state;
    const replay =
      data.game === "flight"
        ? replayFlight(run.seed, data.proof.inputs, data.proof.ticks)
        : data.game === "g2048" ? replay2048(run.seed, data.proof.inputs)
        : data.game === "drop" ? replayDrop(run.seed, data.proof.inputs, data.proof.ticks)
        : replayMemory(run.seed, data.proof.inputs, data.proof.ticks);
    if (!replay.over || replay.score !== (data.score ?? 0))
      throw new Error("Game score could not be verified.");
    const elapsed = now - new Date(run.started_at).getTime();
    if (data.game !== "g2048" && (data.proof.ticks / 60) * 1000 > elapsed + 2000)
      throw new Error("Game timing could not be verified.");
    verifiedScore = replay.score;
  }
  if (data.action === "fee" || data.action === "purchase") {
    if (!data.reference) throw new Error("Payment reference required.");
    const { error } = await supabaseAdmin
      .from("lumi_payments")
      .insert({
        player_id: user.id,
        kind: data.action === "fee" ? "fee" : "nft",
        reference: data.reference,
      });
    if (error && error.code !== "23505") throw new Error("Could not save payment.");
    // A wallet submission is pending, never proof of an on-chain payment.
    return (await readPlayer(user.id)).state;
  }
  if (data.action === "ad") throw new Error("Ad verification is not available yet.");
  let reward = 0;
  if (data.action === "task") {
    const { data: task } = await supabaseAdmin
      .from("lumi_tasks")
      .select("*")
      .eq("id", data.taskId ?? "")
      .maybeSingle();
    if (!task) throw new Error("Task is no longer available.");
    if (task.kind !== "app") {
      if (!/^https:\/\/t\.me\/[A-Za-z0-9_]+$/.test(task.url))
        throw new Error("This task needs a public Telegram username for verification.");
      const chat = "@" + new URL(task.url).pathname.slice(1);
      const member = (await telegramCall("getChatMember", { chat_id: chat, user_id: user.id })) as {
        status: string;
        is_member?: boolean;
      };
      if (
        !["creator", "administrator", "member"].includes(member.status) &&
        !(member.status === "restricted" && member.is_member)
      )
        throw new Error("Join the community first, then try again.");
    }
    reward = usdToCoins(TASK_USD, (await fetchPrices()).coin);
    if (!reward) throw new Error("Live prices are unavailable. Try again.");
  }
  const prices = data.action === "convert" ? await fetchPrices() : null;
  for (let attempt = 0; attempt < 4; attempt++) {
    const { state, version } = await readPlayer(user.id);
    const next =
      data.action === "start"
        ? startSession(state, now)
        : data.action === "claim"
          ? claimSession(state, now)
          : data.action === "task"
            ? completeTask(state, data.taskId ?? "", reward)
            : data.action === "convert"
              ? convertCoins(state, data.amount ?? 0, prices?.coin ?? null, prices?.gram ?? null)
              : data.action === "game" && data.game
                ? creditGameScore(state, data.game, verifiedScore, now)
                : data.action === "welcomeSeen" && !state.welcomeIntroSeen
                  ? { ...state, welcomeIntroSeen: true }
                  : state;
    if (next === state && data.action !== "game") return state;
    const { data: saved, error } =
      data.action === "game" && data.proof
        ? await supabaseAdmin.rpc("lumi_finish_game", {
            p_id: user.id,
            p_run: data.proof.runId,
            p_version: version,
            p_state: JSON.parse(JSON.stringify(next)),
            p_score: verifiedScore,
          })
        : await supabaseAdmin.rpc("lumi_save_state", {
            p_id: user.id,
            p_version: version,
            p_state: JSON.parse(JSON.stringify(next)),
          });
    if (error) throw new Error("Could not save your balance.");
    if (saved) {
      return next;
    }
  }
  throw new Error("Balance changed. Please try again.");
}
