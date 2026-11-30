import { useMutation, useQueryClient } from '@tanstack/react-query';
import { authKeys } from '@/modules/auth';
import { peopleKeys } from '@/shared/api/people';
import type { Me } from '@/shared/api/types';
import { profileApi } from '../api/settings.api';

/** Пошта, телефони й фото (ADR-0025): після збереження — свіжий профіль і свіжі «Контакти» */
function useMeMutation<A>(fn: (arg: A) => Promise<Me>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (fresh) => {
      qc.setQueryData<Me>(authKeys.me, fresh);
      void qc.invalidateQueries({ queryKey: peopleKeys.contacts });
    },
  });
}

export const useSaveContacts = () => useMeMutation(profileApi.contacts);
export const useSetAvatar = () => useMeMutation(profileApi.avatar);
export const useRemoveAvatar = () => useMeMutation(() => profileApi.removeAvatar());
