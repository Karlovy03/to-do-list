import { describe, expect, it } from 'vitest';
import { sectionsFor } from './sections';

const paths = (role: Parameters<typeof sectionsFor>[0]) => sectionsFor(role).map((s) => s.to);

describe('«Ще → Розділи» за роллю', () => {
  it('виконавець бачить «Контакти» й «Шаблони» — без «В строю» й «Довідки»', () => {
    expect(paths('MEMBER')).toEqual(['/contacts', '/templates']);
  });
  it('керівник і директор — ще «В строю» й «Довідку»; адміністратор — і «Адміністрування»', () => {
    expect(paths('MANAGER')).toEqual(['/contacts', '/templates', '/strength', '/report']);
    expect(paths('DIRECTOR')).toEqual(['/contacts', '/templates', '/strength', '/report']);
    expect(paths('ADMIN')).toEqual(['/contacts', '/templates', '/strength', '/report', '/admin']);
  });
});
