import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { errorText } from '@/shared/api/errors';
import { useDescribePerson, usePeople } from '@/shared/api/people';
import { t } from '@/shared/lib/texts';
import { Button, FormError, Input, PeoplePicker } from '@/shared/ui';
import { messageKeys } from '../../api/messages.api';
import { createConversation } from '../../lib/ops';
import css from './NewConversation.module.css';

const MAX_TITLE = 80;

/**
 * Нова розмова чи група в тій самій панелі (Figma 101, 105): одна людина — розмова двох, кілька — група з назвою.
 * Окремого вікна «що створити» немає — вибір людей і є відповідь.
 */
export function NewConversation({ meId, onCancel, onOpen }: { meId: string; onCancel: () => void; onOpen: (id: string) => void }) {
  const people = usePeople();
  const describe = useDescribePerson();
  const qc = useQueryClient();
  const [ids, setIds] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const colleagues = useMemo(() => (people.data ?? []).filter((p) => p.isActive && p.id !== meId), [people.data, meId]);
  const group = ids.length > 1;

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const r = await createConversation(meId, ids, group ? title.trim() : '');
      await qc.invalidateQueries({ queryKey: messageKeys.list });
      onOpen(r.conversation.id);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <div className={css.root}>
      <div className={css.head}>
        <h2 className={css.title}>{t('messages.picker.title')}</h2>
        <p className={css.hint}>{t('messages.picker.hint')}</p>
      </div>
      {group && (
        <label className={css.name}>
          <span className={css.label}>{t('messages.picker.group_title')}</span>
          <Input value={title} maxLength={MAX_TITLE} onChange={(e) => setTitle(e.target.value)} placeholder={t('messages.picker.group_title_placeholder')} autoFocus />
        </label>
      )}
      <div className={css.picker}>
        <PeoplePicker people={colleagues} selected={ids} onChange={setIds} placeholder={t('messages.picker.search')} describe={describe} />
      </div>
      <FormError>{error}</FormError>
      <div className={css.actions}>
        <Button onClick={onCancel}>{t('messages.picker.cancel')}</Button>
        <Button variant="primary" disabled={!ids.length || (group && !title.trim()) || busy} onClick={() => void submit()}>
          {group ? t('messages.picker.create_group', { n: ids.length + 1 }) : t('messages.picker.open_chat')}
        </Button>
      </div>
    </div>
  );
}
