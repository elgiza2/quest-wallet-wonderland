import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { telegramIdentity, readPlayer } from './lumi-identity.server';
import { replayVideo } from './video-replay';
import { creditVideoScore, videoGame, type VideoGameId } from './video-games';

export async function finishVideoRun(data: { initData: string; runId: string; score: number; inputs: number[]; ticks: number }) {
  const user = await telegramIdentity(data.initData);
  const { data: run, error } = await supabaseAdmin.from('lumi_game_runs').select('*').eq('id', data.runId).eq('player_id', user.id).maybeSingle();
  if (error || !run || !videoGame(run.game)) throw new Error('Invalid game session.');
  if (run.finished_at) return (await readPlayer(user.id)).state;
  const game = run.game as VideoGameId;
  const elapsed = Date.now() - new Date(run.started_at).getTime();
  if (elapsed > 30 * 60_000) throw new Error('Game session expired.');
  if (data.ticks / 60 * 1000 > elapsed + 2000) throw new Error('Invalid game timing.');
  const result = replayVideo(game, run.seed, data.inputs, data.ticks);
  if (result.score !== data.score) throw new Error('Game score could not be verified.');
  for (let attempt = 0; attempt < 4; attempt++) {
    const { state, version } = await readPlayer(user.id);
    const next = creditVideoScore(state, game, data.score);
    const { data: saved, error: saveError } = await supabaseAdmin.rpc('lumi_finish_game', {
      p_id: user.id, p_run: data.runId, p_version: version, p_state: JSON.parse(JSON.stringify(next)), p_score: data.score,
    });
    if (saveError) throw new Error('Could not save your reward.');
    if (saved) return next;
  }
  throw new Error('Balance changed. Please try again.');
}
