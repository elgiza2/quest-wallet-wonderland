import { z } from 'zod';

const adminsSchema = z.array(z.object({
  status: z.string(),
  is_anonymous: z.boolean().optional(),
  user: z.object({ id: z.number().int().positive().safe(), is_bot: z.boolean().optional() }),
}));

/** Only the Telegram-verified community owner and protected role rows receive private requests. */
export function requestRecipients(roleIds: number[], communityAdmins: unknown) {
  const recipients = new Set(roleIds.filter(id => Number.isSafeInteger(id) && id > 0));
  const parsed = adminsSchema.safeParse(communityAdmins);
  if (parsed.success) {
    for (const admin of parsed.data) {
      if (admin.status === 'creator' && !admin.is_anonymous && !admin.user.is_bot) {
        recipients.add(admin.user.id);
      }
    }
  }
  return [...recipients];
}