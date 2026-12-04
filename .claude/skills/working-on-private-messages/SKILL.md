---
name: working-on-private-messages
description: Rules for private messages and groups in «Контроль» with end-to-end encryption (ADR-0036) — what the server may and may not see, account keys and devices, epochs, recovery code, device linking with three numbers, push without names or text, and the layered UI beside the bell. Use before touching server/src/modules/messages, client/src/modules/messages, the Message*/Conversation*/DeviceLink models, public/sw.js chat handling, or anything that would show, log, search or back up message content.
---

# Особисті повідомлення й групи (ADR-0036)

## Що сервер бачить і чого ні
- Текст — лише шифр (`Message.iv` + `Message.body`). Жоден серверний код не розшифровує, не логує, не індексує й не шукає текст. Нове поле з вмістом повідомлення — так само шифр із пристрою.
- Закритий ключ людини сервер не отримує ніколи: лише відкритий (`MessageKey.publicKey`) і копію, зашифровану кодом відновлення (`backup`, `previous`).
- Розмова «існує» лише для активного учасника: решті, **адміністраторові теж**, — `404` (`loadFor` у `conversations.service.ts`). Адмінських маршрутів і винятків у `messages.policy.ts` немає навмисно — не додавати.
- Повідомлення не пишуться в журнал дій (виняток ADR-0029, записаний в ADR-0036). Push і живий сигнал — без імен і тексту.

## Ключі й епохи
- Один ключ ECDH P-256 на людину для всіх її пристроїв; на пристрої — у IndexedDB `kontrol-messages` / `kv` (`account`, `archive`, `prefs`). Ці назви спільні з `client/public/sw.js` — змінювати разом.
- Розмова шифрується ключем епохи (AES-256-GCM, AAD `розмова|епоха|автор`), загорнутим кожному учасникові (ECIES, HKDF-мітка `WRAP_INFO`). Мітки й формати — в `client/src/modules/messages/crypto/keys.ts`; той самий формат відтворює `server/src/integration/messages.db.spec.ts` — змінивши один, змінити й інший.
- Сервер приймає ключі епохи лише тоді, коли їх загорнуто рівно активним учасникам з ключем їхньої поточної версії (`wrapsCover`), і нове повідомлення — лише в поточній епосі й коли `needsRotation = false` (`409 rotate_required` / `epoch_stale`). Не послаблювати: інакше той, хто вийшов, читатиме далі.
- Зміна складу: додали — нова епоха одразу (новачок читає з `joinedEpoch`); вийшов/прибрали/новий ключ учасника — `needsRotation`, нову епоху створює перший, хто пише.
- Хто отримав ключ пізніше — йому догортає будь-який учасник (`missing` → `fill`), лише для поточної епохи.

## Пристрої
- Новий пристрій отримує ключ тільки (а) з підключеного після звірки трьох чисел (`commit` → `offer` → `reveal` → `seal`, кожен крок — умовний перехід стану в `advanceLink`), або (б) кодом відновлення. Сервер перевіряє `commit = base64(SHA-256(newPub))`; клієнт перевіряє його теж і звіряє відкритий ключ розпечатаного.
- «Почати з чистого аркуша» — `keyVersion + 1`, старі пристрої відключено, стара копія йде в `previous` (старий код відкриє стару історію).
- Скидання пароля ключів не зачіпає — не прив'язувати ключ до пароля.

## Сповіщення
- Payload — `notifications/message-push.ts`: шаблони з `{name}`/`{title}` і id розмови; ім'я й (за `prefs.showText` на пристрої) текст підставляє service worker через `GET …/peek`. `sw.js` без кирилиці: `LC_ALL=C.UTF-8 grep -cP '\p{Cyrillic}' client/public/sw.js` → `0`.
- Тихі години, вихідні — `pushPending`, доставляє цикл `messages-pending.ts`; вимкнено, відсутній — не турбувати зовсім. «Без сповіщень» розмови лічильник не знімає. У стрічку дзвіночка повідомлення не йдуть.

## Інтерфейс
- Без сторінки й пункту меню: кнопка поруч із дзвіночком, панель (Popover / Sheet на телефоні), розмова й інші шари — за адресою `?chat=<id>` або `?msg=setup|link|security` (`useChatNav`), рендерить `MessagesHost` в оболонці.
- Тексти про втрату доступу — спокійні й конкретні (Figma 107, 108, 111); не писати «історія стане нечитабельною».

## Перевірка
- Права й епохи — `messages.policy.spec.ts`, `conversations.service.spec.ts`, `messages-send.service.spec.ts` з негативними тестами (не учасник, адміністратор, не автор). Справжнє шифрування наскрізно — `INTEGRATION=1 npx vitest run src/integration/messages.db.spec.ts` (сервер), криптографія клієнта — `npx vitest run src/modules/messages` (клієнт).
