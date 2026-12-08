import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { postForDay, firstPost } from "./bot-messages";
import { COMMUNITY_CHAT } from "./bot";

export async function telegramCall(
  method: string,
  payload: Record<string, unknown>,
  token = process.env["TELEGRAM_BOT_TOKEN"],
) {
  if (!token) throw new Error("Bot token is not configured.");
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = (await response.json()) as {
    ok: boolean;
    result?: unknown;
    description?: string;
    error_code?: number;
  };
  if (!response.ok || !body.ok)
    throw new Error(
      `Telegram [${response.status}]: ${(body.description ?? "Request failed").replaceAll(token, "[redacted]")}`,
    );
  return body.result;
}

export async function sendDailyPosts(launch = false) {
  const date = new Date();
  const day = date.toISOString().slice(0, 10);
  const post = launch ? firstPost() : postForDay(date);
  const community = (await telegramCall("getChat", { chat_id: COMMUNITY_CHAT })) as { id: number };
  let sent = 0,
    failed = 0;
  const send = async (chatId: number) => {
    const { error: reserved } = await supabaseAdmin
      .from("lumi_post_deliveries")
      .insert({ day, chat_id: chatId });
    if (reserved?.code === "23505") return;
    if (reserved) throw new Error("Could not record post delivery.");
    try {
      await telegramCall("sendPhoto", {
        chat_id: chatId,
        photo: post.photo,
        caption: post.caption,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: post.keyboard },
      });
      await supabaseAdmin
        .from("lumi_post_deliveries")
        .update({ status: "sent" })
        .eq("day", day)
        .eq("chat_id", chatId);
      sent++;
    } catch (error) {
      failed++;
      await supabaseAdmin
        .from("lumi_post_deliveries")
        .delete()
        .eq("day", day)
        .eq("chat_id", chatId);
      // A blocked bot cannot contact this user until they send /start again.
      if (chatId > 0 && String(error).includes("[403]"))
        await supabaseAdmin.from("lumi_players").update({ subscribed: false }).eq("id", chatId);
      console.error("Daily Telegram delivery failed", String(error));
    }
  };
  await send(community.id);
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await supabaseAdmin
      .from("lumi_players")
      .select("id")
      .eq("subscribed", true)
      .order("id")
      .range(offset, offset + 99);
    if (error) throw new Error("Could not load bot subscribers.");
    const rows = data ?? [];
    for (let i = 0; i < rows.length; i += 5)
      await Promise.all(rows.slice(i, i + 5).map((row) => send(row.id)));
    if (rows.length < 100) break;
  }
  return { sent, failed };
}
