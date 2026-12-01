import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { writeXlsx, type Sheet } from './workbook';

const sheet = (name: string): Sheet => ({
  name, font: 'Times New Roman', widths: [10], heights: {}, merges: [],
  cells: [{ ref: 'A1', value: name, style: { size: 14 } }],
  print: { margins: { left: 0.5, right: 0.5, top: 0.5, bottom: 0.5 }, centered: false },
});

/** Вміст частини книги: ім'я з локального заголовка ZIP, далі стиснені дані */
function part(zip: Buffer, name: string) {
  for (let at = zip.indexOf('PK\x03\x04'); at >= 0; at = zip.indexOf('PK\x03\x04', at + 4)) {
    const size = zip.readUInt32LE(at + 18);
    const nameLen = zip.readUInt16LE(at + 26);
    if (zip.subarray(at + 30, at + 30 + nameLen).toString() !== name) continue;
    return zlib.inflateRawSync(zip.subarray(at + 30 + nameLen, at + 30 + nameLen + size)).toString();
  }
  return null;
}

describe('книга .xlsx', () => {
  it('аркуш на кожен день — по порядку, кожен своїм файлом і зв’язком', () => {
    const zip = writeXlsx([sheet('01.12.2026'), sheet('02.12.2026')]);
    expect(part(zip, 'xl/workbook.xml')).toContain('<sheet name="01.12.2026" sheetId="1" r:id="rId1"/><sheet name="02.12.2026" sheetId="2" r:id="rId2"/>');
    expect(part(zip, 'xl/_rels/workbook.xml.rels')).toContain('Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles"');
    expect(part(zip, 'xl/worksheets/sheet2.xml')).toContain('02.12.2026');
    expect(part(zip, 'xl/worksheets/sheet3.xml')).toBeNull();
  });
});
