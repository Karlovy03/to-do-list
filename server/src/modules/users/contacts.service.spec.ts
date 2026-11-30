import type { User } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { contactsService } from './contacts.service';
import { usersRepository } from './users.repository';

vi.mock('./users.repository', () => ({
  usersRepository: { findById: vi.fn(), update: vi.fn(), setAvatar: vi.fn(), removeAvatar: vi.fn(), getAvatar: vi.fn(), list: vi.fn() },
}));
vi.mock('./avatar.image', () => ({ toAvatar: vi.fn(async () => Buffer.from('webp')) }));

const repo = vi.mocked(usersRepository);
const user = (id: string, role: User['role'] = 'MEMBER') => ({ id, role, unitId: 'a' }) as User;

beforeEach(() => {
  vi.clearAllMocks();
  repo.findById.mockResolvedValue(user('t'));
});

describe('зміна контактів', () => {
  it('людина змінює свої', async () => {
    await contactsService.update(user('t'), 't', { workPhone: '25-14' });
    expect(repo.update).toHaveBeenCalledWith('t', { workPhone: '25-14' });
  });
  it('адміністратор змінює будь-чиї', async () => {
    await contactsService.update(user('adm', 'ADMIN'), 't', { email: 'a@b.ua' });
    expect(repo.update).toHaveBeenCalledOnce();
  });
  it('колега, керівник і директор — 403, нічого не пишеться', async () => {
    for (const role of ['MEMBER', 'MANAGER', 'DIRECTOR'] as const) {
      await expect(contactsService.update(user('x', role), 't', { email: 'a@b.ua' })).rejects.toMatchObject({ status: 403 });
      await expect(contactsService.setAvatar(user('x', role), 't', Buffer.from('x'))).rejects.toMatchObject({ status: 403 });
      await expect(contactsService.removeAvatar(user('x', role), 't')).rejects.toMatchObject({ status: 403 });
    }
    expect(repo.update).not.toHaveBeenCalled();
    expect(repo.setAvatar).not.toHaveBeenCalled();
    expect(repo.removeAvatar).not.toHaveBeenCalled();
  });
  it('неіснуюча людина — 404', async () => {
    repo.findById.mockResolvedValue(null);
    await expect(contactsService.update(user('adm', 'ADMIN'), 'none', {})).rejects.toMatchObject({ status: 404 });
  });
});

describe('фото', () => {
  it('зберігається вже перекодоване', async () => {
    await contactsService.setAvatar(user('t'), 't', Buffer.from('raw'));
    expect(repo.setAvatar).toHaveBeenCalledWith('t', Buffer.from('webp'));
  });
  it('немає фото — 404', async () => {
    repo.getAvatar.mockResolvedValue(null);
    await expect(contactsService.avatar('t')).rejects.toMatchObject({ status: 404 });
  });
});
