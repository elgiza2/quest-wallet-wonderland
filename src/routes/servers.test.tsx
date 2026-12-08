import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initialMiningState } from '@/lib/mining';
import { SERVERS } from '@/lib/mining';

const mocks = vi.hoisted(() => ({
  create: vi.fn(), mark: vi.fn(), verify: vi.fn(), read: vi.fn(), send: vi.fn(), openModal: vi.fn(),
}));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@/lib/manual-requests.functions', () => ({
  createManualPayment: mocks.create,
  submitManualPayment: mocks.mark,
  verifyManualPayment: mocks.verify,
  readManualRequests: mocks.read,
}));
vi.mock('@tonconnect/ui-react', () => ({
  useTonConnectUI: () => [{ sendTransaction: mocks.send, openModal: mocks.openModal, onModalStateChange: () => () => {} }],
  useTonAddress: () => 'EQB4zZusHsbU2vVTPqjhlokIOoiZhEdCMT703CWEzhTOo__X',
  useTonWallet: () => ({ account: { chain: '-239' } }),
}));
vi.mock('@/lib/telegram', () => ({ getWebApp: () => ({ initData: 'signed-account', initDataUnsafe: { user: { id: 123 } } }) }));
vi.mock('@/hooks/use-mining', () => ({ useMining: () => ({ state: initialMiningState(100), now: 100 }) }));
vi.mock('@/lib/tilt', () => ({ useTiltGroup: () => null }));
vi.mock('@/components/gram/AppScreen', () => ({ AppScreen: ({ children }: { children: React.ReactNode }) => children }));
vi.mock('@/components/gram/UserHeader', () => ({ UserHeader: () => null }));
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ open, children }: { open: boolean; children: React.ReactNode }) => open ? children : null,
  DialogContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
  DialogDescription: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
}));
vi.mock('sonner', () => ({ toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() } }));

import { ServersPage } from './servers';

let client: QueryClient;
beforeEach(() => {
  vi.clearAllMocks();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  mocks.read.mockResolvedValue([]);
  mocks.mark.mockResolvedValue({ ok: true });
  mocks.verify.mockResolvedValue({ status: 'paid' });
  mocks.send.mockResolvedValue({ boc: 'wallet-receipt' });
  mocks.create.mockResolvedValue({
    id: '123e4567-e89b-42d3-a456-426614174000', status: 'pending', submitted: false,
    transaction: { validUntil: 1000, messages: [{ address: 'merchant', amount: '1000000000', payload: 'horse-comment' }] },
  });
});
afterEach(() => { cleanup(); client.clear(); });

describe('manual horse checkout', () => {
  it.each(SERVERS)('submits $name at its configured TON price', async horse => {
    const amount = String(Math.round(horse.priceTon * 1e9));
    mocks.create.mockResolvedValue({
      id: `order-${horse.id}`, status: 'pending',
      transaction: { validUntil: 1000, messages: [{ address: 'merchant', amount, payload: horse.id }] },
    });
    render(<QueryClientProvider client={client}><ServersPage /></QueryClientProvider>);
    fireEvent.click(screen.getByRole('button', { name: new RegExp(horse.name) }));
    fireEvent.click(screen.getByRole('button', { name: `Pay ${horse.priceTon} TON` }));
    await waitFor(() => expect(mocks.send).toHaveBeenCalledExactlyOnceWith({
      network: '-239', validUntil: 1000,
      messages: [{ address: 'merchant', amount, payload: horse.id }],
    }));
    expect(mocks.create).toHaveBeenCalledWith({ data: {
      initData: 'signed-account', kind: 'horse', serverId: horse.id,
      walletAddress: 'EQB4zZusHsbU2vVTPqjhlokIOoiZhEdCMT703CWEzhTOo__X',
    } });
    await waitFor(() => expect(mocks.verify).toHaveBeenCalled());
  });
  it('opens payment with a connected wallet and records the submission before verification', async () => {
    render(<QueryClientProvider client={client}><ServersPage /></QueryClientProvider>);
    fireEvent.click(screen.getByRole('button', { name: /Royal Stallion/ }));
    const pay = screen.getByRole('button', { name: 'Pay 1 TON' });
    expect(pay).toBeEnabled();
    fireEvent.click(pay);
    await waitFor(() => expect(mocks.send).toHaveBeenCalledExactlyOnceWith({
      network: '-239', validUntil: 1000,
      messages: [{ address: 'merchant', amount: '1000000000', payload: 'horse-comment' }],
    }));
    expect(mocks.create).toHaveBeenCalledExactlyOnceWith({ data: {
      initData: 'signed-account', kind: 'horse', serverId: 'server-1',
      walletAddress: 'EQB4zZusHsbU2vVTPqjhlokIOoiZhEdCMT703CWEzhTOo__X',
    } });
    await waitFor(() => expect(mocks.mark).toHaveBeenCalledExactlyOnceWith({ data: {
      initData: 'signed-account', requestId: '123e4567-e89b-42d3-a456-426614174000', reference: 'wallet-receipt',
    } }));
    await waitFor(() => expect(mocks.verify).toHaveBeenCalledWith({ data: {
      initData: 'signed-account', requestId: '123e4567-e89b-42d3-a456-426614174000',
    } }));
  });
  it('checks an already submitted payment without charging again', async () => {
    mocks.verify.mockResolvedValue({ status: 'pending' });
    mocks.read.mockResolvedValue([{ id: '123e4567-e89b-42d3-a456-426614174000', kind: 'horse', server_id: 'server-1', status: 'pending', submitted_at: '2026-12-08T00:00:00Z' }]);
    render(<QueryClientProvider client={client}><ServersPage /></QueryClientProvider>);
    await waitFor(() => expect(mocks.verify).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: /Royal Stallion/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Check payment' }));
    await waitFor(() => expect(mocks.verify.mock.calls.length).toBeGreaterThanOrEqual(2));
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it('still verifies TON after saving the wallet receipt fails, without a second transfer', async () => {
    mocks.mark.mockRejectedValueOnce(new Error('Connection lost'));
    render(<QueryClientProvider client={client}><ServersPage /></QueryClientProvider>);
    fireEvent.click(screen.getByRole('button', { name: /Royal Stallion/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Pay 1 TON' }));
    await waitFor(() => expect(mocks.verify).toHaveBeenCalledWith({ data: {
      initData: 'signed-account', requestId: '123e4567-e89b-42d3-a456-426614174000',
    } }));
    expect(mocks.send).toHaveBeenCalledTimes(1);
  });
  it('rechecks a pending on-chain payment even when no wallet receipt was saved', async () => {
    mocks.read.mockResolvedValue([{ id: '123e4567-e89b-42d3-a456-426614174000', kind: 'horse', server_id: 'server-1', status: 'pending', submitted_at: null }]);
    render(<QueryClientProvider client={client}><ServersPage /></QueryClientProvider>);
    await waitFor(() => expect(mocks.verify).toHaveBeenCalledWith({ data: {
      initData: 'signed-account', requestId: '123e4567-e89b-42d3-a456-426614174000',
    } }));
    expect(mocks.send).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });
});
