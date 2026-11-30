import { describe, expect, it } from 'vitest';
import { checkContacts, telHref } from './contacts';

const ok = { email: '', workPhone: '', mobilePhone: '' };

describe('перевірка контактів до надсилання', () => {
  it('порожні поля — без помилок', () => {
    expect(checkContacts(ok)).toEqual({});
  });
  it('службовий — лише 00-00, без +380', () => {
    expect(checkContacts({ ...ok, workPhone: '25-14' })).toEqual({});
    expect(checkContacts({ ...ok, workPhone: '254-12-07' })).toEqual({});
    expect(checkContacts({ ...ok, workPhone: '+380 44 254 12 07' }).workPhone).toBeDefined();
    expect(checkContacts({ ...ok, workPhone: '2514' }).workPhone).toBeDefined();
  });
  it('мобільний — український номер у будь-якому звичному записі', () => {
    for (const mobilePhone of ['0674123508', '+380 67 412 35 08', '(067) 412-35-08']) expect(checkContacts({ ...ok, mobilePhone })).toEqual({});
    for (const mobilePhone of ['12345', '+48 601 234 567']) expect(checkContacts({ ...ok, mobilePhone }).mobilePhone).toBeDefined();
  });
  it('пошта — з @ і доменом', () => {
    expect(checkContacts({ ...ok, email: 'a@npu.gov.ua' })).toEqual({});
    expect(checkContacts({ ...ok, email: 'не пошта' }).email).toBeDefined();
  });
});

describe('посилання для дзвінка', () => {
  it('лишає лише цифри і +', () => {
    expect(telHref('+380 67 412 35 08')).toBe('tel:+380674123508');
    expect(telHref('25-14')).toBe('tel:2514');
  });
});
