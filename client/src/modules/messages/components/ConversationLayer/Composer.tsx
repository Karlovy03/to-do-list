import { useState, type KeyboardEvent } from 'react';
import { errorText } from '@/shared/api/errors';
import { useWindowClass } from '@/shared/hooks/useWindowClass';
import { t } from '@/shared/lib/texts';
import { FormError, IconButton } from '@/shared/ui';
import css from './ConversationLayer.module.css';

const MAX = 4000;

/** Поле внизу шару: Enter — надіслати, Shift+Enter — новий рядок; лише текст */
export function Composer({ onSend, compact }: { onSend: (text: string) => Promise<void>; compact?: boolean }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const wc = useWindowClass();
  const phone = wc === 'xs' || wc === 'sm';
  const value = text.trim();
  const tooLong = text.length > MAX;

  const send = async () => {
    if (!value || busy || tooLong) return;
    setBusy(true);
    setError('');
    try {
      await onSend(value);
      setText('');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !phone) {
      e.preventDefault();
      void send();
    }
  };

  return (
    <div className={css.composer}>
      {(error || tooLong) && <FormError>{tooLong ? t('messages.chat.too_long') : error}</FormError>}
      <div className={css.inputRow}>
        <textarea
          className={css.input}
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKey}
          placeholder={t(phone || compact ? 'messages.chat.placeholder_short' : 'messages.chat.placeholder')}
          aria-label={t('messages.chat.placeholder_short')}
        />
        <IconButton icon="send" label={t('messages.chat.send')} className={css.send} disabled={!value || busy || tooLong} onClick={() => void send()} />
      </div>
    </div>
  );
}
