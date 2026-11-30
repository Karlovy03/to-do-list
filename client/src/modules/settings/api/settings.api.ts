import { api, apiErrorOf, ApiError, authInit, UNAUTHORIZED_EVENT, url } from '@/shared/api/client';
import type { ContactFields, Me, MobileVisibility, Prefs } from '@/shared/api/types';

/** Фото — multipart; вхід той самий, що й у решти запитів */
async function sendAvatar(file: File): Promise<Me> {
  const form = new FormData();
  form.append('file', file);
  const { headers, credentials } = authInit();
  let res: Response;
  try {
    res = await fetch(url('/profile/avatar'), { method: 'PUT', headers, credentials, body: form });
  } catch {
    throw new ApiError(0, 'offline');
  }
  const data: unknown = await res.json().catch(() => ({}));
  if (res.ok) return data as Me;
  if (res.status === 401) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  throw apiErrorOf(res.status, data);
}

export const profileApi = {
  prefs: (prefs: Prefs) => api<Me>('/profile/prefs', { method: 'PUT', body: prefs }),
  contacts: (v: ContactFields & { mobileVisibility: MobileVisibility }) => api<Me>('/profile/contacts', { method: 'PUT', body: v }),
  avatar: sendAvatar,
  removeAvatar: () => api<Me>('/profile/avatar', { method: 'DELETE' }),
  password: (current: string, next: string) => api<{ ok: true; token?: string }>('/profile/password', { method: 'PUT', body: { current, next } }),
};
