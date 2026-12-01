import { api } from '@/shared/api/client';
import type { ContactFields, DirectoryPerson, Person, ReminderSettings, Role, Unit } from '@/shared/api/types';

/** Користувач в адмінці: з логіном і контактами (ADR-0025) */
export type AdminUser = Person & ContactFields;

export interface UserInput {
  login: string;
  fullName: string;
  position: string;
  role: Role;
  unitId: string | null;
  password?: string;
  isActive?: boolean;
  email?: string;
  workPhone?: string;
  mobilePhone?: string;
}

export interface UnitInput {
  name: string;
  parentId: string | null;
  staffCount: number | null;
}

export type PersonInput = Pick<DirectoryPerson, 'fullName' | 'position' | 'organization'> & { isActive?: boolean };

export const adminKeys = {
  users: ['admin', 'users'] as const,
  directory: ['admin', 'directory'] as const,
};

export const adminApi = {
  users: () => api<AdminUser[]>('/users', { query: { all: '1' } }),
  createUser: (v: UserInput) => api<Person>('/users', { method: 'POST', body: v }),
  updateUser: (id: string, v: Partial<UserInput>) => api<Person>(`/users/${id}`, { method: 'PATCH', body: v }),
  directory: () => api<DirectoryPerson[]>('/directory', { query: { all: '1' } }),
  createPerson: (v: PersonInput) => api<DirectoryPerson>('/directory', { method: 'POST', body: v }),
  updatePerson: (id: string, v: Partial<PersonInput>) => api<DirectoryPerson>(`/directory/${id}`, { method: 'PATCH', body: v }),
  createUnit: (v: UnitInput) => api<Unit>('/units', { method: 'POST', body: v }),
  updateUnit: (id: string, v: Partial<UnitInput>) => api<Unit>(`/units/${id}`, { method: 'PATCH', body: v }),
  removeUnit: (id: string) => api<void>(`/units/${id}`, { method: 'DELETE' }),
  saveSettings: (v: ReminderSettings) => api<ReminderSettings>('/settings', { method: 'PUT', body: v }),
};
