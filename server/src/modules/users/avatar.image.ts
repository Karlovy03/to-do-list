import sharp from 'sharp';
import { badRequest } from '../../core/http-error';

export const AVATAR_MAX_MB = 5;
export const AVATAR_SIZE = 256;

/** Тип вирішують байти, а не браузер (як у «Шаблонах»): JPEG, PNG, WebP */
export function imageKind(buf: Buffer): 'jpeg' | 'png' | 'webp' | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.length >= 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}

/**
 * Фото з телефона → квадрат 256×256 WebP. Картинка малюється заново, тож метадані (GPS, час, модель телефона)
 * у результат не потрапляють; поворот з EXIF застосовується до того, як його відкинути.
 * Межа пікселів — щоб «маленький» файл не розгорнувся в гігабайти пам'яті.
 */
export async function toAvatar(buf: Buffer): Promise<Buffer> {
  if (!imageKind(buf)) throw badRequest('avatar_bad_format');
  try {
    return await sharp(buf, { limitInputPixels: 40_000_000, failOn: 'error', animated: false })
      .rotate()
      .resize(AVATAR_SIZE, AVATAR_SIZE, { fit: 'cover', position: 'attention' })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    throw badRequest('avatar_bad_image');
  }
}
