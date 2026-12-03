---
name: working-on-absences
description: Rules for absences (відпустка, лікарняний, сімейні обставини) and the «В строю» page in «Контроль» — who may mark/change an absence, Kyiv day boundaries, the «не турбувати» rule for push and reminders, the warning when assigning to an absent person, and how absences show in the calendar. Use before changing the Absence model, absence permissions, GET /absences, notification or reminder delivery, the strength page, the calendar absence band, or the people picker in task/event forms.
---

# Відсутності й «В строю» (ADR-0019)

## Модель
- Види — `AbsenceKind` (ADR-0019, доповнено ADR-0026). Новий вид — лише новим ADR (власник свідомо обмежує). Додаючи вид: тексти в `kind.yml` (усі чотири форми), тон у кожній мапі `TONE`, колонка довідки в `REPORT_COLUMNS`.
- Лічильник за видами — лише `zeroByKind()`; не перелічувати види вручну.
- `startDay`/`endDay` — `@db.Date`, цілі дні за Києвом, **кінець включно**: перший день на службі — `endDay + 1`.
- Стан «відсутній зараз» у базі не зберігається — лише з дат (`absentOn` на сервері, `absenceOf`/`covers` на клієнті). Не додавати збережених станів, що залежать від годинника.
- Перевірки в `absences.service.ts`: 1–120 днів, початок не раніше ніж 60 днів тому, накладання в однієї людини → `409 absence_overlap`. Довгі види (`LONG_KINDS`, ADR-0026) — без цих двох меж, лише кінець не далі ніж на три роки наперед; клієнт має той самий перелік у `lib/absence.ts`. Коди помилок — у `client/src/shared/texts/errors.yml`.

## Права — лише в `absences.policy.ts`
- Позначити: собі — кожен; іншому — хто `managesUnits` його підрозділ (директор і адмін — будь-кому). Змінити, «вийшов на службу», зняти — автор запису або керівник людини. Людина не знімає заведене керівником.
- Читати — усім автентифікованим (рішення власника: вид бачать усі).
- Будь-яка зміна прав — з негативним тестом у `absences.policy.spec.ts` і наскрізним у `integration/permissions.db.spec.ts` (чужий керівник → 403, накладання → 409).
- Перевірка (має бути порожньо — рішення про права лише в policy):
  `grep -rnE "managesUnits|hasFullAccess|role === '" server/src/modules/absences --include=*.ts | grep -vE "\.policy(\.spec)?\.ts:"`
  Контроль: та сама команда без `| grep -vE …` знаходить рядки `absences.policy.ts`.

## Дні — лише через спільні помічники
- Сервер: `core/time.ts` (`kyivDay`, `dayDate`, `dayKey`, `addDays`). Клієнт: `shared/lib/days.ts` (`todayKey`, `dayOf`, `addDays`, `daysBetween`, `dayText`, `dayRange`). Модуль `absences` сам дат не рахує.
- Перевірка (має бути порожньо):
  `grep -rnE "toISOString|getDate\(|setDate\(|getUTC" client/src/modules/absences --include=*.ts --include=*.tsx | grep -v "\.spec\."`
  Контроль: `grep -cE "toISOString|getDate\(|setDate\(|getUTC" client/src/shared/lib/days.ts` — не нуль.
- Межа доби в тестах — київська північ (наприклад, `2026-11-28T22:30:00Z` — це вже 29-те).

## «Не турбувати»
- Відсутній у цей день отримує запис у стрічці, але **без push і без відкладення** (`notify()` фільтрує через `absentOn`).
- Нагадування по прострочених і про заходи (`reminders/plan.ts`, `event-plan.ts`) пропускають відсутніх і не пишуть журнал; відкладене (`deferred.ts`) для відсутнього знімається. Список відсутніх рахується один раз на прохід (`runner.ts`).
- Новий шлях, що шле push, іде через `notify()` або сам пропускає `absentOn` — і має тест на відсутнього.
- Керівникам про прострочення відсутнього нагадування йдуть як завжди.

## Доручення відсутньому — попередження, не заборона
- Сервер нічого не блокує. У виборі людей — `useAbsenceMark()` (позначка під посадою), у формі завдання — `AbsenceWarning` (термін за Києвом припадає на відсутність, `deadlineHits`). Кнопка «Доручити» не вимикається.

## «В строю» і календар
- `/strength` — лише ролі з людьми (MEMBER перенаправляється). День, підрозділ і «з підпорядкованими» — в адресі (`lib/params.ts`); склад — `peopleOf`, лічильник — `strengthOn`, найближчі — `upcomingFor` (14 днів).
- Вузькі колонки (Fold — `md`, Flip — `xs`) — коротка дата «до 28.11»; на Flip нульові капсули сховані, відсутніх двоє і «та ще N ›» (правки власника в макеті).
- Календар отримує відсутності з `GET /calendar` (`kind: 'absence'`), окремого запиту не робить; смуга — `AbsenceBand`, підрахунок над «Днем» — `dayStrength`.
- Панель дня (`PeriodBar`) і вибір підрозділу (`UnitPicker`) — спільні з календарем; не копіювати.

