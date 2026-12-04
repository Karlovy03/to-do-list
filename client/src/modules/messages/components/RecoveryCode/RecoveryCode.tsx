import { t } from '@/shared/lib/texts';
import { Button, useToast } from '@/shared/ui';
import { formatCode } from '../../crypto';
import css from './RecoveryCode.module.css';

/** Код відновлення великими групами і три способи зберегти (Figma 107); на сервер він не потрапляє */
export function RecoveryCode({ code }: { code: string }) {
  const toast = useToast();
  const text = formatCode(code);
  const download = () => {
    const blob = new Blob([`${t('messages.setup.file_text')}\n\n${text}\n`], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = t('messages.setup.file_name');
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <div className={css.box}>
      <span className={css.label}>{t('messages.setup.code')}</span>
      <code className={css.code}>{text}</code>
      <div className={css.actions}>
        <Button size="s" icon="copy" onClick={() => void navigator.clipboard.writeText(text).then(() => toast(t('messages.setup.copied')))}>
          {t('messages.setup.copy')}
        </Button>
        <Button size="s" icon="download" onClick={download}>
          {t('messages.setup.download')}
        </Button>
        <Button size="s" icon="printer" onClick={() => window.print()}>
          {t('messages.setup.print')}
        </Button>
      </div>
    </div>
  );
}
