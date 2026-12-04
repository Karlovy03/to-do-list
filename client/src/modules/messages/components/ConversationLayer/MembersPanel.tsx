import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { errorText } from '@/shared/api/errors';
import { useDescribePerson, usePeople } from '@/shared/api/people';
import { shortName } from '@/shared/lib/names';
import { t } from '@/shared/lib/texts';
import { Avatar, Button, FormError, IconButton, Input, PeoplePicker } from '@/shared/ui';
import { messageKeys, messagesApi, type Conversation } from '../../api/messages.api';
import { addMember } from '../../lib/ops';
import css from './ConversationLayer.module.css';

interface Props {
  c: Conversation;
  meId: string;
  /** вийшли самі — шар розмови закривається */
  onLeft: () => void;
}

/** Учасники всередині шару групи (Figma 102б): назву й склад змінює автор, вийти може кожен */
export function MembersPanel({ c, meId, onLeft }: Props) {
  const qc = useQueryClient();
  const people = usePeople();
  const describe = useDescribePerson();
  const author = c.createdById === meId;
  const [title, setTitle] = useState(c.title);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  // автор — першим (Figma 102б)
  const sorted = useMemo(() => [...c.members].sort((a, b) => Number(b.id === c.createdById) - Number(a.id === c.createdById)), [c.members, c.createdById]);
  const candidates = useMemo(() => (people.data ?? []).filter((p) => p.isActive && !c.members.some((m) => m.id === p.id)), [people.data, c.members]);

  const run = async (fn: () => Promise<unknown>, after?: () => void) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      await qc.invalidateQueries({ queryKey: messageKeys.all });
      after?.();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside className={css.members} aria-label={t('messages.chat.members')}>
      <h3 className={css.title}>{t('messages.chat.members_n', { n: c.members.length })}</h3>
      {author && (
        <form className={css.rename} onSubmit={(e) => (e.preventDefault(), void run(() => messagesApi.rename(c.id, title.trim())))}>
          <span className={css.label}>{t('messages.picker.group_title')}</span>
          <Input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
          {title.trim() && title.trim() !== c.title && (
            <Button type="submit" size="s" variant="sky" disabled={busy}>
              {t('messages.chat.rename_save')}
            </Button>
          )}
        </form>
      )}
      {author &&
        (adding ? (
          <div className={css.add}>
            <span className={css.label}>{t('messages.chat.add_title')}</span>
            <PeoplePicker
              people={candidates}
              selected={[]}
              multiple={false}
              describe={describe}
              placeholder={t('messages.picker.search')}
              onChange={([id]) => id && void run(() => addMember(c, id), () => setAdding(false))}
            />
          </div>
        ) : (
          <Button size="s" variant="glass" icon="plus" onClick={() => setAdding(true)}>
            {t('messages.chat.add')}
          </Button>
        ))}
      <ul className={css.memberList}>
        {sorted.map((m) => (
          <li key={m.id} className={css.member}>
            <Avatar person={m} />
            <span className={css.memberBody}>
              <span className={css.memberName}>{shortName(m.fullName)}</span>
              <span className={css.memberPos}>{[m.position, m.id === c.createdById ? t('messages.chat.author') : ''].filter(Boolean).join(' · ')}</span>
            </span>
            {author && m.id !== meId && (
              <IconButton icon="x" label={t('messages.chat.remove', { name: shortName(m.fullName) })} disabled={busy} onClick={() => void run(() => messagesApi.removeMember(c.id, m.id))} />
            )}
          </li>
        ))}
      </ul>
      <FormError>{error}</FormError>
      {leaving && <p className={css.warning}>{t('messages.chat.leave_confirm')}</p>}
      <Button
        variant={leaving ? 'danger' : 'outline'}
        icon="logout"
        block
        className={css.leave}
        disabled={busy}
        onClick={() => (leaving ? void run(() => messagesApi.removeMember(c.id, meId), onLeft) : setLeaving(true))}
      >
        {t('messages.chat.leave')}
      </Button>
    </aside>
  );
}
