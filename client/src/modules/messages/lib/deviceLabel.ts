import { t } from '@/shared/lib/texts';

/** Назва пристрою в списку «Захищені повідомлення»: «Комп’ютер · Chrome, Windows» (Figma 110) */
export function deviceLabel(ua: string): string {
  const phone = /Android|iPhone|iPad|Mobile/i.test(ua);
  const os = /Android/i.test(ua) ? 'Android' : /iPhone|iPad|Mac OS X/i.test(ua) ? (phone ? 'iOS' : 'macOS') : /Windows/i.test(ua) ? 'Windows' : /Linux/i.test(ua) ? 'Linux' : '';
  const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '';
  const kind = t(phone ? 'messages.devices.phone' : 'messages.devices.computer');
  const what = [browser, os].filter(Boolean).join(', ');
  return what ? `${kind} · ${what}` : kind;
}
