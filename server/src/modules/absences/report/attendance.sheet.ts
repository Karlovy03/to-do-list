import { tx } from '../../../core/texts';
import { colName, type Cell, type CellStyle, type CellValue, type Edge, type Sheet } from '../../../core/xlsx/workbook';
import { REPORT_COLUMNS, type AttendanceRow } from './attendance';

/*
 * Розкладка повторює паперову форму «Довідка про вихід на роботу» (зразок власника):
 * Times New Roman, шапка в рядках 4–5, на кожен підрозділ — рядок чисел і рядок прізвищ.
 * Примітки (країна, дати, причина) людина дописує в клітинки прізвищ сама (рішення власника).
 */

const FONT = 'Times New Roman';
/** A–B підрозділ, C–E числа, F «Усього», далі — причини */
const WIDTHS = [5.79, 21.11, 11.04, 11.36, 11.46, 18.54, ...REPORT_COLUMNS.map(() => 18.54)];
const TOTAL_COL = 6; // F, номер з 1
const LAST = colName(WIDTHS.length - 1); // L
const NUMBERS_HEIGHT = 76.5;
const NAMES_MIN_HEIGHT = 141;
/** приблизно стільки символів 14-го кегля вміщує колонка причини в рядку */
const CHARS_PER_LINE = 16;
const LINE_HEIGHT = 18.5;

const M: Edge = 'medium';
const T: Edge = 'thin';
const head: CellStyle = { size: 14, bold: true, h: 'center', v: 'center', wrap: true };
/** клітинки з формулами залиті, як у зразку: їх не заповнюють руками */
const formula: CellStyle = { ...head, fill: 'FFDAE3F3' };

const k = (key: string, vars?: Record<string, string>) => tx(`absences.report.${key}`, vars);

/** «ДД.ММ.РРРР» з «РРРР-ММ-ДД» */
export const dottedDay = (day: string) => day.split('-').reverse().join('.');

/** Клітинки об'єднаної області: межа — по зовнішньому краю, значення — у лівій верхній */
function region(cells: Cell[], from: [number, number], to: [number, number], value: CellValue, style: CellStyle, edge: Edge = M) {
  for (let r = from[1]; r <= to[1]; r++)
    for (let c = from[0]; c <= to[0]; c++)
      cells.push({
        ref: `${colName(c - 1)}${r}`,
        value: r === from[1] && c === from[0] ? value : null,
        style: { ...style, border: [c === from[0] ? edge : null, c === to[0] ? edge : null, r === from[1] ? edge : null, r === to[1] ? edge : null] },
      });
}

const range = (from: [number, number], to: [number, number]) => `${colName(from[0] - 1)}${from[1]}:${colName(to[0] - 1)}${to[1]}`;

/** Висота рядка прізвищ: щоб довгий перелік не обрізався */
function namesHeight(row: AttendanceRow) {
  const lines = Math.max(0, ...row.columns.map((c) => Math.ceil(c.names.join(', ').length / CHARS_PER_LINE)));
  return Math.max(NAMES_MIN_HEIGHT, Math.ceil(lines * LINE_HEIGHT + 8));
}

export function attendanceSheet(rows: AttendanceRow[], day: string): Sheet {
  const cells: Cell[] = [];
  const merges: string[] = [];
  const merge = (from: [number, number], to: [number, number], value: CellValue, style: CellStyle, edge?: Edge) => {
    region(cells, from, to, value, style, edge);
    merges.push(range(from, to));
  };
  const lastCol = WIDTHS.length;
  const title: CellStyle = { size: 18, bold: true, h: 'center', v: 'center' };
  merge([1, 1], [lastCol, 1], k('title'), title, null);
  merge([1, 2], [lastCol, 2], k('subtitle', { date: dottedDay(day) }), title, null);

  merge([1, 4], [2, 5], k('unit'), head);
  merge([3, 4], [3, 5], k('staff'), head);
  merge([4, 4], [4, 5], k('listed'), head);
  merge([5, 4], [5, 5], k('present'), head);
  merge([TOTAL_COL, 4], [lastCol, 4], k('absent'), head);
  const kindHead = (c: number, value: string) =>
    cells.push({ ref: `${colName(c - 1)}5`, value, style: { ...head, rotate: 90, border: [c === TOTAL_COL ? M : T, c === lastCol ? M : T, T, M] } });
  kindHead(TOTAL_COL, k('total'));
  REPORT_COLUMNS.forEach((_, i) => kindHead(TOTAL_COL + 1 + i, k(`col_${i}`)));

  // рядок 5 — повернуті назви причин: найдовша («відпустка по догляду за дитиною») має вміститися в один рядок
  const heights: Record<number, number> = { 1: 21.75, 2: 21.75, 3: 18.75, 4: 90.75, 5: 235 };
  rows.forEach((row, i) => {
    const r = 6 + i * 2;
    const absent = row.columns.reduce((n, c) => n + c.count, 0);
    heights[r] = NUMBERS_HEIGHT;
    heights[r + 1] = namesHeight(row);
    merge([1, r], [2, r], row.unitName, head);
    region(cells, [3, r], [3, r], row.staff, head);
    region(cells, [4, r], [4, r], row.listed, head);
    // формули як у зразку: «На робочому місці» = за списком − відсутні, «Усього» = сума причин
    region(cells, [5, r], [5, r], { formula: `SUM(D${r}-F${r})`, value: row.listed - absent }, formula);
    merge([TOTAL_COL, r], [TOTAL_COL, r + 1], { formula: `SUM(${colName(TOTAL_COL)}${r}:${LAST}${r})`, value: absent }, formula);
    merge([1, r + 1], [5, r + 1], { runs: [{ text: k('names') }, { text: k('names_note'), italic: true }] }, head);
    row.columns.forEach((col, j) => {
      const c = TOTAL_COL + 1 + j;
      const right = c === lastCol ? M : T;
      cells.push({ ref: `${colName(c - 1)}${r}`, value: col.count, style: { ...head, border: [T, right, M, T] } });
      cells.push({ ref: `${colName(c - 1)}${r + 1}`, value: col.names.join(', ') || null, style: { size: 14, h: 'left', v: 'top', wrap: true, border: [T, right, T, M] } });
    });
  });

  return {
    // аркуш на кожен день періоду — назва аркуша і є днем
    name: dottedDay(day),
    font: FONT,
    widths: WIDTHS,
    heights,
    cells,
    merges,
    print: { margins: { left: 0.5906, right: 0.3937, top: 0.5906, bottom: 0.5906 }, centered: true },
  };
}
