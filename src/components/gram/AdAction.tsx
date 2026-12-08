import {Play,Loader2,Check} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {useAds} from '@/hooks/use-ads';
import type {AdPlacement} from '@/lib/ads';
import {toast} from 'sonner';
export function AdAction({placement,taskNumber,completed=false}:{placement:AdPlacement;taskNumber?:number;completed?:boolean}){
  const {busy,pending,showAd}=useAds(placement);
  return <div className="flex items-center justify-between gap-3 border-t border-border py-4"><div className="min-w-0"><p className="text-sm font-semibold">{taskNumber ? `Watch ad ${taskNumber}`:'Sponsored'}</p><p className="mt-1 text-xs text-muted-foreground">{completed?'Completed':pending?'Awaiting confirmation':taskNumber?'Ad task':'Video ad'}</p></div><Button variant="outline" disabled={busy || completed} onClick={()=>showAd().catch(error=>toast.error(error.message))}>{busy?<Loader2 className="animate-spin"/>:completed?<Check/>:<Play/>}{busy?'Loading…':completed?'Done':'Watch ad'}</Button></div>;
}
