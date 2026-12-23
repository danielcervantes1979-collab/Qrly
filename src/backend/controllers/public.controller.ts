import type { Request, Response } from 'express';
import type { QrConfig } from '../../shared/types.ts';
import { generateQrOnServer } from '../services/qr.service.ts';
import { sanitizePlainText, sanitizeQrText } from '../utils/sanitize.ts';

/**
 * Controlador público — SIN autenticación requerida.
 * Protegido por rate limiting de 100 req / 15 min por IP y validación Zod.
 */
export async function generatePublicQrController(req: Request, res: Response): Promise<void> {
  try {
    const body = req.body as QrConfig;
    const sanitizedConfig: QrConfig = {
      ...body,
      content: sanitizeQrText(body.content),
      frameText: sanitizePlainText(body.frameText || '', 32),
    };

    const output = await generateQrOnServer(sanitizedConfig);
    res.status(200).json({
      success: true,
      ...output,
    });
  } catch (err) {
    console.error('[PublicQR] Error generando QR:', err);
    res.status(500).json({ error: 'No se pudo generar el código QR en este momento.' });
  }
}

export function validateLogoUploadController(req: Request, res: Response): void {
  if (!req.file) {
    res.status(400).json({ error: 'Archivo de logotipo requerido.' });
    return;
  }

  const base64 = req.file.buffer.toString('base64');
  const dataUrl = `data:${req.file.mimetype};base64,${base64}`;

  res.status(200).json({
    success: true,
    filename: req.file.filename,
    mimeType: req.file.mimetype,
    sizeBytes: req.file.size,
    dataUrl,
  });
}
