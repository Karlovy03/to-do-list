import { z } from 'zod';

/** base64 без пробілів; довжини — із запасом під P-256 / AES-GCM (ADR-0036) */
const b64 = (max: number) => z.string().min(1).max(max).regex(/^[A-Za-z0-9+/=_-]+$/);
const id = z.string().min(1).max(40);

export const MAX_TEXT_B64 = 24_000;
export const MAX_GROUP_TITLE = 80;
export const MAX_GROUP_MEMBERS = 50;

export const publicKey = b64(400);
const label = z.string().trim().min(1).max(80);

/** Резервна копія закритого ключа, зашифрована кодом відновлення: сервер лише зберігає */
export const backupSchema = z.object({
  v: z.literal(1),
  salt: b64(64),
  iv: b64(32),
  ct: b64(4000),
  iter: z.number().int().min(100_000).max(5_000_000),
});

/** Перше відкриття або «почати з чистого аркуша» */
export const setupSchema = z.object({ publicKey, backup: backupSchema, label, reset: z.boolean().default(false) });
export const backupUpdateSchema = z.object({ backup: backupSchema });
export const deviceSchema = z.object({ label });
export const notifySchema = z.object({ notifyMessages: z.boolean() });

/** Ключ епохи, загорнутий для одного учасника (ECIES) */
export const wrapSchema = z.object({ userId: id, keyVersion: z.number().int().min(1), ephPub: publicKey, iv: b64(32), ct: b64(200) });
const wraps = z.array(wrapSchema).max(MAX_GROUP_MEMBERS);

export const createSchema = z.object({
  memberIds: z.array(id).min(1).max(MAX_GROUP_MEMBERS - 1),
  title: z.string().trim().max(MAX_GROUP_TITLE).default(''),
  wraps,
});
export const sendSchema = z.object({ epoch: z.number().int().min(1), iv: b64(32), body: b64(MAX_TEXT_B64) });
export const rotateSchema = z.object({ epoch: z.number().int().min(2), wraps });
export const fillSchema = z.object({ epoch: z.number().int().min(1), wraps: wraps.min(1) });
export const addMemberSchema = z.object({ userId: id, epoch: z.number().int().min(2), wraps });
export const renameSchema = z.object({ title: z.string().trim().min(1).max(MAX_GROUP_TITLE) });
export const memberStateSchema = z.object({ muted: z.boolean().optional(), read: z.literal(true).optional() });
export const pageQuery = z.object({ before: z.string().datetime().optional(), limit: z.coerce.number().int().min(10).max(100).default(50) });
export const keysQuery = z.object({ ids: z.string().max(2000).transform((s) => s.split(',').filter(Boolean)).pipe(z.array(id).max(MAX_GROUP_MEMBERS)) });

export const linkCreateSchema = z.object({ label, commit: b64(64) });
export const linkOfferSchema = z.object({ oldPub: publicKey });
export const linkRevealSchema = z.object({ newPub: publicKey });
export const linkSealSchema = z.object({ sealed: z.object({ ephPub: publicKey, iv: b64(32), ct: b64(4000) }) });

export type Backup = z.infer<typeof backupSchema>;
export type SetupInput = z.infer<typeof setupSchema>;
export type WrapInput = z.infer<typeof wrapSchema>;
export type CreateInput = z.infer<typeof createSchema>;
export type SendInput = z.infer<typeof sendSchema>;
export type RotateInput = z.infer<typeof rotateSchema>;
export type AddMemberInput = z.infer<typeof addMemberSchema>;
export type MemberStateInput = z.infer<typeof memberStateSchema>;
export type PageQuery = z.infer<typeof pageQuery>;
