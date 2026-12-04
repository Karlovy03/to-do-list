import type { ConversationKey, DeviceLink, Message, MessageDevice } from '@prisma/client';
import type { ConversationFull } from './messages.repository';

export const serializeMessage = (m: Message) => ({
  id: m.id,
  senderId: m.senderId,
  kind: m.kind,
  epoch: m.epoch,
  iv: m.iv,
  body: m.body,
  targetId: m.targetId,
  createdAt: m.createdAt.toISOString(),
});
export type MessageDto = ReturnType<typeof serializeMessage>;

export const serializeKey = (k: ConversationKey) => ({ epoch: k.epoch, keyVersion: k.keyVersion, ephPub: k.ephPub, iv: k.iv, ct: k.ct });

/** Учасникам — склад без тих, хто вийшов; своя позначка «прочитано» й «без звуку» — окремо */
export function serializeConversation(c: ConversationFull, viewerId: string, extra: { unread: number; last: Message | null }) {
  const me = c.members.find((m) => m.userId === viewerId && !m.leftAt);
  return {
    id: c.id,
    kind: c.kind,
    title: c.title,
    createdById: c.createdById,
    epoch: c.epoch,
    needsRotation: c.needsRotation,
    lastMessageAt: c.lastMessageAt.toISOString(),
    members: c.members
      .filter((m) => !m.leftAt)
      .map((m) => ({
        id: m.user.id,
        fullName: m.user.fullName,
        position: m.user.position,
        // версія фото — як у колег (ADR-0025)
        avatar: m.user.avatarAt ? m.user.avatarAt.getTime().toString(36) : null,
        isActive: m.user.isActive,
        // «прочитано» під своїми повідомленнями — лише учасникам розмови
        readAt: m.lastReadAt.toISOString(),
      })),
    me: { joinedEpoch: me?.joinedEpoch ?? c.epoch, muted: me?.muted ?? false, lastReadAt: (me?.lastReadAt ?? c.createdAt).toISOString() },
    unread: extra.unread,
    last: extra.last ? serializeMessage(extra.last) : null,
  };
}
export type ConversationDto = ReturnType<typeof serializeConversation>;

export const serializeDevice = (d: MessageDevice) => ({ id: d.id, label: d.label, createdAt: d.createdAt.toISOString(), lastSeenAt: d.lastSeenAt.toISOString() });

export const serializeLink = (l: DeviceLink) => ({
  id: l.id,
  label: l.label,
  status: l.status,
  commit: l.commit,
  oldPub: l.oldPub,
  newPub: l.newPub,
  sealed: l.sealed,
  createdAt: l.createdAt.toISOString(),
});
