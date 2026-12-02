import { useState } from 'react';
import { errorText } from '@/shared/api/errors';
import { pluralForm } from '@/shared/lib/plural';
import { t } from '@/shared/lib/texts';
import { Button, Empty, ErrorState, FormError, Icon, Loading, useToast } from '@/shared/ui';
import type { Backup } from '../../api/backups.api';
import { useBackups, useCreateBackup } from '../../hooks/useBackups';
import { size } from '../../lib/format';
import { BackupRow } from '../BackupRow/BackupRow';
import { RestoreSheet } from '../RestoreSheet/RestoreSheet';
import { RestoringScreen } from '../RestoringScreen/RestoringScreen';
import { UploadSheet } from '../UploadSheet/UploadSheet';
import css from './BackupsSection.module.css';

/** «Резервні копії» адміністратора (Figma 63–66, ADR-0028). Права перевіряє сервер; тут лише вигляд */
export function BackupsSection() {
  const list = useBackups();
  const create = useCreateBackup();
  const toast = useToast();
  const [target, setTarget] = useState<Backup | null>(null);
  const [fromFile, setFromFile] = useState(false);
  const [restored, setRestored] = useState(false);

  if (restored) return <RestoringScreen />;
  const items = list.data ?? [];
  const total = items.reduce((s, b) => s + b.size, 0);
  const done = () => {
    setTarget(null);
    setFromFile(false);
    setRestored(true);
  };

  return (
    <div className={css.section}>
      <section className={css.banner} role="note">
        <Icon name="alert" size={24} />
        <span className={css.bannerText}>
          <b className={css.wide}>{t('backups.page.local_title')}</b>
          <b className={css.narrow}>{t('backups.page.local_title_short')}</b>
          <span className={css.wide}>{t('backups.page.local_text')}</span>
          <span className={css.narrow}>{t('backups.page.local_text_short')}</span>
        </span>
      </section>

      <section className={css.card}>
        <header className={css.head}>
          <span className={css.titles}>
            <h2>{t('backups.page.card_title')}</h2>
            <small className={css.wide}>
              {t('backups.page.schedule')}
              {items.length > 0 && ` · ${t(`backups.page.copies_${pluralForm(items.length)}`, { n: items.length })}, ${size(total)}`}
            </small>
            <small className={css.narrow}>{t('backups.page.schedule_short')}</small>
          </span>
          <span className={css.buttons}>
            <Button onClick={() => setFromFile(true)}>{t('backups.page.from_file')}</Button>
            <Button variant="primary" disabled={create.isPending} onClick={() => create.mutate(undefined, { onSuccess: () => toast(t('backups.page.created')) })}>
              {create.isPending ? t('backups.page.creating') : t('backups.page.create')}
            </Button>
          </span>
        </header>
        <FormError>{create.error ? errorText(create.error) : null}</FormError>

        {list.isPending ? (
          <Loading />
        ) : list.isError ? (
          <ErrorState message={t('backups.page.error')} onRetry={() => void list.refetch()} />
        ) : items.length === 0 ? (
          <Empty icon="inbox" title={t('backups.page.empty')} hint={t('backups.page.empty_hint')} />
        ) : (
          <>
            <div className={css.cols} aria-hidden>
              <span>{t('backups.page.col_when')}</span>
              <span>{t('backups.page.col_kind')}</span>
              <span>{t('backups.page.col_size')}</span>
              <span />
            </div>
            <ul className={css.list}>
              {items.map((b) => (
                <BackupRow key={b.name} backup={b} disabled={create.isPending} onRestore={() => setTarget(b)} />
              ))}
            </ul>
            <p className={css.foot}>{t('backups.page.footnote')}</p>
          </>
        )}
      </section>

      {target && <RestoreSheet backup={target} onClose={() => setTarget(null)} onRestored={done} />}
      {fromFile && <UploadSheet onClose={() => setFromFile(false)} onRestored={done} />}
    </div>
  );
}
