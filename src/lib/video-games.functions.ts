import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { z } from 'zod';
import { VIDEO_GAME_IDS } from './video-games';

const identity = z.object({ initData: z.string().min(1).max(16384) });

export const beginVideoGame = createServerFn({ method: 'POST' })
  .inputValidator(identity.extend({ game: z.enum(VIDEO_GAME_IDS), adId: z.string().uuid() }))
  .handler(async ({ data }) => {
    setResponseHeader('Cache-Control', 'no-store');
    if (!process.env['MONETAG_POSTBACK_SECRET']) throw new Error('Rewarded ads are not configured yet.');
    const { telegramIdentity } = await import('./lumi-identity.server');
    const user = await telegramIdentity(data.initData);
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const seed = crypto.getRandomValues(new Uint32Array(1))[0] ?? 1;
    const { data: id, error } = await supabaseAdmin.rpc('lumi_begin_video', { p_player: user.id, p_game: data.game, p_seed: seed, p_ad: data.adId });
    if (error || !id) throw new Error('No plays left. Watch an ad or get plays from the shop.');
    return { id, seed };
  });

export const finishVideoGame = createServerFn({ method: 'POST' })
  .inputValidator(identity.extend({ runId: z.string().uuid(), score: z.number().int().min(0).max(100000), inputs: z.array(z.number().int().min(0).max(200000)).max(32400), ticks: z.number().int().min(1).max(5400) }))
  .handler(async ({ data }) => {
    setResponseHeader('Cache-Control', 'no-store');
    const { finishVideoRun } = await import('./video-games.server');
    return finishVideoRun(data);
  });
