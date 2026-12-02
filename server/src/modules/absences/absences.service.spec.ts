import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Viewer } from '../access';

const repo = vi.hoisted(() => ({ findById: vi.fn(), overlapping: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn(), inRange: vi.fn() }));
const users = vi.hoisted(() => ({ findById: vi.fn(), findActiveByUnits: vi.fn() }));
const units = vi.hoisted(() => ({ list: vi.fn(), findById: vi.fn() }));
vi.mock('./absences.repository', () => ({ absencesRepository: repo }));
vi.mock('../users', () => ({ usersRepository: users }));
vi.mock('../units', async (orig) => ({ ...(await orig<typeof import('../units')>()), unitsRepository: units }));
vi.mock('../../core/prisma', async (orig) => ({ ...(await orig<typeof import('../../core/prisma')>()), transaction: (fn: (db: object) => unknown) => fn({}) }));
const marks = vi.hoisted(() => ({ inRange: vi.fn() }));
vi.mock('./checkins/checkins.repository', () => ({ checkInsRepository: marks }));
vi.mock('./absences.audit', () => ({ absenceAudit: { created: vi.fn(), changed: vi.fn(), removed: vi.fn(), exported: vi.fn() } }));

const { absencesService: svc } = await import('./absences.service');

// четвер 2026-11-26, 11:00 за Києвом
const NOW = new Date('2026-11-26T09:00:00Z');
const viewer = (id: string, role: Viewer['role'] = 'MEMBER', scope: Viewer['scope'] = new Set(), unitId: string | null = 'analytics') => ({ id, role, scope, unitId, isActive: true }) as Viewer;
const bondar = viewer('bondar');
const lead = viewer('melnyk', 'MANAGER', new Set(['analytics']));
const absence = (over: Record<string, unknown> = {}) => ({
  id: 'a1', userId: 'bondar', kind: 'SICK_LEAVE', createdById: 'bondar', user: { unitId: 'analytics' },
  startDay: new Date('2026-11-25T00:00:00Z'), endDay: new Date('2026-11-28T00:00:00Z'), ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  repo.overlapping.mockResolvedValue(null);
  repo.create.mockImplementation(async (d: object) => d);
  repo.update.mockImplementation(async (_id: string, d: object) => d);
  repo.findById.mockResolvedValue(absence());
});

describe('заведення', () => {
  it('собі: лікарняний на 3 дні з сьогодні', async () => {
    await svc.create(bondar, { kind: 'SICK_LEAVE', startDay: '2026-11-26', endDay: '2026-11-28' }, NOW);
    expect(repo.create).toHaveBeenCalledWith({ userId: 'bondar', kind: 'SICK_LEAVE', startDay: '2026-11-26', endDay: '2026-11-28', createdById: 'bondar' }, {});
  });
  it('виконавець не заводить іншому — 403', async () => {
    users.findById.mockResolvedValue({ id: 'savchuk', unitId: 'analytics', isActive: true });
    await expect(svc.create(bondar, { userId: 'savchuk', kind: 'VACATION', startDay: '2026-12-01', endDay: '2026-12-14' }, NOW)).rejects.toMatchObject({ status: 403 });
  });
  it('накладання з наявною — 409; кінець раніше початку, понад 120 днів, давніше 60 днів — 400', async () => {
    repo.overlapping.mockResolvedValueOnce({ id: 'x' });
    await expect(svc.create(bondar, { kind: 'FAMILY', startDay: '2026-11-27', endDay: '2026-11-27' }, NOW)).rejects.toMatchObject({ status: 409, code: 'absence_overlap' });
    await expect(svc.create(bondar, { kind: 'FAMILY', startDay: '2026-11-27', endDay: '2026-11-26' }, NOW)).rejects.toMatchObject({ status: 400 });
    await expect(svc.create(bondar, { kind: 'VACATION', startDay: '2026-12-01', endDay: '2027-04-01' }, NOW)).rejects.toMatchObject({ code: 'absence_too_long' });
    await expect(svc.create(bondar, { kind: 'SICK_LEAVE', startDay: '2026-09-20', endDay: '2026-09-22' }, NOW)).rejects.toMatchObject({ code: 'absence_too_old' });
  });
});

describe('довгі види: догляд за дитиною й мобілізація', () => {
  it('почались давно й тривають понад 120 днів — можна', async () => {
    await svc.create(bondar, { kind: 'MOBILIZED', startDay: '2024-03-01', endDay: '2027-03-01' }, NOW);
    await svc.create(bondar, { kind: 'CHILD_CARE', startDay: '2025-06-01', endDay: '2028-06-01' }, NOW);
    expect(repo.create).toHaveBeenCalledTimes(2);
  });
  it('кінець далі ніж за три роки — 400; інші види, як і раніше, до 120 днів', async () => {
    await expect(svc.create(bondar, { kind: 'MOBILIZED', startDay: '2026-11-26', endDay: '2030-01-01' }, NOW)).rejects.toMatchObject({ code: 'absence_too_far' });
    await expect(svc.create(bondar, { kind: 'BUSINESS_TRIP', startDay: '2026-12-01', endDay: '2027-04-01' }, NOW)).rejects.toMatchObject({ code: 'absence_too_long' });
    await expect(svc.create(bondar, { kind: 'OTHER', startDay: '2026-09-20', endDay: '2026-09-20' }, NOW)).rejects.toMatchObject({ code: 'absence_too_old' });
  });
  it('зміна виду на короткий перевіряє довжину вже за ним', async () => {
    repo.findById.mockResolvedValue(absence({ kind: 'MOBILIZED', startDay: new Date('2026-01-01T00:00:00Z'), endDay: new Date('2027-01-01T00:00:00Z') }));
    await expect(svc.update(bondar, 'a1', { kind: 'VACATION' }, NOW)).rejects.toMatchObject({ code: 'absence_too_long' });
  });
});

