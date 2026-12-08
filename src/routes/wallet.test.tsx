import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initialMiningState } from '@/lib/mining';

const mocks = vi.hoisted(() => ({ create: vi.fn(), mark: vi.fn(), verify: vi.fn(), read: vi.fn(), withdraw: vi.fn(), send: vi.fn() }));
vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (options: object) => ({ options, useLoaderData: () => ({ coin: 1, gram: 1 }) }),
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@/lib/manual-requests.functions', () => ({ createManualPayment: mocks.create, submitManualPayment: mocks.mark, verifyManualPayment: mocks.verify, readManualRequests: mocks.read, requestManualWithdrawal: mocks.withdraw }));
vi.mock('@tonconnect/ui-react', () => ({
  useTonConnectUI: () => [{ sendTransaction: mocks.send, onStatusChange: () => () => {}, onModalStateChange: () => () => {} }],
  useTonAddress: () => 'connected-wallet', useTonWallet: () => ({ account: { chain: '-239' } }),
}));
vi.mock('@/lib/telegram', () => ({ getWebApp: () => ({ initData: 'signed-account', initDataUnsafe: { user: { id: 123 } } }), haptic: vi.fn() }));
vi.mock('@/hooks/use-mining', () => ({ useMining: () => ({ state: initialMiningState(100), now: 100, convert: vi.fn() }) }));
vi.mock('@/hooks/use-referrals', () => ({ useReferrals: () => ({ data: { qualified: 0 } }) }));
vi.mock('@/lib/gram-price', () => ({ usePrices: () => ({ coin: 1, gram: 1 }), pricesQuery: {}, formatUsd: (n: number) => String(n) }));
vi.mock('@/components/gram/AppScreen', () => ({ AppScreen: ({ children }: { children: React.ReactNode }) => children }));
vi.mock('@/components/gram/WalletHorses', () => ({ WalletHorses: () => null }));
vi.mock('@/components/ui/drawer', () => ({
  Drawer: ({ open, children }: { open: boolean; children: React.ReactNode }) => open ? children : null,
  DrawerContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DrawerTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
}));
vi.mock('sonner', () => ({ toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() } }));
import { Route } from './wallet';

let client: QueryClient;
beforeEach(() => {
  vi.clearAllMocks();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  mocks.read.mockResolvedValue([]);
  mocks.mark.mockResolvedValue({ ok: true });
  mocks.verify.mockResolvedValue({ status: 'pending' });
  mocks.send.mockResolvedValue({ boc: 'wallet-receipt' });
  mocks.create.mockResolvedValue({ id: '123e4567-e89b-42d3-a456-426614174000', transaction: {
    validUntil: 1000, messages: [{ address: 'merchant', amount: '220000000', payload: 'fee-comment' }],
  } });
});
afterEach(() => { cleanup(); client.clear(); });

function openFee() {
  const Component = Route.options.component;
  if (!Component) throw new Error('Wallet screen is missing');
  render(<QueryClientProvider client={client}><Component /></QueryClientProvider>);
  fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
  fireEvent.click(screen.getByRole('button', { name: 'Pay 0.22 TON' }));
}

describe('wallet verification payment', () => {
  it('sends exactly 0.22 TON on mainnet and verifies after recording submission', async () => {
    openFee();
    await waitFor(() => expect(mocks.send).toHaveBeenCalledExactlyOnceWith({ network: '-239', validUntil: 1000,
      messages: [{ address: 'merchant', amount: '220000000', payload: 'fee-comment' }],
    }));
    expect(mocks.create).toHaveBeenCalledWith({ data: { initData: 'signed-account', kind: 'fee', walletAddress: 'connected-wallet' } });
    await waitFor(() => expect(mocks.mark).toHaveBeenCalledWith({ data: { initData: 'signed-account', requestId: '123e4567-e89b-42d3-a456-426614174000', reference: 'wallet-receipt' } }));
    await waitFor(() => expect(mocks.verify).toHaveBeenCalled());
  });
  it('allows another wallet approval after cancellation without recording the cancelled transfer', async () => {
    mocks.send.mockRejectedValueOnce(new Error('User cancelled'));
    openFee();
    await waitFor(() => expect(mocks.send).toHaveBeenCalledTimes(1));
    expect(mocks.mark).not.toHaveBeenCalled();
    const retry = await screen.findByRole('button', { name: 'Pay 0.22 TON' });
    fireEvent.click(retry);
    await waitFor(() => expect(mocks.send).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(mocks.mark).toHaveBeenCalledTimes(1));
  });
});