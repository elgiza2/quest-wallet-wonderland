import { Link, useLocation } from '@tanstack/react-router';
import { Gamepad2, Gem, ListChecks, ShoppingBag, WalletCards, Users, House } from 'lucide-react';
import type { CSSProperties } from 'react';
import { haptic } from '@/lib/telegram';

const items = [
  { to: '/' as const, label: 'Home', Icon: House },
  { to: '/games' as const, label: 'Games', Icon: Gamepad2 },
  { to: '/tasks' as const, label: 'Tasks', Icon: ListChecks },
  { to: '/servers' as const, label: 'NFTs', Icon: Gem },
  { to: '/shop' as const, label: 'Shop', Icon: ShoppingBag },
  { to: '/wallet' as const, label: 'Wallet', Icon: WalletCards },
  { to: '/refer' as const, label: 'Invite', Icon: Users },
];

export function BottomNav() {
  const { pathname } = useLocation();
  const activeIndex = items.findIndex((item) => item.to === pathname);
  return <>
    <header className="editorial-topbar"><div className="editorial-topbar-inner">
      <Link to="/" className="editorial-brand">STONE<span>.</span></Link>
    </div></header>
    <div className="stone-dock-wrap">
      <nav
        className="stone-dock stone-bar"
        aria-label="Main navigation"
        data-has-active={activeIndex >= 0}
        style={{ '--dock-index': activeIndex >= 0 ? activeIndex : 0 } as CSSProperties}
      >
        <span className="bar-active" aria-hidden="true" />
        <ul>{items.map(({ to, label, Icon }) => <li key={to}><Link to={to} data-status={pathname === to ? 'active' : 'inactive'} aria-current={pathname === to ? 'page' : undefined} onClick={() => haptic('light')}><Icon/><span>{label}</span></Link></li>)}</ul>
      </nav>
    </div>
  </>;
}