describe('довідка про вихід на роботу', () => {
  const dept = { id: 'analytics', name: 'Відділ аналітики', parentId: null, staffCount: 5 };
  beforeEach(() => {
    units.list.mockResolvedValue([dept]);
    users.findActiveByUnits.mockResolvedValue([{ id: 'bondar', fullName: 'Бондар Андрій', unitId: 'analytics' }]);
    repo.inRange.mockResolvedValue([]);
    marks.inRange.mockResolvedValue([]);
  });
  const q = (from: string, to = from, unitId = 'analytics') => ({ from, to, unitId, mode: 'total' as const });
  it('керівник підрозділу отримує .xlsx з датою в імені; відсутності — лише цього дня', async () => {
    const r = await svc.attendance(lead, q('2026-11-26'));
    expect(r.name).toBe('Довідка про вихід на роботу 26.11.2026.xlsx');
    expect(r.file.subarray(0, 2).toString()).toBe('PK');
    expect(repo.inRange).toHaveBeenCalledWith('2026-11-26', '2026-11-26', ['bondar']);
  });
  it('за період — день за днем: відсутність рахується лише в свої дні; у назві файлу «від–до»', async () => {
    repo.inRange.mockResolvedValue([absence({ kind: 'VACATION', startDay: new Date('2026-11-27T00:00:00Z'), endDay: new Date('2026-11-28T00:00:00Z') })]);
    const days = await svc.attendanceDays(lead, q('2026-11-26', '2026-11-29'));
    expect(days.map((d) => [d.day, d.rows[0].columns[2].count])).toEqual([
      ['2026-11-26', 0],
      ['2026-11-27', 1],
      ['2026-11-28', 1],
      ['2026-11-29', 0],
    ]);
    expect((await svc.attendance(lead, q('2026-11-26', '2026-11-29'))).name).toBe('Довідка про вихід на роботу 26.11.2026–29.11.2026.xlsx');
  });
  it('«запізнююсь» дня — у «з інших причин» з причиною в дужках; інших днів не чіпає', async () => {
    const late = (day: string, note: string) => ({ userId: 'bondar', day: new Date(`${day}T00:00:00Z`), status: 'LATE', note, user: { fullName: 'Бондар Андрій' } });
    marks.inRange.mockResolvedValue([late('2026-11-26', 'транспорт'), late('2026-11-27', '')]);
    const days = await svc.attendanceDays(lead, q('2026-11-26', '2026-11-28'));
    expect(days.map((d) => d.rows[0].columns[5].names)).toEqual([['Бондар Андрій (запізнення: транспорт)'], ['Бондар Андрій (запізнення)'], []]);
  });
  it('виконавець — 403, сусідній керівник — 403, невідомий підрозділ — 404', async () => {
    await expect(svc.attendance(bondar, q('2026-11-26'))).rejects.toMatchObject({ status: 403 });
    const neighbour = viewer('tkachenko', 'MANAGER', new Set(['control']), 'control');
    await expect(svc.attendanceDays(neighbour, q('2026-11-26'))).rejects.toMatchObject({ status: 403 });
    await expect(svc.attendance(lead, q('2026-11-26', '2026-11-26', 'nope'))).rejects.toMatchObject({ status: 404 });
    expect(users.findActiveByUnits).not.toHaveBeenCalled();
  });
});

describe('«Вийшов на службу»', () => {
  it('почалась раніше — кінець учора', async () => {
    await svc.end(bondar, 'a1', NOW);
    expect(repo.update).toHaveBeenCalledWith('a1', { endDay: '2026-11-25' }, {});
  });
  it('почалась сьогодні чи ще попереду — знімається', async () => {
    repo.findById.mockResolvedValue(absence({ startDay: new Date('2026-11-26T00:00:00Z') }));
    expect(await svc.end(bondar, 'a1', NOW)).toBeNull();
    expect(repo.remove).toHaveBeenCalledWith('a1', {});
  });
  it('людина не закінчує заведене керівником; керівник — так', async () => {
    repo.findById.mockResolvedValue(absence({ createdById: 'melnyk' }));
    await expect(svc.end(bondar, 'a1', NOW)).rejects.toMatchObject({ status: 403 });
    await svc.end(lead, 'a1', NOW);
    expect(repo.update).toHaveBeenCalled();
  });
});
