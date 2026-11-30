import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { imageKind, toAvatar } from './avatar.image';

const photo = (w: number, h: number, format: 'jpeg' | 'png' | 'webp') =>
  sharp({ create: { width: w, height: h, channels: 3, background: '#3462f6' } })[format]().toBuffer();

describe('фото людини', () => {
  it('робить квадрат 256×256 у WebP з будь-якого з трьох форматів', async () => {
    for (const f of ['jpeg', 'png', 'webp'] as const) {
      const meta = await sharp(await toAvatar(await photo(1200, 800, f))).metadata();
      expect([meta.format, meta.width, meta.height]).toEqual(['webp', 256, 256]);
    }
  });

  it('прибирає дані про місце й час зйомки', async () => {
    const withExif = await sharp({ create: { width: 400, height: 400, channels: 3, background: '#fff' } })
      .withExif({ IFD0: { Make: 'Phone', Model: 'X' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '50/1 27/1 0/1' } })
      .jpeg()
      .toBuffer();
    expect((await sharp(withExif).metadata()).exif).toBeDefined();
    const meta = await sharp(await toAvatar(withExif)).metadata();
    expect(meta.exif).toBeUndefined();
    expect(meta.xmp).toBeUndefined();
  });

  it('не приймає інші файли — за байтами, а не за назвою', async () => {
    expect(imageKind(Buffer.from('%PDF-1.7 ...'))).toBeNull();
    expect(imageKind(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeNull();
    await expect(toAvatar(Buffer.from('GIF89a......'))).rejects.toMatchObject({ code: 'avatar_bad_format' });
  });

  it('пошкоджений файл із правильним підписом — помилка, а не падіння', async () => {
    const broken = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 7)]);
    await expect(toAvatar(broken)).rejects.toMatchObject({ code: 'avatar_bad_image' });
  });
});
