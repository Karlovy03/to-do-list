import { writeZip } from './zip';

/*
 * Книга .xlsx з одного чи кількох аркушів із тим, що потрібно паперовим формам: шрифт, вирівнювання, межі клітинок,
 * об'єднання, формули зі збереженим значенням і параметри друку. Стилі збираються з клітинок.
 */

export type Edge = 'thin' | 'medium' | null;

export interface CellStyle {
  size: number;
  bold?: boolean;
  h?: 'center' | 'left';
  v?: 'center' | 'top';
  wrap?: boolean;
  /** поворот тексту, градуси (90 — знизу догори) */
  rotate?: number;
  /** межі: ліва, права, верхня, нижня */
  border?: [Edge, Edge, Edge, Edge];
  /** заливка, ARGB: «FFDAE3F3» */
  fill?: string;
}

/** Формула зберігається разом зі значенням: файл показує числа й без перерахунку */
export type CellValue = string | number | { formula: string; value: number } | { runs: { text: string; italic?: boolean }[] } | null;

export interface Cell {
  ref: string;
  value: CellValue;
  style: CellStyle;
}

export interface Sheet {
  name: string;
  font: string;
  /** ширини колонок у символах, по порядку з A */
  widths: number[];
  /** висоти рядків у пунктах за номером рядка */
  heights: Record<number, number>;
  cells: Cell[];
  merges: string[];
  print: { margins: { left: number; right: number; top: number; bottom: number }; centered: boolean };
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const colName = (i: number): string => (i < 26 ? String.fromCharCode(65 + i) : colName(Math.floor(i / 26) - 1) + colName(i % 26));

const rowOf = (ref: string) => Number(ref.replace(/^[A-Z]+/, ''));
const colOf = (ref: string) => [...ref.replace(/\d+$/, '')].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);

/** Унікальні шрифти, межі й формати клітинок — індекси для styles.xml */
function collectStyles(cells: Cell[]) {
  const fonts: string[] = [];
  const borders: string[] = ['[null,null,null,null]'];
  const fills: string[] = [];
  const xfs: string[] = [];
  const index = (list: string[], key: string) => {
    const i = list.indexOf(key);
    if (i >= 0) return i;
    list.push(key);
    return list.length - 1;
  };
  const byCell = new Map<Cell, number>();
  for (const c of cells) {
    const s = c.style;
    const font = index(fonts, JSON.stringify([s.size, !!s.bold]));
    const border = index(borders, JSON.stringify(s.border ?? [null, null, null, null]));
    // перші дві заливки зарезервовані форматом (none, gray125)
    const fill = s.fill ? 2 + index(fills, s.fill) : 0;
    byCell.set(c, index(xfs, JSON.stringify([font, border, s.h ?? null, s.v ?? null, !!s.wrap, s.rotate ?? 0, fill])));
  }
  return { fonts, borders, fills, xfs, byCell };
}

function stylesXml(fontName: string, st: ReturnType<typeof collectStyles>) {
  const fonts = st.fonts.map((k) => {
    const [size, bold] = JSON.parse(k) as [number, boolean];
    return `<font>${bold ? '<b/>' : ''}<sz val="${size}"/><name val="${esc(fontName)}"/><family val="1"/><charset val="204"/></font>`;
  });
  const edge = (tag: string, e: Edge) => (e ? `<${tag} style="${e}"><color indexed="64"/></${tag}>` : `<${tag}/>`);
  const borders = st.borders.map((k) => {
    const [l, r, t, b] = JSON.parse(k) as Edge[];
    return `<border>${edge('left', l)}${edge('right', r)}${edge('top', t)}${edge('bottom', b)}<diagonal/></border>`;
  });
  const fills = st.fills.map((argb) => `<fill><patternFill patternType="solid"><fgColor rgb="${argb}"/><bgColor indexed="64"/></patternFill></fill>`);
  const xfs = st.xfs.map((k) => {
    const [font, border, h, v, wrap, rotate, fill] = JSON.parse(k) as [number, number, string | null, string | null, boolean, number, number];
    const align = [h && `horizontal="${h}"`, v && `vertical="${v}"`, wrap && 'wrapText="1"', rotate && `textRotation="${rotate}"`].filter(Boolean).join(' ');
    return `<xf numFmtId="0" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment ${align}/></xf>`;
  });
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    `<fonts count="${fonts.length}">${fonts.join('')}</fonts>` +
    `<fills count="${2 + fills.length}"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fills.join('')}</fills>` +
    `<borders count="${borders.length}">${borders.join('')}</borders>` +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    `<cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs>` +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
    '</styleSheet>'
  );
}

