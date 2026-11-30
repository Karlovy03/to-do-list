import { useRef } from 'react';
import type { Me } from '@/shared/api/types';
import { ApiError } from '@/shared/api/client';
import { errorText } from '@/shared/api/errors';
import { t } from '@/shared/lib/texts';
import { Avatar, Icon, useToast } from '@/shared/ui';
import { useRemoveAvatar, useSetAvatar } from '../../hooks/useContacts';
import css from './ProfileSheet.module.css';

const MAX_BYTES = 5 << 20;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Фото зберігається одразу, без «Зберегти»: його обробляє сервер, і людина бачить результат */
export function PhotoEditor({ me }: { me: Me }) {
  const input = useRef<HTMLInputElement>(null);
  const setPhoto = useSetAvatar();
  const removePhoto = useRemoveAvatar();
  const toast = useToast();
  const busy = setPhoto.isPending || removePhoto.isPending;

  const pick = (file: File | undefined) => {
    if (!file) return;
    // ті самі коди, що й у сервера; остаточно вирішує він
    if (!TYPES.includes(file.type)) return toast(errorText(new ApiError(400, 'avatar_bad_format')));
    if (file.size > MAX_BYTES) return toast(errorText(new ApiError(413, 'avatar_too_large')));
    setPhoto.mutate(file, { onSuccess: () => toast(t('settings.me.photo_saved')), onError: (e) => toast(errorText(e)) });
  };

  return (
    <div className={css.photo}>
      <button type="button" className={css.avatarBtn} disabled={busy} aria-label={t('settings.me.change_photo')} onClick={() => input.current?.click()}>
        <Avatar person={me} size="xxl" />
        <span className={css.badge} aria-hidden>
          <Icon name="camera" size={16} />
        </span>
      </button>
      <input ref={input} type="file" accept={TYPES.join(',')} hidden onChange={(e) => {
        pick(e.target.files?.[0]);
        e.target.value = '';
      }} />
      <div className={css.photoActions}>
        <button type="button" className={css.link} disabled={busy} onClick={() => input.current?.click()}>
          {t(me.avatar ? 'settings.me.change_photo' : 'settings.me.add_photo')}
        </button>
        {me.avatar && (
          <button type="button" className={`${css.link} ${css.danger}`} disabled={busy} onClick={() => removePhoto.mutate(undefined, { onSuccess: () => toast(t('settings.me.photo_removed')), onError: (e) => toast(errorText(e)) })}>
            {t('settings.me.remove_photo')}
          </button>
        )}
      </div>
    </div>
  );
}
