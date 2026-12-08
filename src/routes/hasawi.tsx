import { createFileRoute, Link } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { AppScreen } from '@/components/gram/AppScreen';
import { Button } from '@/components/ui/button';
import { HasawiHorse } from '@/components/games/HasawiHorse';

export const Route = createFileRoute('/hasawi')({
  head: () => ({ meta: [
    { title: 'Hasawi Horse — STONE' }, { name: 'description', content: 'Gallop an Arabian horse through the Al-Ahsa desert: jump fences and collect dates.' },
    { property: 'og:title', content: 'Hasawi Horse — STONE' }, { property: 'og:description', content: 'A desert horse runner. Jump, double jump and beat your best score.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
  ] }), component: () => <AppScreen>
    <div className="mb-4 flex items-center gap-3"><Button asChild variant="outline" size="icon"><Link to="/games" aria-label="Back to games"><ArrowLeft /></Link></Button><h1 className="text-3xl">Hasawi Horse</h1></div>
    <HasawiHorse />
  </AppScreen>,
});
