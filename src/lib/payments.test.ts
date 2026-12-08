import { expect, it } from 'vitest';
import { PAYMENT_ADDRESS, serverPurchaseTx, withdrawalFeeTx } from './payments';
import { SERVERS } from './mining';
it('routes app payments to the owner receiving wallet', () => {
  const address = 'UQCRRmR5FNQNGPQqT-pl_jNdHWz_MoPU84uFf9RXT7BdxQ2n';
  expect(PAYMENT_ADDRESS).toBe(address);
  expect(withdrawalFeeTx().messages[0]?.address).toBe(address);
  const server = SERVERS[0];
  if (!server) throw new Error('Expected a horse product');
  expect(serverPurchaseTx(server.id).messages[0]?.address).toBe(address);
});
