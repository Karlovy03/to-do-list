import { describe, expect, it } from 'vitest';
import { contactsSchema, normalizeMobile } from './contacts.schemas';

describe('мобільний номер', () => {
  it('зводить звичні записи до одного вигляду', () => {
    for (const raw of ['0674123508', '067 412 35 08', '+380674123508', '380 (67) 412-35-08']) {
      expect(normalizeMobile(raw)).toBe('+380 67 412 35 08');
    }
  });
  it('не приймає закороткий, задовгий і не український номер', () => {
    for (const raw of ['067412350', '06741235089', '+48 601 234 567', '25-14']) expect(normalizeMobile(raw)).toBeNull();
  });
});

describe('контакти в профілі', () => {
  it('службовий — стаціонарний у форматі 00-00, без +380', () => {
    expect(contactsSchema.parse({ workPhone: '25-14' }).workPhone).toBe('25-14');
    expect(contactsSchema.parse({ workPhone: '254-12-07' }).workPhone).toBe('254-12-07');
    for (const workPhone of ['+380 44 254 12 07', '2514', '25-1', 'abc']) expect(contactsSchema.safeParse({ workPhone }).success).toBe(false);
  });
  it('порожнє поле прибирає значення', () => {
    expect(contactsSchema.parse({ email: '', workPhone: '', mobilePhone: '  ' })).toEqual({ email: '', workPhone: '', mobilePhone: '' });
  });
  it('пошту перевіряє і зводить до нижнього регістру', () => {
    expect(contactsSchema.parse({ email: ' O.Kovalenko@NPU.gov.ua ' }).email).toBe('o.kovalenko@npu.gov.ua');
    expect(contactsSchema.safeParse({ email: 'не пошта' }).success).toBe(false);
  });
  it('неправильний мобільний — помилка, а не тихе стирання', () => {
    expect(contactsSchema.safeParse({ mobilePhone: '12345' }).success).toBe(false);
  });
  it('відсутні поля не з’являються в результаті', () => {
    expect(contactsSchema.parse({ mobileVisibility: 'UNIT' })).toEqual({ mobileVisibility: 'UNIT' });
  });
});
