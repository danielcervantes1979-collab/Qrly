import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { detectImageMimeFromMagicBytes } from '../utils/sanitize.ts';

/**
 * Middleware seguro para subida de logotipos:
 * - Almacenamiento en memoria (nunca escribe archivos ejecutables al disco público)
 * - Límite estricto de 2 MB
 * - Validación de tipo MIME declarado + magic bytes binarios reales (PNG/JPG únicamente)
 * - Renombrado automático con UUID criptográfico
 */

const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2 MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_LOGO_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/png', 'image/jpeg', 'image/jpg'];
    if (!allowed.includes(file.mimetype)) {
      cb(new Error('Solo se permiten imágenes PNG o JPG'));
      return;
    }
    cb(null, true);
  },
});

export const uploadLogoMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  const single = upload.single('logo');
  single(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({ error: 'El logotipo no puede superar los 2 MB' });
        return;
      }
      res.status(400).json({ error: 'Error al procesar el archivo subido' });
      return;
    }
    if (err instanceof Error) {
      res.status(400).json({ error: err.message });
      return;
    }

    if (!req.file) {
      res.status(400).json({ error: 'No se recibió ningún archivo de imagen' });
      return;
    }

    // Verificación por magic bytes reales para evitar archivos falsificados
    const detectedMime = detectImageMimeFromMagicBytes(req.file.buffer);
    if (!detectedMime) {
      res.status(400).json({
        error: 'El archivo no corresponde a una imagen PNG o JPG válida',
      });
      return;
    }

    // Renombrado seguro sin conservar el nombre original del cliente
    const ext = detectedMime === 'image/png' ? 'png' : 'jpg';
    req.file.filename = `${crypto.randomUUID()}.${ext}`;
    req.file.mimetype = detectedMime;
    next();
  });
};
