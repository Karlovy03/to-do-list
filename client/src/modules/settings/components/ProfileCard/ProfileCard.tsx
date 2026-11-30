import { useState } from 'react';
import type { Me } from '@/shared/api/types';
import { useUnits } from '@/shared/api/people';
import { unitPath } from '@/shared/lib/units';
import { t } from '@/shared/lib/texts';
import { Avatar, Button, Card, Icon, type IconName } from '@/shared/ui';
import { ProfileSheet } from '../ProfileSheet/ProfileSheet';
import css from './ProfileCard.module.css';

function Line({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <div className={css.line}>
      <Icon name={icon} size={20} />
      <div className={css.lineText}>
        <small>{label}</small>
        <span className={value ? undefined : css.empty}>{value || t('shared.contacts.not_set')}</span>
      </div>
    </div>
  );
}

/** Картка профілю — перша на «Ще / Налаштування» (Figma 56) */
export function ProfileCard({ me }: { me: Me }) {
  const units = useUnits();
  const [editing, setEditing] = useState(false);
  return (
    <>
      <Card>
        <div className={css.head}>
          <Avatar person={me} size="xl" />
          <div className={css.who}>
            <b>{me.fullName}</b>
            {me.position && <span>{me.position}</span>}
            {me.unitId && <small>{unitPath(me.unitId, units.data ?? [])}</small>}
          </div>
        </div>
        <hr className={css.rule} />
        <Line icon="mail" label={t('shared.contacts.email')} value={me.email} />
        <Line icon="call" label={t('shared.contacts.work_phone')} value={me.workPhone} />
        {me.mobilePhone && <Line icon="phone" label={t('shared.contacts.mobile_phone')} value={me.mobilePhone} />}
        <Button icon="edit" block onClick={() => setEditing(true)}>
          {t('settings.me.edit')}
        </Button>
      </Card>
      {editing && <ProfileSheet me={me} onClose={() => setEditing(false)} />}
    </>
  );
}
