/** The payment verifier reads TON mainnet, never testnet. */
export const SHOP_CHAIN = '-239' as const;

/** History refresh must never block the wallet payment request. */
export async function submitShopCheckout<T>(options: {
  initData: string;
  chain: string;
  create: () => Promise<{ id: string; transaction: T }>;
  send: (transaction: T) => Promise<{ boc: string }>;
}) {
  if (!options.initData) throw new Error('Open STONE from the Telegram bot to purchase items for your account.');
  if (options.chain !== SHOP_CHAIN) throw new Error('Switch your wallet to TON mainnet before buying. Testnet payments cannot be delivered.');
  const order = await options.create();
  const result = await options.send(order.transaction);
  if (!result.boc) throw new Error('Your wallet did not confirm submission. Check your purchases before trying again.');
  return order.id;
}