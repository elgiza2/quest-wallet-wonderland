import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";

export const spinWheel = createServerFn({ method: "POST" })
  .inputValidator(z.object({ initData: z.string().min(1).max(16384) }))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const { telegramIdentity } = await import("./lumi-identity.server");
    const { spinForPlayer } = await import("./wheel.server");
    const user = await telegramIdentity(data.initData);
    return spinForPlayer(user.id);
  });
