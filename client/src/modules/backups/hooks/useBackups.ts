import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { backupKeys, backupsApi } from '../api/backups.api';

export const useBackups = () => useQuery({ queryKey: backupKeys.all, queryFn: backupsApi.list });

export function useCreateBackup() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: backupsApi.create, onSuccess: () => qc.invalidateQueries({ queryKey: backupKeys.all }) });
}

export function useUploadBackup() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: backupsApi.upload, onSuccess: () => qc.invalidateQueries({ queryKey: backupKeys.all }) });
}

export const useRestoreBackup = () => useMutation({ mutationFn: ({ name, confirm }: { name: string; confirm: string }) => backupsApi.restore(name, confirm) });
