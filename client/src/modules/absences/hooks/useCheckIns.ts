import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { errorText } from '@/shared/api/errors';
import { t } from '@/shared/lib/texts';
import { useToast } from '@/shared/ui';
import { checkInKeys, checkInsApi, type CheckInStatus, type MarkInput } from '../api/checkins.api';

/** Своя відмітка на сьогодні: день рахує сервер (ADR-0031), тож перечитуємо при поверненні у вкладку й раз на 5 хв */
export const useMyCheckIn = () =>
  useQuery({ queryKey: checkInKeys.mine, queryFn: checkInsApi.mine, staleTime: 60_000, refetchInterval: 5 * 60_000 });

export function useMarkCheckIn() {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (v: MarkInput) => checkInsApi.mark(v),
    onSuccess: (mine) => {
      qc.setQueryData(checkInKeys.mine, mine);
      void qc.invalidateQueries({ queryKey: checkInKeys.all });
    },
    onError: (err) => toast(errorText(err)),
  });
}

export const useUnitCheckIns = (day: string, unitId: string | null, enabled: boolean) =>
  useQuery({
    queryKey: checkInKeys.unit(day, unitId ?? ''),
    queryFn: () => checkInsApi.list(day, unitId ?? ''),
    enabled: enabled && !!unitId,
    staleTime: 60_000,
  });

export function useCorrectCheckIn() {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (v: { userId: string; day: string; status: CheckInStatus | null; note: string }) =>
      checkInsApi.correct(v.userId, v.day, { status: v.status, note: v.note }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: checkInKeys.all });
      toast(t('absences.checkin.corrected'));
    },
    onError: (err) => toast(errorText(err)),
  });
}
