import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initialMiningState } from '@/lib/mining';
import { SHOP_PRODUCTS } from '@/lib/shop';

const mocks = vi.hoisted(() => ({
  create: vi.fn(), verify: vi.fn(), read: vi.fn(), send: vi.fn(), openModal: vi.fn(),
}));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@/lib/shop.functions', () => ({ createShopOrder: mocks.create, verifyShopOrder: mocks.verify, readShopOrders: mocks.read }));
vi.mock('@tonconnect/ui-react', () => ({
  useTonConnectUI: () => [{ sendTransaction: mocks.send, openModal: mocks.openModal }],
  useTonAddress: () => 'connected-wallet',
  useTonWallet: () => ({ account: { chain: '-239' } }),
}));
vi.mock('@/lib/telegram', () => ({ getWebApp: () => ({ initData: 'test-account', initDataUnsafe: { user: { id: 123 } } }) }));
vi.mock('@/hooks/use-mining', () => ({ useMining: () => ({ state: initialMiningState(100), now: 100 }) }));
vi.mock('@/lib/tilt', () => ({ useTiltGroup: () => null }));
vi.mock('@/components/gram/AppScreen', () => ({ AppScreen: ({ children }: { children: React.ReactNode }) => children }));
vi.mock('@/components/gram/UserHeader', () => ({ UserHeader: () => null }));
vi.mock('@/components/gram/ProductMotion', () => ({ ProductMotion: () => null }));
vi.mock('@/components/gram/PlayAccess', () => ({ PlayAccess: () => null }));
vi.mock('sonner', () => ({ toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() } }));

import { ShopPage } from './shop';

let client: QueryClient;
beforeEach(() => {
  vi.clearAllMocks();
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  mocks.read.mockResolvedValue([]);
  mocks.verify.mockResolvedValue({ paid: false, reward: null });
  mocks.create.mockResolvedValue({ id: 'order-1', transaction: { validUntil: 1000, messages: [{ address: 'merchant', amount: '200000000', payload: 'order-comment' }] } });
  mocks.send.mockResolvedValue({ boc: 'wallet-receipt' });
});
afterEach(() => { cleanup(); client.clear(); vi.useRealTimers(); });

describe('store payment recovery', () => {
  it.each(SHOP_PRODUCTS)('submits the $id product to the TON wallet', async product => {
    const index = SHOP_PRODUCTS.findIndex(item => item.id === product.id);
    const amount = String(Math.round(product.ton * 1e9));
    mocks.create.mockResolvedValue({ id: `order-${product.id}`, transaction: {
      validUntil: 1000, messages: [{ address: 'merchant', amount, payload: product.id }],
    } });
    render(<QueryClientProvider client={client}><ShopPage /></QueryClientProvider>);
    const button = screen.getAllByRole('button', { name: 'Buy now' })[index];
    if (!button) throw new Error(`Missing checkout for ${product.id}`);
    fireEvent.click(button);
    await waitFor(() => expect(mocks.send).toHaveBeenCalledExactlyOnceWith({
      network: '-239', validUntil: 1000,
      messages: [{ address: 'merchant', amount, payload: product.id }],
    }));
    expect(mocks.create).toHaveBeenCalledExactlyOnceWith({ data: { initData: 'test-account', product: product.id } });
    await waitFor(() => expect(mocks.verify).toHaveBeenCalled());
  });
  it('still opens the payment when purchase history cannot refresh', async () => {
    mocks.read.mockRejectedValue(new Error('History unavailable'));
    render(<QueryClientProvider client={client}><ShopPage /></QueryClientProvider>);
    fireEvent.click(screen.getAllByRole('button', { name: 'Buy now' })[0] ?? document.body);
    await waitFor(() => expect(mocks.send).toHaveBeenCalledExactlyOnceWith({
      network: '-239', validUntil: 1000,
      messages: [{ address: 'merchant', amount: '200000000', payload: 'order-comment' }],
    }));
    expect(mocks.create).toHaveBeenCalledExactlyOnceWith({ data: { initData: 'test-account', product: 'box' } });
    await waitFor(() => expect(mocks.verify).toHaveBeenCalledWith({ data: { initData: 'test-account', orderId: 'order-1' } }));
  });
  it('rechecks a pending payment and reads delivered state without another charge', async () => {
    const pending = { id: 'order-1', product: 'box', ton_nano: 200000000, status: 'pending', reward: null };
    mocks.read.mockResolvedValue([pending]);
    render(<QueryClientProvider client={client}><ShopPage /></QueryClientProvider>);
    await waitFor(() => expect(client.getQueryData(['utya-shop-orders', 123])).toEqual([pending]));
    mocks.verify.mockResolvedValue({ paid: true, reward: { attempts: 5 } });
    mocks.read.mockResolvedValueOnce([pending]).mockResolvedValue([{ ...pending, status: 'paid', reward: { attempts: 5 } }]);
    await act(async () => { await client.refetchQueries({ queryKey: ['utya-shop-orders', 123] }); });
    expect(client.getQueryData(['utya-shop-orders', 123])).toEqual([{ ...pending, status: 'paid', reward: { attempts: 5 } }]);
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.send).not.toHaveBeenCalled();
  });
});