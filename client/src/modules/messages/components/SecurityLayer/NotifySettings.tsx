import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { t } from '@/shared/lib/texts';
import { Switch } from '@/shared/ui';
import { messageKeys, messagesApi, type MessagesMe } from '../../api/messages.api';
import { useConversations } from '../../hooks/useConversations';
import { titleOf } from '../../lib/present';
import { keystore } from '../../store/keystore';
import css from './SecurityLayer.module.css';

/**
 * Сповіщення про повідомлення (Figma 116): push — завжди без тексту; «показувати текст» — лише цей пристрій,
 * розшифровує сам (service worker читає позначку з того самого сховища, що й ключ).
 */
export function NotifySettings({ me, meId }: { me: MessagesMe; meId: string }) {
  const qc = useQueryClient();
  const list = useConversations();
  const [showText, setShowText] = useState(false);
  useEffect(() => {
    void keystore.prefs().then((p) => setShowText(p.showText));
  }, []);
  const muted = (list.data ?? []).filter((c) => c.me.muted);

  return (
    <section className={css.section}>
      <h3>{t('messages.notify.title')}</h3>
      <Switch
        checked={me.notifyMessages}
        label={t('messages.notify.push')}
        hint={t('messages.notify.push_hint')}
        onChange={(v) => void messagesApi.setNotify(v).then(() => qc.invalidateQueries({ queryKey: messageKeys.me }))}
      />
      <Switch
        checked={showText}
        label={t('messages.notify.show_text')}
        onChange={(v) => {
          setShowText(v);
          void keystore.savePrefs({ showText: v });
        }}
      />
      <div className={css.why}>
        <strong>{t('messages.notify.why_title')}</strong>
        <p>{t('messages.notify.why')}</p>
      </div>
      <h4>{t('messages.notify.muted_title')}</h4>
      {muted.length ? (
        <ul className={css.devices}>
          {muted.map((c) => (
            <li key={c.id} className={css.device}>
              <span className={css.deviceBody}>
                <strong>{titleOf(c, meId)}</strong>
                <span>{t('messages.chat.muted')}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={css.hint}>{t('messages.notify.muted_none')}</p>
      )}
      <p className={css.hint}>{t('messages.notify.footer')}</p>
    </section>
  );
}
