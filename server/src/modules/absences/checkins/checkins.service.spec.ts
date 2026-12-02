import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@prisma/client';
import type { Viewer } from '../../access';

const repo = vi.hoisted(() => ({ find: vi.fn(), inRange: vi.fn(), save: vi.fn(), remove: vi.fn(), workdays: vi.fn(), saveWorkdays: vi.fn() }));
const absences = vi.hoisted(() => ({ absentOn: vi.fn() }));
const users = vi.hoisted(() => ({ findById: vi.fn(), findActiveByUnits: vi.fn() }));
const units = vi.hoisted(() => ({ list: vi.fn() }));
const audit = vi.hoisted(() => ({ corrected: vi.fn(), workdays: vi.fn() }));
const live = vi.hoisted(() => ({ announce: vi.fn() }));
vi.mock('./checkins.repository', () => ({ checkInsRepository: repo }));
vi.mock('../absences.repository', () => ({ absencesRepository: absences }));
vi.mock('../../users', () => ({ usersRepository: users }));
vi.mock('../../units', async (orig) => ({ ...(await orig<typeof import('../../units')>()), unitsRepository: units }));
vi.mock('./checkins.audit', () => ({ checkInAudit: audit }));
vi.mock('../../live', () => live);
vi.mock('../../../core/prisma', async (orig) => ({ ...(await orig<typeof import('../../../core/prisma')>()), transaction: (fn: (db: object) => unknown) => fn({}) }));

const { checkInsService: svc } = await import('./checkins.service');

// середа 2026-12-02, 08:47 за Києвом (UTC+2)
const NOW = new Date('2026-12-02T06:47:00Z');
const person = (id: string, role: Viewer['role'] = 'MEMBER', scope: Viewer['scope'] = new Set(), unitId: string | null = 'analytics') =>
  ({ id, role, scope, unitId, isActive: true, fullName: id }) as Viewer;
const bondar = person('bondar');
const lead = person('melnyk', 'MANAGER', new Set(['analytics']));
const neighbour = person('tkachenko', 'MANAGER', new Set(['control']), 'control');
const mark = (over: Record<string, unknown> = {}) => ({
  userId: 'bondar', day: new Date('2026-12-02T00:00:00Z'), status: 'AT_WORK', note: '', at: NOW, setById: 'bondar', user: bondar, setBy: bondar, ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  repo.workdays.mockResolvedValue(undefined);
  repo.find.mockResolvedValue(null);
  absences.absentOn.mockResolvedValue(new Set());
  users.findById.mockImplementation(async (id: string) => (id === 'bondar' ? bondar : null));
});

describe('своя відмітка', () => {
  it('день і час бере сервер; причину зберігає лише для «запізнююсь»', async () => {
    await svc.mark(bondar as User, { status: 'AT_WORK', note: 'зайве' }, NOW);
    expect(repo.save).toHaveBeenCalledWith('bondar', '2026-12-02', { status: 'AT_WORK', note: '', setById: 'bondar', at: NOW });
    await svc.mark(bondar as User, { status: 'LATE', note: 'транспорт' }, NOW);
    expect(repo.save).toHaveBeenLastCalledWith('bondar', '2026-12-02', { status: 'LATE', note: 'транспорт', setById: 'bondar', at: NOW });
  });
  it('день за Києвом: 23:30 UTC — це вже наступний день', async () => {
    await svc.mark(bondar as User, { status: 'AT_WORK', note: '' }, new Date('2026-12-02T22:30:00Z'));
    expect(repo.save.mock.calls[0][1]).toBe('2026-12-03');
  });
  it('відсутній сьогодні не відмічається — 409, нічого не зберігається', async () => {
    absences.absentOn.mockResolvedValue(new Set(['bondar']));
    await expect(svc.mark(bondar as User, { status: 'AT_WORK', note: '' }, NOW)).rejects.toMatchObject({ status: 409 });
    expect(repo.save).not.toHaveBeenCalled();
    expect(live.announce).not.toHaveBeenCalled();
  });
  it('картка потрібна в робочий день людині з підрозділом, яка не відсутня', async () => {
    expect((await svc.mine(bondar as User, NOW)).required).toBe(true);
    expect((await svc.mine({ ...bondar, unitId: null } as User, NOW)).required).toBe(false);
    // субота
    expect((await svc.mine(bondar as User, new Date('2026-12-05T06:47:00Z'))).required).toBe(false);
    repo.workdays.mockResolvedValue({ on: ['2026-12-05'], off: [] });
    expect((await svc.mine(bondar as User, new Date('2026-12-05T06:47:00Z'))).required).toBe(true);
  });
  it('сигнал — самій людині й тим, хто керує її підрозділом; сусідньому керівнику — ні', async () => {
    await svc.mark(bondar as User, { status: 'AT_WORK', note: '' }, NOW);
    const [signal, audience] = live.announce.mock.calls[0] as [object, (v: Viewer) => boolean];
    expect(signal).toEqual({ t: 'checkin', id: 'bondar' });
    expect([bondar, lead, neighbour, person('ivan')].map(audience)).toEqual([true, true, false, false]);
  });
});

