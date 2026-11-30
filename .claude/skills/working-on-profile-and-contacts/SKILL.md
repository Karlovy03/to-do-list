---
name: working-on-profile-and-contacts
description: Rules for the person's profile (email, service phone 00-00, optional mobile with "who sees it", photo) and the «Контакти» directory in «Контроль» — who may change what, who sees the mobile, phone formats, how photos are checked, re-encoded and served, sidebar groups. Use before changing User contact fields, users.policy.ts, contactUser/selfUser serializers, avatar upload or storage, the contacts page, the profile card/sheet, or SIDEBAR_NAV groups.
---

# Профіль і «Контакти» (ADR-0025)

## Права — лише в `server/src/modules/users/users.policy.ts`
- Пошту, телефони й фото змінює **сама людина або адміністратор** (`canEditContacts`). ПІБ, посаду, підрозділ — лише адміністратор (`PATCH /users/:id` під `requireRole('ADMIN')`).
- Мобільний з `mobileVisibility = UNIT` бачать: сама людина, той самий `unitId` (не вертикаль, не директор) і адміністратор (`canSeeMobile`). Іншим `contactUser` віддає `mobilePhone: null`; клієнт показує «—» і не шукає за прихованим номером.
- Будь-яка зміна цих правил — з негативними тестами в `users.policy.spec.ts`, `contacts.service.spec.ts` і наскрізним `integration/contacts.db.spec.ts`.
- Контакти віддає лише `contactUser` / `adminUser` / `selfUser`. `publicUser` (завдання, заходи, календар) їх **не містить** — щоб не обходити `canSeeMobile`. Перевірка (має бути `0`):
  `sed -n '/export const publicUser/,/^});/p' server/src/modules/users/users.serializer.ts | grep -c mobilePhone`
  Контроль (має бути `1`): та сама команда з `contactUser` замість `publicUser`.

## Формати
- Службовий — стаціонарний `00-00` (`^\d{2,3}-\d{2}(-\d{2})?$`), без +380 — рішення власника.
- Мобільний — необов'язковий, лише український; сервер зводить до `+380 XX XXX XX XX` (`normalizeMobile`). Неправильний — помилка валідації, а не тихе стирання.
- `""` — прибрати значення. Схема оновлення без `default`: відсутнє поле не змінюється.
- Клієнтська перевірка (`client/src/shared/lib/contacts.ts`) повторює серверну лише для підказки біля поля; змінюючи правило — змінити обидва місця і обидва spec.

## Фото
- Тип — **за байтами** (`imageKind`): JPEG, PNG, WebP. До 5 МБ, multer у пам'ять, один файл.
- Сервер завжди перекодовує (`toAvatar`): поворот з EXIF → 256×256 WebP. Оригінал не зберігається ніколи — інакше повернуться GPS і час зйомки. Тест «прибирає дані про місце й час зйомки» має лишатися.
- Лежить у таблиці `Avatar` (не в `User`, щоб списки не тягли байти). `User.avatarAt` — версія; адреса `/api/users/:id/avatar?v=…` кешується назавжди, тож **будь-яка** зміна фото мусить оновити `avatarAt` (робить `usersRepository.setAvatar/removeAvatar` в одній транзакції).
- Клієнт: `Avatar` показує фото лише коли є `person.avatar`; помилка завантаження — ініціали.

## Клієнт
- «Контакти» — модуль `contacts`, адреса `/contacts`, картка колеги — вкладена `/contacts/p/:userId`; пошук і «Мій підрозділ» — в адресі.
- Комп'ютер (`lg`) — таблиця, Fold і телефон — список за підрозділами, Flip (`xs`) — пошук і перші три.
- Профіль — перша картка «Налаштувань» (`ProfileCard`), зміна — аркуш `ProfileSheet`; фото зберігається одразу, решта — «Зберегти».
- Бічна панель: кожен пункт `SIDEBAR_NAV` має `group` (`work | people | docs | system`); новий пункт без групи потрапить у «Роботу». Порядок груп і пунктів перевіряє `navItems.spec.ts`.
