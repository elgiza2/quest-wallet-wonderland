import { expect, it } from 'vitest';
import { adminTaskSchema } from './admin-task-schema';
const task = { id: 'community', title: 'Join UTYA', handle: '@utya', url: 'https://t.me/utya', kind: 'channel' as const };
it('allows adding and editing verifiable Telegram tasks', () => {
  expect(adminTaskSchema.parse(task).url).toBe('https://t.me/utya');
  expect(adminTaskSchema.parse({ ...task, title: 'Updated community' }).title).toBe('Updated community');
});
it('rejects Telegram invite links that cannot be checked by username', () => {
  expect(adminTaskSchema.safeParse({ ...task, url: 'https://t.me/+invite' }).success).toBe(false);
});
it('rejects insecure app links', () => {
  expect(adminTaskSchema.safeParse({ ...task, kind: 'app', url: 'http://example.com' }).success).toBe(false);
});