describe('відмітки підрозділу', () => {
  beforeEach(() => {
    units.list.mockResolvedValue([{ id: 'analytics', parentId: null }, { id: 'control', parentId: null }]);
    users.findActiveByUnits.mockResolvedValue([bondar]);
    repo.inRange.mockResolvedValue([mark(), mark({ userId: 'ivan', setById: 'melnyk', setBy: lead, status: 'LATE', note: 'лікар' })]);
  });
  it('керівник бачить час своєї відмітки людини, а правку — без часу, з ім’ям того, хто виправив', async () => {
    const r = await svc.list(lead, { day: '2026-12-02', unitId: 'analytics' });
    expect(r.checkIns).toEqual([
      { userId: 'bondar', status: 'AT_WORK', note: '', at: NOW.toISOString(), correctedBy: null },
      { userId: 'ivan', status: 'LATE', note: 'лікар', at: null, correctedBy: 'melnyk' },
    ]);
  });
  it('виконавець і сусідній керівник — 403; невідомий підрозділ — 404', async () => {
    await expect(svc.list(bondar, { day: '2026-12-02', unitId: 'analytics' })).rejects.toMatchObject({ status: 403 });
    await expect(svc.list(neighbour, { day: '2026-12-02', unitId: 'analytics' })).rejects.toMatchObject({ status: 403 });
    await expect(svc.list(lead, { day: '2026-12-02', unitId: 'nope' })).rejects.toMatchObject({ status: 404 });
    expect(users.findActiveByUnits).not.toHaveBeenCalled();
  });
});

describe('правка керівника', () => {
  it('керівник ставить відмітку підлеглому й пише журнал дій', async () => {
    repo.find.mockResolvedValueOnce(null).mockResolvedValueOnce(mark({ setById: 'melnyk', setBy: lead }));
    const r = await svc.correct(lead, 'bondar', '2026-12-02', { status: 'AT_WORK', note: '' }, NOW);
    expect(repo.save).toHaveBeenCalledWith('bondar', '2026-12-02', { status: 'AT_WORK', note: '', setById: 'melnyk', at: NOW }, {});
    expect(audit.corrected).toHaveBeenCalledWith(lead, bondar, '2026-12-02', null, { status: 'AT_WORK', note: '' }, {});
    expect(r).toMatchObject({ at: null, correctedBy: 'melnyk' });
  });
  it('null знімає відмітку', async () => {
    repo.find.mockResolvedValueOnce(mark()).mockResolvedValueOnce(null);
    expect(await svc.correct(lead, 'bondar', '2026-12-01', { status: null, note: '' }, NOW)).toBeNull();
    expect(repo.remove).toHaveBeenCalledWith('bondar', '2026-12-01', {});
    expect(audit.corrected).toHaveBeenCalledWith(lead, bondar, '2026-12-01', { status: 'AT_WORK', note: '' }, null, {});
  });
  it('сусідній керівник і сам виконавець — 403; невідома людина — 404; нічого не змінюється', async () => {
    await expect(svc.correct(neighbour, 'bondar', '2026-12-02', { status: 'AT_WORK', note: '' }, NOW)).rejects.toMatchObject({ status: 403 });
    await expect(svc.correct(bondar, 'bondar', '2026-12-02', { status: 'AT_WORK', note: '' }, NOW)).rejects.toMatchObject({ status: 403 });
    await expect(svc.correct(lead, 'ghost', '2026-12-02', { status: 'AT_WORK', note: '' }, NOW)).rejects.toMatchObject({ status: 404 });
    expect(repo.save).not.toHaveBeenCalled();
    expect(audit.corrected).not.toHaveBeenCalled();
  });
  it('майбутній день — 400; відсутній того дня — 409', async () => {
    await expect(svc.correct(lead, 'bondar', '2026-12-03', { status: 'AT_WORK', note: '' }, NOW)).rejects.toMatchObject({ status: 400 });
    absences.absentOn.mockResolvedValue(new Set(['bondar']));
    await expect(svc.correct(lead, 'bondar', '2026-12-02', { status: 'AT_WORK', note: '' }, NOW)).rejects.toMatchObject({ status: 409 });
    expect(repo.save).not.toHaveBeenCalled();
  });
});

describe('робочі дні', () => {
  it('зберігає лише адміністратор; повтори прибираються', async () => {
    const admin = person('admin', 'ADMIN', 'all');
    expect(await svc.saveWorkdays(admin, { on: ['2026-12-13', '2026-12-12', '2026-12-13'], off: [] })).toEqual({ on: ['2026-12-12', '2026-12-13'], off: [] });
    expect(audit.workdays).toHaveBeenCalled();
    await expect(svc.saveWorkdays(person('dir', 'DIRECTOR', 'all'), { on: [], off: [] })).rejects.toMatchObject({ status: 403 });
  });
});
