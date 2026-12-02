import { useRef, useState } from 'react';
import { errorText } from '@/shared/api/errors';
import { t } from '@/shared/lib/texts';
import { FormError, Sheet } from '@/shared/ui';
import type { Backup } from '../../api/backups.api';
import { useUploadBackup } from '../../hooks/useBackups';
import { kindLabel, size, when } from '../../lib/format';
import { CopyCard, RestoreForm } from '../RestoreSheet/RestoreSheet';
import css from './UploadSheet.module.css';

/**
 * «Відновити з файлу» (Figma 65). Обраний файл одразу йде на сервер: підпис і цілість перевіряє лише він.
 * Справжня копія з'являється в списку як «З файлу» — відновлюємо вже її.
 */
export function UploadSheet({ onClose, onRestored }: { onClose: () => void; onRestored: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const upload = useUploadBackup();
  const [file, setFile] = useState<File | null>(null);
  const [accepted, setAccepted] = useState<Backup | null>(null);

  const choose = (next: File | undefined) => {
    if (!next) return;
    setFile(next);
    setAccepted(null);
    upload.mutate(next, { onSuccess: setAccepted });
  };
  const original = accepted?.original;

  return (
    <Sheet title={t('backups.restore.title_file')} onClose={onClose}>
      <div className={css.body}>
        <p className={css.intro}>{t('backups.restore.file_intro')}</p>
        <input ref={input} type="file" accept=".gz,application/gzip" hidden onChange={(e) => choose(e.target.files?.[0])} />
        <button type="button" className={css.pick} disabled={upload.isPending} onClick={() => input.current?.click()}>
          <span className={css.name}>{file ? file.name : t('backups.restore.pick')}</span>
          <small>{upload.isPending ? t('backups.restore.checking') : file ? t('backups.restore.pick_other') : '.sql.gz'}</small>
        </button>
        <FormError>{upload.error ? errorText(upload.error) : null}</FormError>
        {accepted && original && (
          <>
            <CopyCard tone="ok" title={t('backups.restore.genuine')} text={`${kindLabel(original.kind)} · ${when(original.at)} · ${size(accepted.size)}`} />
            <RestoreForm backup={accepted} onCancel={onClose} onRestored={onRestored} />
          </>
        )}
      </div>
    </Sheet>
  );
}
