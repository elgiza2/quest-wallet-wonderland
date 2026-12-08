import { createClient } from "@supabase/supabase-js";
import { getRequestHeader } from "@tanstack/react-start/server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { telegramIdentity } from "./lumi-identity.server";
import { telegramCall } from "./lumi-bot.server";
import { COMMUNITY_CHAT } from "./bot";

export async function requireLumiAdmin(initData: string) {
  if (initData) {
    const user = await telegramIdentity(initData);
    // Telegram verifies channel ownership; never trust initDataUnsafe or a browser ID.
    const member = (await telegramCall("getChatMember", {
      chat_id: COMMUNITY_CHAT,
      user_id: user.id,
    })) as { status: string };
    if (member.status !== "creator") throw new Error("Admin access is required.");
    const { error } = await supabaseAdmin
      .from("lumi_telegram_roles")
      .upsert({ user_id: user.id, role: "admin" });
    if (error) throw new Error("Could not verify admin access.");
    return;
  }
  const authorization = getRequestHeader("authorization");
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!authorization?.startsWith("Bearer ") || !url || !key)
    throw new Error("Sign in to access admin.");
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization }, fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith('sb_') && headers.get('Authorization') === `Bearer ${key}`) headers.delete('Authorization');
      headers.set('apikey', key);
      return fetch(input, { ...init, headers });
    } },
  });
  const { data, error } = await client.auth.getUser(authorization.slice(7));
  if (error || !data.user) throw new Error("Sign in to access admin.");
  const { data: role, error: roleError } = await client
    .from("user_roles")
    .select("role")
    .eq("user_id", data.user.id)
    .eq("role", "admin")
    .maybeSingle();
  if (roleError || !role)
    throw new Error(
      "Admin access is required. Open this page from Telegram as the community owner.",
    );
}
