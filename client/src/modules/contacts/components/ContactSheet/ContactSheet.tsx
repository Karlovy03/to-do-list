import { useSession } from '@/modules/auth';
import { useStartChat } from '@/modules/messages';
import { useUnits } from '@/shared/api/people';
import { unitPath } from '@/shared/lib/units';
import { t } from '@/shared/lib/texts';
import { Avatar, Button, Icon, IconButton, Sheet, useToast, type IconName } from '@/shared/ui';
import type { Contact } from '../../api/contacts.api';
import { call, callNumber, write } from '../../lib/actions';
import css from './ContactSheet.module.css';

function Line({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  const toast = useToast();
  const copy = () => void navigator.clipboard?.writeText(value).then(() => toast(t('contacts.card.copied')));
  return (
    <div className={css.line}>
      <Icon name={icon} size={20} />
      <span className={css.lineText}>
        <small>{label}</small>
        <span>{value}</span>
      </span>
      <IconButton icon="copy" label={t('contacts.card.copy', { what: label })} onClick={copy} />
    </div>
  );
}

/** Картка колеги (Figma 59, 106): фото, посада, підрозділ, телефони й пошта; «Написати» — захищена розмова, дзвінок і лист — програмами телефона */
export function ContactSheet({ c, onClose }: { c: Contact; onClose: () => void }) {
  const units = useUnits();
  const { me } = useSession();
  const startChat = useStartChat(me?.id ?? '');
  const canChat = !!me && me.id !== c.id && c.isActive;
  const number = callNumber(c);
  const lines: [IconName, string, string][] = [
    ['call', t('shared.contacts.work_phone'), c.workPhone],
    ['phone', t('shared.contacts.mobile_phone'), c.mobilePhone ?? ''],
    ['mail', t('shared.contacts.email'), c.email],
  ];
  const shown = lines.filter(([, , v]) => v);
  return (
    <Sheet
      title={c.fullName}
      onClose={onClose}
      footer={
        (number || c.email || canChat) && (
          <div className={css.footer}>
            {canChat && <Button size="l" icon="message" block onClick={() => void startChat(c.id)}>{t('contacts.card.message')}</Button>}
            {c.email && <Button size="l" icon="mail" block onClick={() => write(c.email)}>{t('contacts.card.write')}</Button>}
            {number && <Button variant="primary" size="l" icon="call" block onClick={() => call(number)}>{t('contacts.card.call')}</Button>}
          </div>
        )
      }
    >
      <div className={css.who}>
        <Avatar person={c} size="xxl" />
        {c.position && <b>{c.position}</b>}
        {c.unitId && <small>{unitPath(c.unitId, units.data ?? [], ' · ')}</small>}
      </div>
      {shown.length > 0 && (
        <div className={css.lines}>
          {shown.map(([icon, label, value]) => <Line key={label} icon={icon} label={label} value={value} />)}
        </div>
      )}
    </Sheet>
  );
}
