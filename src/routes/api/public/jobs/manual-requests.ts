import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';
import { z } from 'zod';

export const Route = createFileRoute('/api/public/jobs/manual-requests')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const failure = await authenticateCronRequest(request);
        if (failure) return failure;
        if (!z.object({ kind: z.literal('manual-requests') }).strict()
          .safeParse(await request.json().catch(() => null)).success) {
          return new Response('Invalid request', { status: 400 });
        }
        try {
          const { reconcileManualRequests } = await import('@/lib/manual-requests.server');
          const result = await reconcileManualRequests();
          return Response.json(result, { status: result.failed ? 503 : 200 });
        } catch {
          return Response.json({ error: 'Request reconciliation unavailable' }, { status: 503 });
        }
      },
    },
  },
});