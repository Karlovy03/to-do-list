import type { Absence, AbsenceKind, Me } from '@/shared/api/types';
import { useCreateAbsence } from '../../hooks/useAbsenceActions';
import { AbsenceForm } from './AbsenceForm';

/** Нова відсутність — для «Створити», «Мої відсутності» й «В строю» */
interface Props {
  me: Me;
  active?: boolean;
  preset?: { kind?: AbsenceKind; personId?: string };
  onCreated: (a: Absence) => void;
}

export function NewAbsenceForm({ me, active, preset, onCreated }: Props) {
  const create = useCreateAbsence();
  return <AbsenceForm me={me} active={active} preset={preset} busy={create.isPending} onSubmit={(input) => create.mutate(input, { onSuccess: onCreated })} />;
}
