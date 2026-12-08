import { Link } from '@tanstack/react-router';
import { Play, Ticket, ArrowUpRight, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useAds } from '@/hooks/use-ads';

export function PlayAccess({ shop = false }: { shop?: boolean }) {
  const { available, checking, busy, pending, showAd } = useAds('games');
  return <section className="mb-6 border-y border-border py-4">
    <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-base font-semibold">More ways to play</h2><span className="text-xs text-muted-foreground">1 play / ad</span></div>
    <div className="flex flex-wrap gap-2"><Button variant="secondary" disabled={!available || busy || checking} onClick={() => showAd().catch(error => toast.error(error instanceof Error ? error.message : 'Ad unavailable'))}>{busy ? <Loader2 className="animate-spin"/> : <Play/>}{busy ? 'Loading…' : checking ? 'Checking ads…' : 'Watch ad'}</Button><Button asChild variant="outline"><Link to="/shop" hash={shop ? 'products' : ''}><Ticket/>5 plays · 0.1 TON<ArrowUpRight/></Link></Button></div>
    <p role={pending ? 'status' : undefined} className="mt-2 text-xs text-muted-foreground">{pending ? 'Awaiting ad confirmation. Your play is added after verification.' : !checking && !available ? 'Rewarded ads are not active yet.' : 'Extra plays are added after confirmed views or payments.'}</p>
  </section>;
}