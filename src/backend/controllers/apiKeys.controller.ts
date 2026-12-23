import type { Response } from 'express';
import type { QrConfig } from '../../shared/types.ts';
import type { AuthenticatedRequest } from '../middleware/auth.middleware.ts';
import { dbService } from '../services/database.service.ts';
import { generateQrOnServer } from '../services/qr.service.ts';
import { generateApiKeyRaw } from '../utils/crypto.ts';
import { sanitizePlainText, sanitizeQrText } from '../utils/sanitize.ts';

export function listApiKeysController(req: AuthenticatedRequest, res: Response): void {
  const userId = req.authUser!.userId;
  const apiKeys = dbService.listApiKeys(userId);
  const usageLogs = dbService.listApiUsageLogs(userId);

  res.status(200).json({
    apiKeys,
    usageLogs,
  });
}

export function createApiKeyController(req: AuthenticatedRequest, res: Response): void {
  const userId = req.authUser!.userId;
  const { label } = req.body as { label: string };

  const existing = dbService.listApiKeys(userId);
  if (existing.length >= 10) {
    res.status(400).json({ error: 'Alcanzaste el máximo de 10 claves API por cuenta.' });
    return;
  }

  const { rawKey, maskedKey, keyHash } = generateApiKeyRaw();
  const created = dbService.createApiKey({
    userId,
    label: sanitizePlainText(label, 50),
    keyHash,
    maskedKey,
  });

  res.status(201).json({
    apiKey: created,
    rawKey, // Se muestra una sola vez por seguridad
  });
}

export function toggleApiKeyController(req: AuthenticatedRequest, res: Response): void {
  const userId = req.authUser!.userId;
  const keyId = String(req.params.id || '');
  const { active } = req.body as { active: boolean };

  const updated = dbService.toggleApiKey(userId, keyId, active);
  if (!updated) {
    res.status(404).json({ error: 'Clave API no encontrada.' });
    return;
  }

  res.status(200).json({ apiKey: updated });
}

/**
 * Endpoint programático para clientes API (autenticado mediante X-API-Key).
 */
export async function generateApiQrController(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const keyRecord = req.apiKeyRecord!;
    const body = req.body as QrConfig;

    const sanitizedConfig: QrConfig = {
      ...body,
      content: sanitizeQrText(body.content),
      frameText: sanitizePlainText(body.frameText || '', 32),
    };

    const output = await generateQrOnServer(sanitizedConfig);
    dbService.recordApiUsage(
      keyRecord.id,
      keyRecord.userId,
      'POST /api/v1/qr',
      200,
      sanitizedConfig.resolution
    );

    res.status(200).json({
      success: true,
      ...output,
      quota: {
        usedThisMonth: keyRecord.usedThisMonth,
        monthlyLimit: keyRecord.monthlyLimit,
        plan: keyRecord.planName,
      },
    });
  } catch (err) {
    console.error('[APIv1] Error generando QR vía API Key:', err);
    res.status(500).json({ error: 'Error al generar el QR mediante API.' });
  }
}
