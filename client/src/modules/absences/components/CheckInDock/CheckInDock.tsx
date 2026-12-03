import { useState, type ReactNode } from 'react';
import type { Me } from '@/shared/api/types';
import { HeaderToolsProvider } from '@/shared/ui';
import type { CheckInStatus } from '../../api/checkins.api';
import { useMarkCheckIn, useMyCheckIn } from '../../hooks/useCheckIns';
import { CheckInChip } from '../CheckInChip/CheckInChip';
import { CheckInPanel } from '../CheckInPanel/CheckInPanel';
import { OtherSheet } from '../OtherSheet/OtherSheet';

interface Props {
  me: Me;
  /** на телефоні в картці завдання чи заходу відмітка не висить — там панель дій */
  float: boolean;
  /** решта інструментів шапки поруч із чипом (дзвіночок) */
  tools?: ReactNode;
  children: ReactNode;
}

/**
 * Відмітка присутності в оболонці (ADR-0031, ADR-0034): зранку — плаваюча панель «Де ви сьогодні?»,
 * після відмітки — чип «На роботі» в шапці кожної сторінки. Запис оптимістичний, помилка повертає панель.
 */
export function CheckInDock({ me, float, tools, children }: Props) {
  const mine = useMyCheckIn();
  const mark = useMarkCheckIn();
  const [editing, setEditing] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [other, setOther] = useState(false);
  const data = mine.data;
  const relevant = !!data && !data.absent && (data.required || !!data.checkIn);
  const pending = relevant && !data?.checkIn;
  const status = data?.checkIn?.status;

  const onMark = (s: CheckInStatus, note: string) => {
    setLeaving(true);
    mark.mutate({ status: s, note }, { onError: () => setLeaving(false) });
  };
  const chip = relevant && status ? <CheckInChip status={status} onEdit={() => setEditing(true)} /> : null;
  const all = chip || tools ? <>{chip}{tools}</> : null;
  const showPanel = float && relevant && (pending || editing || leaving);

  return (
    <HeaderToolsProvider tools={all}>
      {children}
      {showPanel && (
        <CheckInPanel
          editing={editing && !pending}
          leaving={leaving}
          busy={mark.isPending}
          onMark={onMark}
          onOther={() => setOther(true)}
          onClose={() => setEditing(false)}
          onLeft={() => {
            setLeaving(false);
            setEditing(false);
          }}
        />
      )}
      {other && <OtherSheet me={me} onClose={() => setOther(false)} />}
    </HeaderToolsProvider>
  );
}
