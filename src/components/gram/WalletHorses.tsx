import { serverImages } from '@/lib/server-images';

/** Decorative shared artwork, never part of a player's wallet balance. */
export function WalletHorses() {
  return <div className="wallet-horse-background" aria-hidden="true">
    <div className="wallet-horse-herd">
      {serverImages.map((horse, index) => <img
        key={horse.asset_id}
        src={horse.url}
        alt=""
        className={`wallet-horse wallet-horse-${index + 1}`}
        decoding="async"
        draggable={false}
      />)}
    </div>
    <div className="wallet-horse-shade" />
  </div>;
}