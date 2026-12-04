export interface PushPayload {
  title: string;
  body: string;
  /** куди відкрити при натисканні */
  url: string;
  /** однаковий tag замінює попереднє сповіщення, а не додає нове */
  tag: string;
  taskId?: string;
  urgent?: boolean;
  /** підписи кнопок — з YAML на сервері, service worker текстів не містить */
  actions?: { open: string; snooze?: string };
  /** щоденна відмітка (ADR-0031): кнопки «Я на роботі» / «Запізнююсь» і підтвердження, яке показує service worker */
  checkin?: { atWork: string; late: string; doneAtWork: string; doneLate: string; doneBody: string };
  /** нове повідомлення (ADR-0036): ім'я, назву групи й текст service worker підставляє сам — шаблони з {name}, {title} */
  chat?: { id: string; from: string; group: string };
}

/** Результат надсилання на один токен/підписку */
export type SendResult = 'ok' | 'dead' | 'error';

export const PUSH_TIMEOUT_MS = 10_000;
