import { describe, expect, it, vi } from 'vitest';
import { SHOP_CHAIN, submitShopCheckout } from './shop-checkout';

function setup() {
  const transaction = { network: SHOP_CHAIN, validUntil: 100, messages: [{ address: 'merchant', amount: '100000000' }] };
  const create = vi.fn(async () => ({ id: 'order-1', transaction }));
  const send = vi.fn(async (_transaction: typeof transaction) => ({ boc: 'wallet-submission' }));
  return { initData: 'signed-account', chain: SHOP_CHAIN, create, send, transaction };
}

describe('TON checkout submission', () => {
  it('submits the server order directly to the mainnet wallet', async () => {
    const options = setup();
    expect(await submitShopCheckout(options)).toBe('order-1');
    expect(options.send).toHaveBeenCalledExactlyOnceWith(options.transaction);
    const created = options.create.mock.invocationCallOrder[0];
    const submitted = options.send.mock.invocationCallOrder[0];
    if (created === undefined || submitted === undefined) throw new Error('Missing submission');
    expect(created).toBeLessThan(submitted);
  });
  it('rejects a missing Telegram account before creating an order or charging', async () => {
    const options = { ...setup(), initData: '' };
    await expect(submitShopCheckout(options)).rejects.toThrow('Telegram');
    expect(options.create).not.toHaveBeenCalled();
    expect(options.send).not.toHaveBeenCalled();
  });
  it('rejects TON testnet before creating an order or charging', async () => {
    const options = { ...setup(), chain: '-3' };
    await expect(submitShopCheckout(options)).rejects.toThrow('mainnet');
    expect(options.create).not.toHaveBeenCalled();
    expect(options.send).not.toHaveBeenCalled();
  });
  it('does not submit a payment when order creation fails', async () => {
    const options = setup();
    options.create.mockRejectedValueOnce(new Error('Unavailable'));
    await expect(submitShopCheckout(options)).rejects.toThrow('Unavailable');
    expect(options.send).not.toHaveBeenCalled();
  });
  it('does not report success when the player cancels in the wallet', async () => {
    const options = setup();
    options.send.mockRejectedValueOnce(new Error('Cancelled'));
    await expect(submitShopCheckout(options)).rejects.toThrow('Cancelled');
  });
  it('requires a wallet submission receipt without treating it as delivery', async () => {
    const options = setup();
    options.send.mockResolvedValueOnce({ boc: '' });
    await expect(submitShopCheckout(options)).rejects.toThrow('did not confirm');
  });
});