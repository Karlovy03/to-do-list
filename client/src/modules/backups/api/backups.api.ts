import { api, apiErrorOf, ApiError, authInit, UNAUTHORIZED_EVENT, url } from '@/shared/api/client';

export type BackupKind = 'daily' | 'manual' | 'pre-deploy' | 'pre-restore' | 'uploaded';

export interface Backup {
  name: string;
  kind: BackupKind;
  createdAt: string;
  size: number;
  by: string | null;
  /** для копії «З файлу» — яка це була копія і коли зроблена */
  original: { kind: BackupKind; at: string } | null;
}

export const backupKeys = { all: ['backups'] as const };

async function upload(file: File): Promise<Backup> {
  const form = new FormData();
  form.append('file', file);
  const { headers, credentials } = authInit();
  let res: Response;
  try {
    res = await fetch(url('/backups/upload'), { method: 'POST', headers, credentials, body: form });
  } catch {
    throw new ApiError(0, 'offline');
  }
  const data: unknown = await res.json().catch(() => ({}));
  if (res.status === 401) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  if (!res.ok) throw apiErrorOf(res.status, data);
  return data as Backup;
}

export const backupsApi = {
  list: () => api<{ items: Backup[] }>('/backups').then((r) => r.items),
  create: () => api<Backup>('/backups', { method: 'POST' }),
  upload,
  restore: (name: string, confirm: string) => api<{ restored: string; safety: string }>(`/backups/${encodeURIComponent(name)}/restore`, { method: 'POST', body: { confirm } }),
  /** Браузер іде з cookie, тож звичайне посилання скачує файл */
  downloadUrl: (name: string) => url(`/backups/${encodeURIComponent(name)}/download`),
  /** Сервер живий знову — після відновлення він перезапускається */
  health: () => fetch(url('/health'), { cache: 'no-store' }).then((r) => r.ok, () => false),
};
