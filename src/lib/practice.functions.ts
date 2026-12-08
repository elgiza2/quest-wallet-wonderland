import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';

export const beginPractice = createServerFn({ method: 'POST' })
  .inputValidator(z.object({ initData: z.string().min(1).max(16384), game: z.enum(['signal', 'sudoku']) }))
  .handler(async ({ data }) => {
    const { telegramIdentity } = await import('./lumi-identity.server');
    const user = await telegramIdentity(data.initData);
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const seed = crypto.getRandomValues(new Uint32Array(1))[0] ?? 1;
    const { data: id, error } = await supabaseAdmin.rpc('lumi_begin_arcade', { p_player: user.id, p_game: data.game, p_seed: seed });
    if (error || !id) throw new Error('No plays left. Get more plays from the shop.');
    return { id };
  });