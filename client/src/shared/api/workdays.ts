import { useQuery } from '@tanstack/react-query';
import { api } from './client';

/** Винятки робочих днів для відмітки (ADR-0031): on — робочий вихідний, off — неробочий будній */
export interface Workdays {
  on: string[];
  off: string[];
}

export const workdaysKey = ['workdays'] as const;

export const workdaysApi = {
  get: () => api<Workdays>('/checkins/workdays'),
  save: (w: Workdays) => api<Workdays>('/checkins/workdays', { method: 'PUT', body: w }),
};

export const useWorkdays = () => useQuery({ queryKey: workdaysKey, queryFn: workdaysApi.get });
