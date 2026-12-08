import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { z } from "zod";
export const Route = createFileRoute("/api/public/jobs/daily-post")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const failure = await authenticateCronRequest(request);
        if (failure) return failure;
        if (
          !z.object({ kind: z.literal("daily") }).safeParse(await request.json().catch(() => null))
            .success
        )
          return new Response("Invalid request", { status: 400 });
        try {
          const { sendDailyPosts } = await import("@/lib/lumi-bot.server");
          return Response.json(await sendDailyPosts());
        } catch (error) {
          console.error("Daily post failed", String(error));
          return Response.json({ error: "Could not deliver daily post" }, { status: 503 });
        }
      },
    },
  },
});
