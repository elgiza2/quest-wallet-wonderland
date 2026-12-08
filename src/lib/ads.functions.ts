import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { AD_PLACEMENTS } from './ads';
export const adAvailability=createServerFn({method:'GET'}).handler(async()=>({available:Boolean(process.env['MONETAG_POSTBACK_SECRET'])}));
export const beginAd=createServerFn({method:'POST'}).inputValidator(z.object({initData:z.string().min(1).max(16384),placement:z.enum(AD_PLACEMENTS)})).handler(async({data})=>{
  if(!process.env['MONETAG_POSTBACK_SECRET']) throw new Error('Rewarded ads are not configured yet.');
  const {telegramIdentity}=await import('./lumi-identity.server');const user=await telegramIdentity(data.initData);
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data:view,error}=await supabaseAdmin.from('lumi_ad_views').insert({player_id:user.id,placement:data.placement}).select('id').single();
  if(error)throw new Error('Could not start ad.');return {id:view.id};
});
