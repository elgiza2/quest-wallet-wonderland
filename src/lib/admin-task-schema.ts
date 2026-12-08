import { z } from 'zod';
export const adminTaskSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().trim().min(1).max(120),
  handle: z.string().trim().max(80),
  url: z.string().url().max(2048).refine(url => url.startsWith('https://'), 'Use an HTTPS link.'),
  kind: z.enum(['channel', 'group', 'app']),
}).superRefine((task, ctx) => {
  if (task.kind !== 'app' && !/^https:\/\/t\.me\/[A-Za-z0-9_]+$/.test(task.url)) ctx.addIssue({ code: 'custom', path: ['url'], message: 'Use a public Telegram username link for a verifiable community task.' });
});
