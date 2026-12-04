/* Service worker: push and its actions. No page caching on purpose — data is always fresh.
   No UI text here: title, body and action labels arrive in the payload from the server. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data && event.data.text() }; }
  if (data.chat) {
    event.waitUntil(chatNotification(data));
    return;
  }
  const labels = data.actions || {};
  // daily check-in (ADR-0031): two answers right from the lock screen; iPhone shows no buttons — a tap opens the app
  const checkin = data.checkin;
  const actions = checkin
    ? [{ action: 'checkin_AT_WORK', title: checkin.atWork }, { action: 'checkin_LATE', title: checkin.late }]
    : labels.snooze ? [{ action: 'open', title: labels.open }, { action: 'snooze', title: labels.snooze }] : [];
  event.waitUntil(
    self.registration.showNotification(data.title || self.registration.scope, {
      body: data.body || '',
      tag: data.tag,
      renotify: true,
      requireInteraction: !!data.urgent,
      icon: '/icon-192.png',
      badge: '/badge-72.png',
      data: { url: data.url || '/', taskId: data.taskId, checkin },
      actions,
    }),
  );
});

/* Private messages (ADR-0036): the push carries neither the sender's name nor the text.
   The worker asks our server who wrote (and, if this device opted in, decrypts the text itself). */
const MSG_DB = 'kontrol-messages';
const WRAP_INFO = 'kontrol-wrap-v1';

function idbGet(key) {
  return new Promise((resolve) => {
    const req = indexedDB.open(MSG_DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('kv');
    req.onerror = () => resolve(undefined);
    req.onsuccess = () => {
      const db = req.result;
      try {
        const get = db.transaction('kv', 'readonly').objectStore('kv').get(key);
        get.onsuccess = () => { db.close(); resolve(get.result); };
        get.onerror = () => { db.close(); resolve(undefined); };
      } catch { db.close(); resolve(undefined); }
    };
  });
}

const unb64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
const enc = (t) => new TextEncoder().encode(t);

async function decryptPeek(peek, conversationId) {
  const prefs = await idbGet('prefs');
  if (!prefs || !prefs.showText || !peek.message || !peek.key) return null;
  const account = await idbGet('account');
  const archive = (await idbGet('archive')) || {};
  const priv = account && peek.key.keyVersion === account.keyVersion ? account.privateKey : archive[peek.key.keyVersion];
  if (!priv) return null;
  const s = crypto.subtle;
  const eph = await s.importKey('raw', unb64(peek.key.ephPub), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const bits = await s.deriveBits({ name: 'ECDH', public: eph }, priv, 256);
  const ikm = await s.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
  const wrapKey = await s.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: enc(WRAP_INFO) }, ikm, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const raw = await s.decrypt({ name: 'AES-GCM', iv: unb64(peek.key.iv) }, wrapKey, unb64(peek.key.ct));
  const key = await s.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  const m = peek.message;
  const aad = enc(conversationId + '|' + m.epoch + '|' + m.senderId);
  const pt = await s.decrypt({ name: 'AES-GCM', iv: unb64(m.iv), additionalData: aad }, key, unb64(m.body));
  return new TextDecoder().decode(pt);
}

async function chatNotification(data) {
  const chat = data.chat;
  let title = data.title || '';
  let body = data.body || '';
  try {
    const res = await fetch('/api/messages/conversations/' + encodeURIComponent(chat.id) + '/peek', { credentials: 'include' });
    if (res.ok) {
      const peek = await res.json();
      const name = (peek.from || '').split(/\s+/).slice(0, 2).join(' ');
      if (name) title = (peek.kind === 'GROUP' ? chat.group : chat.from).replace('{title}', peek.title || '').replace('{name}', name);
      const text = await decryptPeek(peek, chat.id).catch(() => null);
      if (text) body = text.length > 180 ? text.slice(0, 179) + '\u2026' : text;
    }
  } catch {
    // offline or signed out: the generic title is enough
  }
  return self.registration.showNotification(title, {
    body,
    tag: data.tag,
    renotify: true,
    icon: '/icon-192.png',
    badge: '/badge-72.png',
    data: { url: data.url || '/' },
  });
}

// The browser replaced the subscription (expired keys etc.): re-subscribe and tell the server.
// On failure the app re-syncs on its next start.
self.addEventListener('pushsubscriptionchange', (event) => {
  const options = event.oldSubscription && event.oldSubscription.options;
  if (!options) return;
  event.waitUntil(
    self.registration.pushManager
      .subscribe(options)
      .then((sub) =>
        fetch('/api/push/subscribe', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(sub.toJSON()),
        }),
      )
      .catch(() => undefined),
  );
});

function openApp(url) {
  return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) {
      if ('focus' in c) {
        c.navigate(url || '/');
        return c.focus();
      }
    }
    return self.clients.openWindow(url || '/');
  });
}

/** Sends the check-in and swaps the reminder for a confirmation; on failure (signed out, offline) opens the app */
function checkIn(status, texts, tag, url) {
  return fetch('/api/checkins/me', {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, note: '' }),
  })
    .then((res) => {
      if (!res.ok) throw new Error(String(res.status));
      return self.registration.showNotification(status === 'LATE' ? texts.doneLate : texts.doneAtWork, {
        body: texts.doneBody,
        tag,
        icon: '/icon-192.png',
        badge: '/badge-72.png',
        data: { url },
      });
    })
    .catch(() => openApp(url));
}

self.addEventListener('notificationclick', (event) => {
  const { url, taskId, checkin } = event.notification.data || {};
  event.notification.close();
  if (checkin && (event.action === 'checkin_AT_WORK' || event.action === 'checkin_LATE')) {
    event.waitUntil(checkIn(event.action.slice('checkin_'.length), checkin, event.notification.tag, url));
    return;
  }
  if (event.action === 'snooze' && taskId) {
    event.waitUntil(
      fetch(`/api/tasks/${taskId}/snooze`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ minutes: 120 }),
      }).catch(() => undefined),
    );
    return;
  }
  event.waitUntil(openApp(url));
});
