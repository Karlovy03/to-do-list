import { useQuery, useQueryClient } from '@tanstack/react-query';
import { messageKeys, messagesApi, type MessagesMe } from '../api/messages.api';
import { forgetEpochs, type Vault } from '../lib/vault';
import { keystore } from '../store/keystore';

/**
 * Стан ключа на цьому пристрої (ADR-0036):
 * setup — ключа ще немає ніде (Figma 107); link — ключ є, але не тут (108); ready — можна читати й писати.
 */
export type AccountState = { status: 'setup'; me: MessagesMe } | { status: 'link'; me: MessagesMe } | { status: 'ready'; me: MessagesMe; vault: Vault };

async function load(): Promise<AccountState> {
  const local = await keystore.account();
  const me = await messagesApi.me(local?.deviceId);
  if (local && (!me.key || me.key.keyVersion !== local.keyVersion || !me.deviceKnown)) {
    // пристрій відключили або почали з чистого аркуша деінде — ключ тут більше не діє
    await keystore.wipe();
    forgetEpochs();
    return me.key ? { status: 'link', me } : { status: 'setup', me };
  }
  if (!me.key) return { status: 'setup', me };
  if (!local) return { status: 'link', me };
  return { status: 'ready', me, vault: { account: local, archive: await keystore.archive() } };
}

export function useAccount(enabled = true) {
  return useQuery({ queryKey: messageKeys.me, queryFn: load, enabled, staleTime: 60_000 });
}

/** Ключ змінився на цьому пристрої — перечитати стан і все листування */
export function useAccountChanged() {
  const qc = useQueryClient();
  return () => {
    forgetEpochs();
    return qc.invalidateQueries({ queryKey: messageKeys.all });
  };
}
