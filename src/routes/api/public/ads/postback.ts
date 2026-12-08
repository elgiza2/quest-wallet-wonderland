import {createFileRoute} from '@tanstack/react-router';
import {z} from 'zod';
import {AD_ZONE,isConfirmedAdEvent} from '@/lib/ads';
const schema=z.object({ymid:z.string().uuid(),zone_id:z.literal(AD_ZONE),event_type:z.enum(['impression','click']),reward_event_type:z.enum(['valued','non_valued'])});
export const Route=createFileRoute('/api/public/ads/postback')({server:{handlers:{GET:async({request})=>{
  const expected=process.env['MONETAG_POSTBACK_SECRET'];if(!expected)return new Response('Postback verification is not configured',{status:503});
  const params=new URL(request.url).searchParams,provided=params.get('secret') ?? '';
  const {createHash,timingSafeEqual}=await import('node:crypto');const digest=(value:string)=>createHash('sha256').update(value).digest();
  if(!timingSafeEqual(digest(expected),digest(provided)))return new Response('Unauthorized',{status:401});
  const input=schema.safeParse(Object.fromEntries(params));if(!input.success)return new Response('Invalid ad event',{status:400});
  if(!isConfirmedAdEvent(input.data.event_type,input.data.reward_event_type))return Response.json({ok:true,ignored:true});
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data,error}=await supabaseAdmin.rpc('lumi_confirm_ad',{p_view:input.data.ymid});if(error)return new Response('Could not confirm ad',{status:503});return Response.json({ok:true,confirmed:data});
}}}});
