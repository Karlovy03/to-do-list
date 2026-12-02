---
name: working-on-audit-journal
description: Rules for the admin-only «Журнал дій» (audit log) of «Контроль» — what every write or file export must record, the «було → стало» change rows, password-as-fact-only, same-transaction writes, the append-only trigger, and the admin-only endpoint. Use before adding or changing any service that creates, updates or deletes data or hands out a file, and before touching server/src/modules/audit, client/src/modules/audit, the AuditEntry model or its migration.
---

# Журнал дій (ADR-0029)

## Що пише кожна зміна
- Нова дія, що змінює дані (людей, структуру, налаштування, довідник, завдання, заходи, відсутності, шаблони) або віддає файл, — **пише запис у журнал**. Охоплення — ADR-0029; новий розділ — нове значення `AuditArea` (міграцією) і рядки в `client/src/modules/audit/texts/`.
- Запис — у **тій самій транзакції**, що й зміна: `transaction(async (db) => { …repo.x(…, db); await auditRepository.add(entry, db); })`. Репозиторій, що бере участь, приймає `db: Db = prisma`.
- Рядки змін — через `diff` / `created` / `removed` з `modules/audit`: лише поля, що справді змінилися; при створенні — лише «стало», при видаленні — лише «було». Нічого не змінилося — запису немає (окрім дій, важливих самих по собі: стан завдання, вивантаження).
- Посилання на інші сутності (підрозділ, контролер, учасники) — **назвою на момент дії**, не id: перейменування згодом не змінює журнал.
- Хелпери модуля лежать у `<модуль>.audit.ts` поруч із сервісом. Сервіс лише викликає їх, сам знімків не складає.
- Вивантаження — розділ `EXPORTS`, дія `download`. Пишемо після перевірки прав, перед віддачею файлу.

## Пароль і секрети
- Пароль — лише факт: `passwordChanged()` → `{ field: 'password', from: null, to: null }`. Ні пароль, ні хеш, ні токен у `changes` не потрапляють.
  Перевірка (має бути порожньо): `grep -rn "passwordHash" server/src/modules --include=*.audit.ts`
  Контроль: `grep -rln "passwordHash" server/src/modules --include=*.service.ts` — знаходить `users.service.ts`.

## Незмінність
- `AuditEntry` лише доповнюється: тригер `audit_entry_append_only` (міграція `*_audit_journal`) відхиляє `UPDATE`, `DELETE`, `TRUNCATE`. Код не пише `auditEntry.update/delete/upsert`.
  Перевірка (має бути порожньо): `grep -rn "auditEntry\.\(update\|delete\|upsert\)" server/src --include=*.ts | grep -v spec`
  Контроль: та сама команда з `--include=*.spec.ts` замість `grep -v spec` — знаходить наскрізний тест незмінності.
- Відновлення бази з копії журнал не стирає (ADR-0030): перед дампом записи відкладаються в схему `kontrol_keep` (`backups.repository.ts`), після міграцій повертаються ті, яких немає в копії, а саме відновлення пишеться як `BACKUPS` / `restore`. Нова колонка `AuditEntry` — це й нова колонка в `KEEP_JOURNAL` та `MERGE_JOURNAL`.
- Термін зберігання — безстроково (ADR-0029). Чистка старих записів — лише новим ADR разом зі зміною тригера.

## Хто бачить
- Лише адміністратор: router модуля під `requireRole('ADMIN')`, решті — `403` (тест у `integration/audit.db.spec.ts`).
  Перевірка (має бути порожньо): `for f in $(grep -rl "Router()" server/src/modules/audit --include=*.ts | grep -v spec); do grep -q "requireRole('ADMIN')" "$f" || echo "NO ADMIN GATE: $f"; done`
  Контроль: той самий цикл по `server/src/modules/templates` друкує `NO ADMIN GATE: …templates.routes.ts`.

## Клієнт
- Вкладка `/admin/audit`; фільтр розділу й пошук — в адресі (`?area=&q=`). На телефоні це окремий екран із заголовком (Figma 62).
- Дія — безособово, ключ `audit.actions.<розділ>_<дія>`. Невідома дія показується як «інша дія», журнал від неї не ламається.
- Значення показує `lib/format.ts`: ролі, стани, види — тими самими текстами, що й у своїх модулях; час — за Києвом; дні групуються за Києвом.

## Тести
- Чисті функції `audit.diff.ts` і `client …/audit/lib/format.ts` — з тестами.
- Сервіси, що пишуть журнал, тестуються з замоканим `*.audit.ts` або `auditRepository`. Сам запис перевіряється там, де він важливий: пароль без значень (`users.audit.spec.ts`), назви замість id (`units.service.spec.ts`).
- Наскрізно: лише адміністратор, запис разом зі зміною, незмінність навіть напряму в базі.
