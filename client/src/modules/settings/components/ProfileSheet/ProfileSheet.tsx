import { useState } from 'react';
import type { ContactFields, Me, MobileVisibility } from '@/shared/api/types';
import { errorText } from '@/shared/api/errors';
import { useUnits } from '@/shared/api/people';
import { checkContacts, trimContacts, type ContactErrors } from '@/shared/lib/contacts';
import { unitPath } from '@/shared/lib/units';
import { t } from '@/shared/lib/texts';
import { Button, Chip, Chips, Field, FieldGroup, FormError, Input, Sheet, useToast } from '@/shared/ui';
import { useSaveContacts } from '../../hooks/useContacts';
import { PhotoEditor } from './PhotoEditor';
import css from './ProfileSheet.module.css';

const VISIBILITY: MobileVisibility[] = ['ALL', 'UNIT'];

/** «Змінити профіль» (Figma 57): фото, пошта, телефони; ПІБ, посада й підрозділ — лише адміністратор */
export function ProfileSheet({ me, onClose }: { me: Me; onClose: () => void }) {
  const units = useUnits();
  const save = useSaveContacts();
  const toast = useToast();
  const [v, setV] = useState<ContactFields>({ email: me.email, workPhone: me.workPhone, mobilePhone: me.mobilePhone });
  const [visibility, setVisibility] = useState<MobileVisibility>(me.mobileVisibility);
  const [errors, setErrors] = useState<ContactErrors>({});
  const set = (patch: Partial<ContactFields>) => setV((x) => ({ ...x, ...patch }));
  const err = (f: keyof ContactFields) => (errors[f] ? t(errors[f]) : null);
  const submit = () => {
    const found = checkContacts(v);
    setErrors(found);
    if (Object.keys(found).length) return;
    save.mutate({ ...trimContacts(v), mobileVisibility: visibility }, {
      onSuccess: () => {
        toast(t('settings.me.saved'));
        onClose();
      },
    });
  };
  const place = [me.position, unitPath(me.unitId, units.data ?? [])].filter(Boolean).join(' · ');

  return (
    <Sheet
      title={t('settings.me.edit')}
      onClose={onClose}
      footer={
        <Button variant="primary" size="l" block disabled={save.isPending} onClick={submit}>
          {t('app.common.save')}
        </Button>
      }
    >
      <PhotoEditor me={me} />
      <div className={css.fixed}>
        <b>{me.fullName}</b>
        {place && <span>{place}</span>}
        <small>{t('settings.me.admin_note')}</small>
      </div>
      <Field label={t('shared.contacts.email')} error={err('email')}>
        <Input type="email" inputMode="email" autoComplete="email" maxLength={120} value={v.email} onChange={(e) => set({ email: e.target.value })} />
      </Field>
      <Field label={t('shared.contacts.work_phone')} hint={t('shared.contacts.work_phone_hint')} error={err('workPhone')}>
        <Input inputMode="tel" maxLength={12} placeholder="00-00" value={v.workPhone} onChange={(e) => set({ workPhone: e.target.value })} />
      </Field>
      <Field label={t('shared.contacts.mobile_optional')} error={err('mobilePhone')}>
        <Input type="tel" inputMode="tel" autoComplete="tel" maxLength={30} value={v.mobilePhone} onChange={(e) => set({ mobilePhone: e.target.value })} />
      </Field>
      <FieldGroup label={t('settings.me.visibility')}>
        <Chips>
          {VISIBILITY.map((x) => (
            <Chip key={x} on={visibility === x} onClick={() => setVisibility(x)}>
              {t(`settings.me.visibility_${x.toLowerCase()}`)}
            </Chip>
          ))}
        </Chips>
      </FieldGroup>
      <p className={css.hint}>{t('settings.me.hint')}</p>
      <FormError>{save.error ? errorText(save.error) : null}</FormError>
    </Sheet>
  );
}
