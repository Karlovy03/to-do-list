import { useState } from 'react';
import type { Role } from '@/shared/api/types';
import { errorText } from '@/shared/api/errors';
import { useUnits } from '@/shared/api/people';
import { checkContacts } from '@/shared/lib/contacts';
import { unitPath } from '@/shared/lib/units';
import { t } from '@/shared/lib/texts';
import { Button, Chip, Chips, Field, FieldGroup, FormError, Input, Picker, Sheet, Switch } from '@/shared/ui';
import type { AdminUser, UserInput } from '../../api/admin.api';
import { useSaveUser } from '../../hooks/useAdmin';
import { UserContacts } from './UserContacts';
import { checkUser, type UserFieldErrors } from '../../lib/userForm';

const ROLES: Role[] = ['MEMBER', 'MANAGER', 'DIRECTOR', 'ADMIN'];
const NO_UNIT = '';

/** Новий користувач або редагування; порожній пароль при редагуванні — без змін */
export function UserSheet({ user, onClose }: { user: AdminUser | null; onClose: () => void }) {
  const save = useSaveUser();
  const units = useUnits();
  const unitOptions = [
    { value: NO_UNIT, label: t('admin.users.unit_none') },
    ...(units.data ?? []).map((u) => ({ value: u.id, label: unitPath(u.id, units.data ?? []) })).sort((a, b) => a.label.localeCompare(b.label, 'uk')),
  ];
  const [v, setV] = useState<UserInput>({ login: user?.login ?? '', fullName: user?.fullName ?? '', position: user?.position ?? '', role: user?.role ?? 'MEMBER', unitId: user?.unitId ?? null, isActive: user?.isActive ?? true, password: '', email: user?.email ?? '', workPhone: user?.workPhone ?? '', mobilePhone: user?.mobilePhone ?? '' });
  const [errors, setErrors] = useState<UserFieldErrors>({});
  const set = (patch: Partial<UserInput>) => setV((x) => ({ ...x, ...patch }));
  const err = (f: keyof UserFieldErrors) => (errors[f] ? t(errors[f]) : null);
  const submit = () => {
    // контакти змінюються лише в наявного користувача (ADR-0025); нового заводять без них
    const found = { ...checkUser(v, !user), ...(user ? checkContacts({ email: v.email ?? '', workPhone: v.workPhone ?? '', mobilePhone: v.mobilePhone ?? '' }) : {}) };
    setErrors(found);
    if (Object.keys(found).length) return;
    const input = { ...v, login: v.login.trim(), fullName: v.fullName.trim(), position: v.position.trim(), password: v.password || undefined };
    if (!user) {
      delete input.isActive;
      delete input.email;
      delete input.workPhone;
      delete input.mobilePhone;
    } else {
      input.email = v.email?.trim();
      input.workPhone = v.workPhone?.trim();
      input.mobilePhone = v.mobilePhone?.trim();
    }
    save.mutate({ id: user?.id, input }, { onSuccess: onClose });
  };

  return (
    <Sheet
      title={user ? t('admin.users.edit') : t('admin.users.add')}
      onClose={onClose}
      footer={
        <Button variant="primary" size="l" block disabled={save.isPending} onClick={submit}>
          {t('app.common.save')}
        </Button>
      }
    >
      <Field label={t('admin.users.full_name')} error={err('fullName')}>
        <Input autoFocus value={v.fullName} onChange={(e) => set({ fullName: e.target.value })} />
      </Field>
      <Field label={t('admin.users.position')}>
        <Input value={v.position} onChange={(e) => set({ position: e.target.value })} />
      </Field>
      <Field label={t('admin.users.login')} hint={t('admin.users.login_hint')} error={err('login')}>
        <Input autoCapitalize="none" autoComplete="off" value={v.login} onChange={(e) => set({ login: e.target.value })} />
      </Field>
      <Field label={t('admin.users.password')} hint={user ? t('admin.users.password_keep') : undefined} error={err('password')}>
        <Input type="password" autoComplete="new-password" value={v.password} onChange={(e) => set({ password: e.target.value })} />
      </Field>
      <FieldGroup label={t('admin.users.role')}>
        <Chips>
          {ROLES.map((r) => (
            <Chip key={r} on={v.role === r} onClick={() => set({ role: r })}>
              {t(`admin.roles.${r}`)}
            </Chip>
          ))}
        </Chips>
      </FieldGroup>
      <Field label={t('admin.users.unit')} hint={v.role === 'MANAGER' ? t('admin.users.unit_hint') : undefined}>
        <Picker searchable label={t('admin.users.unit')} value={v.unitId ?? NO_UNIT} options={unitOptions} onChange={(id) => set({ unitId: id || null })} />
      </Field>
      {user && <UserContacts v={v} set={set} err={err} />}
      {user && <Switch checked={!!v.isActive} label={t('admin.common.is_active')} onChange={(isActive) => set({ isActive })} />}
      <FormError>{save.error ? errorText(save.error) : null}</FormError>
    </Sheet>
  );
}