/** Текст частинами: перша — шрифтом клітинки, курсивні — тим самим кеглем без жирного */
function runsXml(runs: { text: string; italic?: boolean }[], style: CellStyle, fontName: string) {
  return runs
    .map((r) => {
      const t = `<t xml:space="preserve">${esc(r.text)}</t>`;
      return r.italic ? `<r><rPr><i/><sz val="${style.size}"/><rFont val="${esc(fontName)}"/><family val="1"/><charset val="204"/></rPr>${t}</r>` : `<r>${t}</r>`;
    })
    .join('');
}

function cellXml(c: Cell, s: number, fontName: string) {
  const v = c.value;
  if (v === null) return `<c r="${c.ref}" s="${s}"/>`;
  if (typeof v === 'number') return `<c r="${c.ref}" s="${s}"><v>${v}</v></c>`;
  if (typeof v === 'string') return `<c r="${c.ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
  if ('runs' in v) return `<c r="${c.ref}" s="${s}" t="inlineStr"><is>${runsXml(v.runs, c.style, fontName)}</is></c>`;
  return `<c r="${c.ref}" s="${s}"><f>${esc(v.formula)}</f><v>${v.value}</v></c>`;
}

function sheetXml(sh: Sheet, byCell: Map<Cell, number>) {
  const rows = new Map<number, Cell[]>();
  for (const c of sh.cells) rows.set(rowOf(c.ref), [...(rows.get(rowOf(c.ref)) ?? []), c]);
  for (const r of Object.keys(sh.heights).map(Number)) if (!rows.has(r)) rows.set(r, []);
  const rowXml = [...rows.keys()]
    .sort((a, b) => a - b)
    .map((r) => {
      const h = sh.heights[r];
      const cells = (rows.get(r) ?? []).sort((a, b) => colOf(a.ref) - colOf(b.ref)).map((c) => cellXml(c, byCell.get(c) ?? 0, sh.font));
      return `<row r="${r}"${h ? ` ht="${h}" customHeight="1"` : ''}>${cells.join('')}</row>`;
    });
  const cols = sh.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
  const m = sh.print.margins;
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
    '<sheetFormatPr defaultRowHeight="18"/>' +
    `<cols>${cols}</cols>` +
    `<sheetData>${rowXml.join('')}</sheetData>` +
    (sh.merges.length ? `<mergeCells count="${sh.merges.length}">${sh.merges.map((r) => `<mergeCell ref="${r}"/>`).join('')}</mergeCells>` : '') +
    (sh.print.centered ? '<printOptions horizontalCentered="1"/>' : '') +
    `<pageMargins left="${m.left}" right="${m.right}" top="${m.top}" bottom="${m.bottom}" header="0" footer="0"/>` +
    '<pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/>' +
    '</worksheet>'
  );
}

/** Книга з аркушів по порядку (шрифт — першого); формули Excel перераховує під час відкриття */
export function writeXlsx(sheets: Sheet[]): Buffer {
  const st = collectStyles(sheets.flatMap((sh) => sh.cells));
  const n = sheets.map((_, i) => i + 1);
  const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const pkg = 'http://schemas.openxmlformats.org/package/2006/relationships';
  return writeZip({
    '[Content_Types].xml':
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      n.map((i) => `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
    '_rels/.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml':
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="${main}" xmlns:r="${rel}"><sheets>${sheets.map((sh, i) => `<sheet name="${esc(sh.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>` +
      '<calcPr calcId="191028" fullCalcOnLoad="1"/></workbook>',
    'xl/_rels/workbook.xml.rels':
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${pkg}">` +
      n.map((i) => `<Relationship Id="rId${i}" Type="${rel}/worksheet" Target="worksheets/sheet${i}.xml"/>`).join('') +
      `<Relationship Id="rId${n.length + 1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': stylesXml(sheets[0].font, st),
    ...Object.fromEntries(sheets.map((sh, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(sh, st.byCell)])),
  });
}
