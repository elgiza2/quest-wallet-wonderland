import type { BotKeyboard } from "./bot-messages";
import { MINI_APP_URL } from "./bot";
export async function sendTelegramPhoto(
  token: string,
  chatId: number,
  photo: string,
  caption: string,
  keyboard: BotKeyboard,
) {
  // Upload the actual JPEG rather than asking Telegram to fetch a potentially gated URL.
  const source = new URL(photo);
  if (
    source.origin !== new URL(MINI_APP_URL).origin ||
    !source.pathname.startsWith("/__l5e/assets-v1/")
  )
    throw new Error("Invalid bot image.");
  let bytes: ArrayBuffer | null = null;
  try {
    const image = await fetch(source.href);
    if (image.ok) bytes = await image.arrayBuffer();
  } catch {
    // A worker self-request can fail although the published image is public.
    // Telegram can fetch that same approved URL from outside the application.
  }
  if (bytes && bytes.byteLength > 10 * 1024 * 1024) throw new Error("Bot image is too large.");
  const form = new FormData();
  form.set("chat_id", String(chatId));
  if (bytes) form.set("photo", new Blob([bytes], { type: "image/jpeg" }), "stone-welcome.jpg");
  else form.set("photo", source.href);
  form.set("caption", caption);
  form.set("parse_mode", "HTML");
  form.set("reply_markup", JSON.stringify({ inline_keyboard: keyboard }));
  const response = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
    method: "POST",
    body: form,
  });
  const body = (await response.json()) as {
    ok: boolean;
    description?: string;
    result?: { photo?: unknown[] };
  };
  if (!response.ok || !body.ok)
    throw new Error(
      `Telegram photo [${response.status}]: ${(body.description ?? "Photo delivery failed").replaceAll(token, "[redacted]")}`,
    );
  return { delivered: true, hasPhoto: Boolean(body.result?.photo?.length) };
}
