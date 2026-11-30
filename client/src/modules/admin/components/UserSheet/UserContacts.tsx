import { t } from '@/shared/lib/texts';
import { Field, Input } from '@/shared/ui';
import type { UserInput } from '../../api/admin.api';
import type { UserFieldErrors } from '../../lib/userForm';

/** Пошта й телефони людини (ADR-0025): адміністратор може виправити за неї */
export function UserContacts({ v, set, err }: { v: UserInput; set: (p: Partial<UserInput>) => void; err: (f: keyof UserFieldErrors) => string | null }) {
  return (
    <>
      <Field label={t('shared.contacts.email')} error={err('email')}>
        <Input type="email" autoComplete="off" maxLength={120} value={v.email ?? ''} onChange={(e) => set({ email: e.target.value })} />
      </Field>
      <Field label={t('shared.contacts.work_phone')} hint={t('shared.contacts.work_phone_hint')} error={err('workPhone')}>
        <Input inputMode="tel" maxLength={12} placeholder="00-00" value={v.workPhone ?? ''} onChange={(e) => set({ workPhone: e.target.value })} />
      </Field>
      <Field label={t('shared.contacts.mobile_optional')} error={err('mobilePhone')}>
        <Input type="tel" maxLength={30} value={v.mobilePhone ?? ''} onChange={(e) => set({ mobilePhone: e.target.value })} />
      </Field>
    </>
  );
}
