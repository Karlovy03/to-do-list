import type { BackupMeta } from './backups.signature';
import type { BackupFile } from './backups.storage';

export const serializeBackup = (b: BackupFile) => ({
  name: b.name,
  kind: b.kind,
  createdAt: b.createdAt.toISOString(),
  size: b.size,
  // хто зробив копію; у копії «З файлу» це автор оригіналу, тож показуємо оригінал, а не автора
  by: b.kind === 'uploaded' ? null : (b.meta?.by ?? null),
  // для копії «З файлу» — коли і як було зроблено оригінал
  original: b.kind === 'uploaded' && b.meta ? { kind: b.meta.kind, at: b.meta.at } : null,
});

export const serializeAccepted = (b: BackupFile & { original: BackupMeta }) => ({
  ...serializeBackup(b),
  original: { kind: b.original.kind, at: b.original.at },
});
