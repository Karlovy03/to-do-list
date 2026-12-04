import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/shared/api/client';
import { exportPublic, newKeyPair, unwrapBytes } from '../crypto';

const api = vi.hoisted(() => ({ publicKeys: vi.fn(), create: vi.fn(), rotate: vi.fn(), addMember: vi.fn(), fill: vi.fn() }));
vi.mock('../api/messages.api', () => ({ messagesApi: api }));
const { createConversation, rotate, addMember } = await import('./ops');

const pairs = { me: await newKeyPair(), bondar: await newKeyPair() };
const pub = async (userId: keyof typeof pairs, keyVersion = 1) => ({ userId, keyVersion, publicKey: await exportPublic(pairs[userId].publicKey) });
const conv = { id: 'c1', epoch: 2, members: [{ id: 'me' }, { id: 'bondar' }] } as never;

beforeEach(async () => {
  vi.clearAllMocks();
  api.publicKeys.mockResolvedValue({ keys: [await pub('me'), await pub('bondar')] });
});

describe('операції з ключами розмови', () => {
  it('нова розмова: однаковий ключ епохи загорнуто кожному', async () => {
    api.create.mockResolvedValue({});
    await createConversation('me', ['bondar'], '');
    const { wraps } = api.create.mock.calls[0][0];
    const [a, b] = await Promise.all([unwrapBytes(pairs.me.privateKey, wraps[0]), unwrapBytes(pairs.bondar.privateKey, wraps[1])]);
    expect(a).toEqual(b);
    expect(api.publicKeys).toHaveBeenCalledWith(['me', 'bondar']);
  });
  it('409 wraps_stale — ще раз зі свіжими ключами; інша помилка — одразу', async () => {
    api.create.mockRejectedValueOnce(new ApiError(409, 'wraps_stale')).mockResolvedValue({});
    await createConversation('me', ['bondar'], '');
    expect(api.create).toHaveBeenCalledTimes(2);
    api.create.mockReset().mockRejectedValue(new ApiError(400, 'members'));
    await expect(createConversation('me', ['ghost'], '')).rejects.toMatchObject({ code: 'members' });
    expect(api.create).toHaveBeenCalledTimes(1);
  });
  it('ротація — на наступну епоху; хтось уже зробив — не помилка', async () => {
    await rotate(conv);
    expect(api.rotate.mock.calls[0][1].epoch).toBe(3);
    api.rotate.mockRejectedValue(new ApiError(409, 'epoch_stale'));
    await expect(rotate(conv)).resolves.toBeUndefined();
  });
  it('новому учасникові — ключ нової епохи разом з усіма', async () => {
    await addMember(conv, 'savchuk');
    expect(api.publicKeys).toHaveBeenCalledWith(['me', 'bondar', 'savchuk']);
    expect(api.addMember.mock.calls[0][1]).toMatchObject({ userId: 'savchuk', epoch: 3 });
  });
});
