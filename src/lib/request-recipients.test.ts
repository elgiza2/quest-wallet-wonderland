import { describe, expect, it } from 'vitest';
import { requestRecipients } from './request-recipients';

describe('automatic private request recipients', () => {
  it('sends to both the verified owner and registered admins without duplicates', () => {
    expect(requestRecipients([42, 99], [
      { status: 'creator', user: { id: 42, is_bot: false } },
    ])).toEqual([42, 99]);
  });
  it('does not send private requests to ordinary moderators, bots or anonymous owners', () => {
    expect(requestRecipients([], [
      { status: 'administrator', user: { id: 77 } },
      { status: 'creator', user: { id: 88, is_bot: true } },
      { status: 'creator', is_anonymous: true, user: { id: 99 } },
    ])).toEqual([]);
  });
  it('still sends to stored admins when Telegram owner discovery is unavailable', () => {
    expect(requestRecipients([42], null)).toEqual([42]);
  });
});