import { useState } from 'react';
import { url } from '../../api/client';
import css from './Avatar.module.css';

interface Named {
  id?: string;
  fullName: string;
  position?: string;
  /** версія фото (ADR-0025); є лише там, де сервер її віддає — профіль і «Контакти» */
  avatar?: string | null;
}

export type AvatarSize = 'md' | 'lg' | 'xl' | 'xxl';

/** Адреса фото з версією: нове фото — нова адреса, кеш браузера не заважає */
export const avatarUrl = (id: string, version: string) => url(`/users/${id}/avatar`, { v: version });

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

export function Avatar({ person, large, size, done }: { person: Named; large?: boolean; size?: AvatarSize; done?: boolean }) {
  const [broken, setBroken] = useState<string | null>(null);
  const sz = size ?? (large ? 'lg' : 'md');
  const cls = [css.avatar, css[sz], done && css.done].filter(Boolean).join(' ');
  const photo = person.id && person.avatar && broken !== person.avatar ? avatarUrl(person.id, person.avatar) : null;
  return (
    <span className={cls} data-tip={person.fullName} aria-hidden="true">
      {/* без доступу до фото (напр. застосунок без cookie) — ініціали */}
      {photo ? <img className={css.photo} src={photo} alt="" loading="lazy" onError={() => setBroken(person.avatar ?? null)} /> : initials(person.fullName)}
    </span>
  );
}

export function Avatars({ people, max = 3 }: { people: (Named & { doneAt?: string | null })[]; max?: number }) {
  return (
    <span className={css.stack}>
      {people.slice(0, max).map((p) => <Avatar key={p.id ?? p.fullName} person={p} done={!!p.doneAt} />)}
      {people.length > max && <span className={css.avatar}>+{people.length - max}</span>}
    </span>
  );
}

export function PersonLine({ person, note, done }: { person: Named; note?: string; done?: boolean }) {
  return (
    <div className={css.line}>
      <Avatar person={person} large done={done} />
      <div className={css.text}>
        <div>{person.fullName}</div>
        {(note ?? person.position) && <small className={done ? css.doneNote : undefined}>{note ?? person.position}</small>}
      </div>
    </div>
  );
}
