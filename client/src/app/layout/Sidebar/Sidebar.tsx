import { Link, NavLink, useLocation } from 'react-router-dom';
import type { Me } from '@/shared/api/types';
import { t } from '@/shared/lib/texts';
import { Avatar, BrandMark, Button, Icon, IconButton } from '@/shared/ui';
import { grouped, isCurrent, SIDEBAR_NAV, visible, type NavItem } from '../navItems';
import css from './Sidebar.module.css';

/** Комп'ютер і DeX: плаваюча скляна бічна панель зі знаком МВС */
export function Sidebar({ me, unread, onCreate, onLogout }: { me: Me; unread: number; onCreate: () => void; onLogout: () => void }) {
  const { pathname } = useLocation();
  return (
    <aside className={css.sidebar} data-print="hide">
      <div className={css.brand}>
        <BrandMark size={40} label={t('shared.ui.brand')} />
        <span className={css.name}>{t('app.common.name')}</span>
      </div>
      <Button variant="primary" size="m" icon="plus" block onClick={onCreate}>
        {t('app.nav.create')}
      </Button>
      <nav className={css.nav} aria-label={t('app.nav.main')}>
        {grouped(visible(SIDEBAR_NAV, me.role)).map(({ group, items }) => (
          <div key={group} className={css.group} role="group" aria-label={group === 'system' ? undefined : t(`app.nav.group_${group}`)}>
            {group === 'system' ? <hr className={css.rule} /> : <span className={css.groupTitle} aria-hidden>{t(`app.nav.group_${group}`)}</span>}
            {items.map((item) => <Item key={item.to} item={item} on={isCurrent(item, pathname)} unread={unread} />)}
          </div>
        ))}
      </nav>
      <div className={css.me}>
        {/* своє ім'я веде до профілю (Figma 56) */}
        <Link to="/settings" className={css.meLink} aria-label={t('app.nav.profile')}>
          <Avatar person={me} large />
          <span className={css.meText}>
            <b>{me.fullName}</b>
            <small>{me.position}</small>
          </span>
        </Link>
        <IconButton icon="logout" label={t('app.nav.logout')} onClick={onLogout} />
      </div>
    </aside>
  );
}

function Item({ item, on, unread }: { item: NavItem; on: boolean; unread: number }) {
  return (
    <NavLink to={item.to} className={on ? `${css.item} ${css.on}` : css.item} aria-current={on ? 'page' : undefined}>
      <Icon name={item.icon} size={20} />
      <span className={css.label}>{t(item.label)}</span>
      {item.unread && unread > 0 && <span className={css.count}>{unread}</span>}
    </NavLink>
  );
}
