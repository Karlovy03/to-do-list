import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { errorText } from '@/shared/api/errors';
import { t } from '@/shared/lib/texts';
import { useToast } from '@/shared/ui';
import { checkInKeys, checkInsApi, type CheckInStatus, type MarkInput, type MyCheckIn } from '../api/checkins.api';

/** Своя відмітка на сьогодні: день рахує сервер (ADR-0031), тож перечитуємо при поверненні у вкладку й раз на 5 хв */
export const useMyCheckIn = () =>
  useQuery({ queryKey: checkInKeys.mine, queryFn: checkInsApi.mine, staleTime: 60_000, refetchInterval: 5 * 60_000 });

export function useMarkCheckIn() {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (v: MarkInput) => checkInsApi.mark(v),
    // оптимістично: чип з'являється одразу, а помилка повертає як було (ADR-0032)
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: checkInKeys.mine });
      const before = qc.getQueryData<MyCheckIn>(checkInKeys.mine);
      if (before) qc.setQueryData<MyCheckIn>(checkInKeys.mine, optimistic(before, v));
      return { before };
    },
    onSuccess: (mine) => {
      qc.setQueryData(checkInKeys.mine, mine);
      void qc.invalidateQueries({ queryKey: checkInKeys.all });
    },
    onError: (err, _v, ctx) => {
      if (ctx?.before) qc.setQueryData(checkInKeys.mine, ctx.before);
      toast(errorText(err));
    },
  });
}

/** Відмітка, якою вона стане після запису: решту (час, хто виправив) уточнить відповідь сервера */
export const optimistic = (before: MyCheckIn, v: MarkInput): MyCheckIn => ({
  ...before,
  checkIn: { userId: before.checkIn?.userId ?? '', status: v.status, note: v.note ?? '', at: new Date().toISOString(), correctedBy: null },
});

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