## Довідка про вихід на роботу в Excel і PDF (ADR-0026, ADR-0027)
- Одна точка входу — іконка таблиці в шапці «В строю» (`ReportButton` → `ReportMenu`); другої кнопки друку в шапці не додавати.
- Параметри — `from`, `to` (до 31 дня, `MAX_REPORT_DAYS` на сервері й у `lib/report.ts`), `unitId`, `mode` (`total` — один рядок на все дерево, `split` — за прямими підрозділами). Рядки на кожен день рахує `absencesService.attendanceDays`; `.xlsx` і PDF беруть саме їх, щоб цифри не розходились.
- Excel: `GET /absences/attendance.xlsx` → `absencesService.attendance`, аркуш на кожен день. PDF: `GET /absences/attendance` (ті самі права) → `AttendancePrint`, друк браузером; папір довідки лише на час друку (`useReportPrint`), інакше на папері «Особовий склад». Рядки — чиста `report/attendance.ts`, розкладка за паперовою формою — `report/attendance.sheet.ts`, запис файлу — `core/xlsx`. Формулювання форми — у `absences/texts/report.yml`.
- Вивантажує лише `canExportAttendance` (керівник підрозділу за вертикаллю, директор, адмін) — для обох адрес; виконавець і сусідній керівник → `403`. Зміна — з негативним тестом у `absences.policy.spec.ts` і рядком у `integration/permissions.db.spec.ts`.
- Причини й прізвища тут є — так вимагає форма; приміток (країна, дати, причина) система не пише, їх дописують руками.
- «За штатом» — `Unit.staffCount` лише самого підрозділу; рядок сумує по дереву, не вказано ніде — клітинка порожня.

## Папір «Особовий склад» (ADR-0020, вигляд — Figma 64)
- Друкується лише з «В строю» (`StrengthPrint`, `[data-print='only']`, Ctrl+P або рядок у вікні довідки); у «Довідку» не вбудовується.
- **Причина відсутності на папері — ніколи:** ні колонкою, ні в підсумку за видами. Лише підрозділ, людина, посада й «На службі з» (`returnDay`).

## Щоденна відмітка «Я на роботі / Запізнююсь» (ADR-0031, Figma 67–72)
- Запис `CheckIn` — один на (людина, день): `AT_WORK` чи `LATE` з короткою причиною. Код — `server/src/modules/absences/checkins/`, клієнт — `api/checkins.api.ts`, `hooks/useCheckIns.ts`, `lib/checkins.ts`.
- **Відсутність — не відмітка.** «Інше» відкриває звичайну форму відсутності (`OtherSheet` → `NewAbsenceForm` з `preset`); відсутність на день важливіша: відмітитися не можна (`409 checkin_absent`), у «Відмітках» людина не рахується (`checkInGroups`). Нового виду чи паралельного запису не заводити.
- **Місце в інтерфейсі — оболонка, не сторінка** (ADR-0034): `CheckInDock` у `Shell` показує плаваючу панель, поки людина не відмітилась, і чип у шапці кожної сторінки після (через `HeaderToolsProvider` → `PageHeader`). Окремих карток відмітки на сторінках не додавати. Запис оптимістичний із відкатом (`useMarkCheckIn`).
- Свою відмітку — лише на сьогодні; день і час рахує сервер (`kyivDay`, годинник сервера), клієнт їх не передає.
- Бачить і виправляє чужі — лише `managesUnits` (`checkins.policy.ts`): виконавець і керівник поза вертикаллю → `403`. Майбутній день → `400 checkin_future`. Правка керівника — у «Журнал дій» (`ABSENCES`/`checkin`) у тій самій транзакції; власні відмітки — ні. Зміна прав — з негативним тестом у `checkins.policy.spec.ts` і рядком у `integration/permissions.db.spec.ts`.
- Час відмітки показується, лише якщо людина відмітилась сама (`serializeCheckIn`): після правки керівника — хто виправив, а не час.
- Робочі дні — пн–пт плюс винятки адміністратора (`Setting` `workdays`, `isWorkday`): у неробочий день немає ні картки, ні нагадувань, ні блоку «Відмітки».
- Довідка: `LATE` → «з інших причин» з приміткою й відсутній на 09:00 (`attendanceRows(…, late)`); без відмітки — «на робочому місці», а вікно довідки попереджає «Не відмітились: N».
- Будь-яка зміна відсутності перечитує й відмітки (`checkInKeys.all`); живий сигнал — `checkin`.
- Людям не кажемо, що це про прихід до 9:00: у текстах відмітки (ключах, не коментарях) 9:00 немає. Перевірка — порожньо:
  `grep -nE '^[a-z_]+:.*9:00' client/src/modules/absences/texts/checkin.yml server/src/modules/notifications/texts/checkin.yml`
  Контроль: `grep -cE '^[a-z_]+:.*9:00' server/src/modules/absences/texts/report.yml` — не нуль (довідка «на 09:00» — для керівника).
