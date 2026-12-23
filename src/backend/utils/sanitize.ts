/**
 * Utilidades de sanitización de entradas y validación de archivos binarios.
 * Previene ataques XSS y subida de archivos maliciosos disfrazados de imágenes.
 */

const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/g;

export function sanitizePlainText(input: string, maxLength = 200): string {
  return input
    .replace(CONTROL_CHAR_REGEX, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeQrText(input: string): string {
  return input.replace(CONTROL_CHAR_REGEX, '').trim().slice(0, 2048);
}

/**
 * Verifica los magic bytes reales de un buffer para confirmar que es PNG o JPEG.
 * Nunca confía únicamente en la extensión o Content-Type declarado por el cliente.
 */
export function detectImageMimeFromMagicBytes(buffer: Buffer): 'image/png' | 'image/jpeg' | null {
  if (!buffer || buffer.length < 8) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;
  if (isPng) return 'image/png';

  // JPEG: FF D8 FF
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (isJpeg) return 'image/jpeg';

  return null;
}
