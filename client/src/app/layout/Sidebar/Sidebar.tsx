import { Link, NavLink, useLocation } from 'react-router-dom';
import type { Me } from '@/shared/api/types';
import { t } from '@/shared/lib/texts';
import { Avatar, BrandMark, Button, Icon, IconButton } from '@/shared/ui';
import { grouped, isCurrent, SIDEBAR_NAV, visible, type NavItem } from '../navItems';
import css from './Sidebar.module.css';

interface Props {
  me: Me;
  unread: number;
  onCreate: () => void;
  onLogout: () => void;
  /** згорнута в смугу іконок (Figma 85, кадри Г): підписи — підказками праворуч */
  collapsed: boolean;
  onToggle: () => void;
}

/** Комп'ютер і DeX: плаваюча скляна бічна панель зі знаком МВС; згортається в смугу, робоча зона росте */
export function Sidebar({ me, unread, onCreate, onLogout, collapsed, onToggle }: Props) {
  const { pathname } = useLocation();
  const tip = (label: string) => (collapsed ? { 'data-tip': label, 'data-tip-side': 'right' } : {});
  return (
    <aside className={collapsed ? `${css.sidebar} ${css.collapsed}` : css.sidebar} data-print="hide">
      <div className={css.brand}>
        <BrandMark size={40} label={t('shared.ui.brand')} />
        <span className={css.name}>{t('app.common.name')}</span>
        <IconButton
          icon="sidebar"
          tone="sunken"
          className={css.toggle}
          label={t(collapsed ? 'app.nav.expand' : 'app.nav.collapse')}
          aria-expanded={!collapsed}
          onClick={onToggle}
          {...(collapsed ? { 'data-tip-side': 'right' } : {})}
        />
      </div>
      <Button variant="primary" size="m" icon="plus" block className={css.create} onClick={onCreate} aria-label={t('app.nav.create')} {...tip(t('app.nav.create'))}>
        <span className={css.label}>{t('app.nav.create')}</span>
      </Button>
      <nav className={css.nav} aria-label={t('app.nav.main')}>
        {grouped(visible(SIDEBAR_NAV, me.role)).map(({ group, items }) => (
          <div key={group} className={css.group} role="group" aria-label={group === 'system' ? undefined : t(`app.nav.group_${group}`)}>
            {group === 'system' ? <hr className={css.rule} /> : <span className={css.groupTitle} aria-hidden>{t(`app.nav.group_${group}`)}</span>}
            {items.map((item) => <Item key={item.to} item={item} on={isCurrent(item, pathname)} unread={unread} collapsed={collapsed} />)}
          </div>
        ))}
      </nav>
      <div className={css.me}>
        {/* своє ім'я веде до профілю (Figma 56) */}
        <Link to="/settings" className={css.meLink} aria-label={t('app.nav.profile')} {...tip(me.fullName)}>
          <Avatar person={me} large />
          <span className={css.meText}>
            <b>{me.fullName}</b>
            <small>{me.position}</small>
          </span>
        </Link>
        <IconButton icon="logout" className={css.logout} label={t('app.nav.logout')} onClick={onLogout} />
      </div>
    </aside>
  );
}

function Item({ item, on, unread, collapsed }: { item: NavItem; on: boolean; unread: number; collapsed: boolean }) {
  const label = t(item.label);
  return (
    <NavLink
      to={item.to}
      className={on ? `${css.item} ${css.on}` : css.item}
      aria-current={on ? 'page' : undefined}
      aria-label={collapsed ? label : undefined}
      {...(collapsed ? { 'data-tip': label, 'data-tip-side': 'right' } : {})}
    >
      <Icon name={item.icon} size={20} />
      <span className={css.label}>{label}</span>
      {item.unread && unread > 0 && <span className={css.count}>{unread}</span>}
    </NavLink>
  );
}
