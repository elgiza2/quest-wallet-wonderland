import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { adminTaskSchema } from "./admin-task-schema";
const identity = z.object({ initData: z.string().max(16384) });
export const adminOverview = createServerFn({ method: "POST" })
  .inputValidator(identity)
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const { requireLumiAdmin } = await import("./lumi-admin.server");
    await requireLumiAdmin(data.initData);
    const { reconcileManualRequests } = await import('./manual-requests.server');
    await reconcileManualRequests();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
    const [players, tasks, games, payments, posts, pendingAccounts, ads, allPayments, dayPayments] = await Promise.all([
      supabaseAdmin.from("lumi_players").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("lumi_tasks").select("*").order("created_at").limit(200),
      supabaseAdmin
        .from("lumi_game_runs")
        .select("id", { count: "exact", head: true })
        .not("finished_at", "is", null),
      supabaseAdmin
        .from("lumi_payments")
        .select("id", { count: "exact", head: true })
        .eq("status", "pending"),
      supabaseAdmin
        .from("lumi_post_deliveries")
        .select("id:chat_id", { count: "exact", head: true })
        .eq("status", "sent"),
      supabaseAdmin.from("lumi_players").select("id,first_name,created_at").is("verified_at",null).order("created_at").limit(100),
      supabaseAdmin.from("lumi_ad_views").select("id",{count:"exact",head:true}).not("completed_at","is",null),
      supabaseAdmin.from("lumi_payments").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("lumi_payments").select("id", { count: "exact", head: true }).gte("created_at", dayAgo),
    ]);
    if ([players, tasks, games, payments, posts, pendingAccounts, ads, allPayments, dayPayments].some((result) => result.error))
      throw new Error("Could not load admin statistics.");
    const { data: manualRequests, error: manualRequestsError } = await supabaseAdmin
      .from("lumi_manual_requests")
      .select("*, player:lumi_players(first_name)")
      .in("status", ["pending", "paid", "requested"])
      .in("kind", ["horse", "withdrawal"])
      .order("created_at")
      .limit(100);
    if (manualRequestsError) throw new Error("Could not load manual requests.");
    return {
      manualRequests: manualRequests ?? [],
      tasks: tasks.data ?? [],
      pendingAccounts:pendingAccounts.data ?? [],
      adsConfigured:Boolean(process.env["MONETAG_POSTBACK_SECRET"]),
      stats: {
        players: players.count ?? 0,
        games: games.count ?? 0,
        pendingPayments: payments.count ?? 0,
        posts: posts.count ?? 0,
        ads:ads.count ?? 0,
        paymentsTotal: allPayments.count ?? 0,
        payments24h: dayPayments.count ?? 0,
      },
      botLabel: process.env["TELEGRAM_BOT_LABEL"] ?? "luma",
      botConfigured: Boolean(process.env["TELEGRAM_BOT_TOKEN"]),
    };
  });
export const saveAdminTask = createServerFn({ method: "POST" })
  .inputValidator(identity.extend({ task: adminTaskSchema }))
  .handler(async ({ data }) => {
    const { requireLumiAdmin } = await import("./lumi-admin.server");
    await requireLumiAdmin(data.initData);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("lumi_tasks").upsert(data.task);
    if (error) throw new Error("Could not save task.");
    return { ok: true };
  });
export const deleteAdminTask = createServerFn({ method: "POST" })
  .inputValidator(identity.extend({ id: z.string().min(1).max(80) }))
  .handler(async ({ data }) => {
    const { requireLumiAdmin } = await import("./lumi-admin.server");
    await requireLumiAdmin(data.initData);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("lumi_tasks").delete().eq("id", data.id);
    if (error) throw new Error("Could not delete task.");
    return { ok: true };
  });
export const publishDailyPost = createServerFn({ method: "POST" })
  .inputValidator(identity.extend({ launch: z.boolean().default(false) }))
  .handler(async ({ data }) => {
    const { requireLumiAdmin } = await import("./lumi-admin.server");
    await requireLumiAdmin(data.initData);
    const { sendDailyPosts } = await import("./lumi-bot.server");
    return sendDailyPosts(data.launch);
  });

export const resolveManualRequest=createServerFn({method:"POST"}).inputValidator(identity.extend({requestId:z.string().uuid(),resolution:z.enum(["complete","reject"])})).handler(async({data})=>{
  const {requireLumiAdmin}=await import("./lumi-admin.server");await requireLumiAdmin(data.initData);
  const {finishManualRequest}=await import("./manual-requests.server");
  return finishManualRequest(data.requestId,data.resolution);
});

export const verifyAdminAccount=createServerFn({method:"POST"}).inputValidator(identity.extend({playerId:z.number().int().positive().max(Number.MAX_SAFE_INTEGER)})).handler(async({data})=>{
  const {requireLumiAdmin}=await import("./lumi-admin.server");await requireLumiAdmin(data.initData);
  const {supabaseAdmin}=await import("@/integrations/supabase/client.server");
  const {error}=await supabaseAdmin.from("lumi_players").update({verified_at:new Date().toISOString()}).eq("id",data.playerId).is("verified_at",null);
  if(error)throw new Error("Could not verify account.");return {ok:true};
});
