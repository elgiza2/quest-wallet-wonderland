import { z } from 'zod';
const eventsSchema=z.object({events:z.array(z.object({event_id:z.string().min(1),timestamp:z.number(),in_progress:z.boolean(),actions:z.array(z.object({type:z.string(),status:z.string(),TonTransfer:z.object({recipient:z.object({address:z.string()}),amount:z.number().int().nonnegative().safe(),comment:z.string().optional()}).optional()}))}))});
export function matchTonPayment(body:unknown,destination:string,nano:number,comment:string,after:number):string|null {
  const parsed=eventsSchema.safeParse(body);
  if(!parsed.success) throw new Error('TON confirmation response unavailable. Purchase remains pending.');
  for(const event of parsed.data.events) {
    if(event.in_progress || event.timestamp<after) continue;
    for(const action of event.actions) {
      const transfer=action.TonTransfer;
      if(action.type==='TonTransfer' && action.status==='ok' && transfer?.recipient.address===destination && transfer.amount===nano && transfer.comment===comment) return event.event_id;
    }
  }
  return null;
}