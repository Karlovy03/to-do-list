import { api } from '@/shared/api/client';
import type { Backup, Wrapped } from '../crypto';

export type ConversationKind = 'DIRECT' | 'GROUP';
export type MessageKind = 'TEXT' | 'MEMBER_ADDED' | 'MEMBER_REMOVED' | 'MEMBER_LEFT' | 'RENAMED' | 'CREATED';

export interface Device {
  id: string;
  label: string;
  createdAt: string;
  lastSeenAt: string;
}
export interface MessagesMe {
  key: { publicKey: string; keyVersion: number; hasBackup: boolean; backupAt: string | null } | null;
  devices: Device[];
  deviceKnown: boolean;
  notifyMessages: boolean;
}
export interface Member {
  id: string;
  fullName: string;
  position: string;
  avatar: string | null;
  isActive: boolean;
  readAt: string;
}
export interface MessageRow {
  id: string;
  senderId: string;
  kind: MessageKind;
  epoch: number;
  iv: string;
  body: string;
  targetId: string | null;
  createdAt: string;
}
export interface Conversation {
  id: string;
  kind: ConversationKind;
  title: string;
  createdById: string;
  epoch: number;
  needsRotation: boolean;
  lastMessageAt: string;
  members: Member[];
  me: { joinedEpoch: number; muted: boolean; lastReadAt: string };
  unread: number;
  last: MessageRow | null;
}
export interface EpochKey extends Wrapped {
  epoch: number;
  keyVersion: number;
}
export interface PublicKey {
  userId: string;
  publicKey: string;
  keyVersion: number;
}
export interface Wrap extends Wrapped {
  userId: string;
  keyVersion: number;
}
export type LinkStatus = 'WAITING' | 'OFFERED' | 'REVEALED' | 'SEALED' | 'REJECTED';
export interface DeviceLink {
  id: string;
  label: string;
  status: LinkStatus;
  commit: string;
  oldPub: string | null;
  newPub: string | null;
  sealed: Wrapped | null;
  createdAt: string;
}
export interface BackupResponse {
  backup: Backup;
  keyVersion: number;
  previous: { keyVersion: number; publicKey: string; backup: Backup }[];
}

export const messageKeys = {
  all: ['messages'] as const,
  me: ['messages', 'me'] as const,
  list: ['messages', 'list'] as const,
  links: ['messages', 'links'] as const,
  conversation: (id: string) => ['messages', 'conversation', id] as const,
  page: (id: string) => ['messages', 'page', id] as const,
};

const c = (id: string) => `/messages/conversations/${encodeURIComponent(id)}`;
const l = (id: string) => `/messages/links/${encodeURIComponent(id)}`;

/** Сервер бачить лише шифр і відкриті ключі (ADR-0036) */
export const messagesApi = {
  me: (device?: string) => api<MessagesMe>('/messages/me', { query: { device } }),
  setup: (body: { publicKey: string; backup: Backup; label: string; reset?: boolean }) => api<{ device: Device }>('/messages/key', { method: 'POST', body }),
  backup: () => api<BackupResponse>('/messages/key/backup'),
  setBackup: (backup: Backup) => api<void>('/messages/key/backup', { method: 'PUT', body: { backup } }),
  publicKeys: (ids: string[]) => api<{ keys: PublicKey[] }>('/messages/keys', { query: { ids: ids.join(',') } }),
  addDevice: (label: string) => api<{ device: Device }>('/messages/devices', { method: 'POST', body: { label } }),
  removeDevice: (id: string) => api<void>(`/messages/devices/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  setNotify: (notifyMessages: boolean) => api<{ notifyMessages: boolean }>('/messages/notify', { method: 'PUT', body: { notifyMessages } }),

  openLinks: () => api<{ links: DeviceLink[] }>('/messages/links'),
  createLink: (label: string, commit: string) => api<{ link: DeviceLink }>('/messages/links', { method: 'POST', body: { label, commit } }),
  link: (id: string) => api<{ link: DeviceLink }>(l(id)),
  offer: (id: string, oldPub: string) => api<{ link: DeviceLink }>(`${l(id)}/offer`, { method: 'POST', body: { oldPub } }),
  reveal: (id: string, newPub: string) => api<{ link: DeviceLink }>(`${l(id)}/reveal`, { method: 'POST', body: { newPub } }),
  seal: (id: string, sealed: Wrapped) => api<{ link: DeviceLink }>(`${l(id)}/seal`, { method: 'POST', body: { sealed } }),
  reject: (id: string) => api<{ link: DeviceLink }>(`${l(id)}/reject`, { method: 'POST' }),

  list: () => api<{ conversations: Conversation[] }>('/messages/conversations'),
  get: (id: string) => api<{ conversation: Conversation; keys: EpochKey[]; missing: PublicKey[] }>(c(id)),
  create: (body: { memberIds: string[]; title: string; wraps: Wrap[] }) =>
    api<{ conversation: Conversation; created: boolean }>('/messages/conversations', { method: 'POST', body }),
  rename: (id: string, title: string) => api<void>(c(id), { method: 'PATCH', body: { title } }),
  setState: (id: string, body: { muted?: boolean; read?: true }) => api<void>(`${c(id)}/me`, { method: 'PUT', body }),
  addMember: (id: string, body: { userId: string; epoch: number; wraps: Wrap[] }) => api<void>(`${c(id)}/members`, { method: 'POST', body }),
  removeMember: (id: string, userId: string) => api<void>(`${c(id)}/members/${encodeURIComponent(userId)}`, { method: 'DELETE' }),
  page: (id: string, before?: string) => api<{ messages: MessageRow[]; hasMore: boolean }>(`${c(id)}/messages`, { query: { before } }),
  send: (id: string, body: { epoch: number; iv: string; body: string }) => api<{ message: MessageRow }>(`${c(id)}/messages`, { method: 'POST', body }),
  rotate: (id: string, body: { epoch: number; wraps: Wrap[] }) => api<void>(`${c(id)}/rotate`, { method: 'POST', body }),
  fill: (id: string, body: { epoch: number; wraps: Wrap[] }) => api<void>(`${c(id)}/fill`, { method: 'POST', body }),
};
