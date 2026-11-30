import type { User } from '@prisma/client';
import { canSeeMobile } from './users.policy';

/** Те, що бачать колеги: без логіна, пароля й налаштувань */
export const publicUser = (u: User) => ({
  id: u.id,
  fullName: u.fullName,
  position: u.position,
  role: u.role,
  unitId: u.unitId,
  isActive: u.isActive,
});

/** Версія фото в адресі картинки: нове фото — нова адреса, тож браузер може кешувати назавжди */
const avatarVersion = (u: User) => (u.avatarAt ? u.avatarAt.getTime().toString(36) : null);

/** «Контакти» (ADR-0025): мобільний, прихований від цього глядача, — null */
export const contactUser = (u: User, viewer: User) => ({
  ...publicUser(u),
  email: u.email,
  workPhone: u.workPhone,
  mobilePhone: canSeeMobile(viewer, u) ? u.mobilePhone : null,
  avatar: avatarVersion(u),
});

export const adminUser = (u: User) => ({
  ...publicUser(u),
  login: u.login,
  email: u.email,
  workPhone: u.workPhone,
  mobilePhone: u.mobilePhone,
  avatar: avatarVersion(u),
});

export type PublicUser = ReturnType<typeof publicUser>;

/** Власний профіль: з налаштуваннями сповіщень */
export const selfUser = (u: User) => ({
  ...adminUser(u),
  mobileVisibility: u.mobileVisibility,
  prefs: {
    quietFrom: u.quietFrom,
    quietTo: u.quietTo,
    muteWeekends: u.muteWeekends,
    notifyAssigned: u.notifyAssigned,
    notifyControl: u.notifyControl,
    notifyDeadline: u.notifyDeadline,
    notifyUpdates: u.notifyUpdates,
    controlInterval: u.controlInterval,
    notifyEvents: u.notifyEvents,
    cheerOnControlDone: u.cheerOnControlDone,
  },
});
