import type { NextFunction, Request, Response } from 'express';
import { dbService, type StoredApiKey } from '../services/database.service.ts';
import { hashApiKey, verifyAccessToken } from '../utils/crypto.ts';

export interface AuthenticatedRequest extends Request {
  authUser?: {
    userId: string;
    email: string;
  };
  apiKeyRecord?: StoredApiKey;
}

/**
 * Middleware de autenticación JWT.
 * SIEMPRE extrae el ID de usuario desde el token verificado en el servidor,
 * NUNCA desde el cuerpo o parámetros enviados por el cliente.
 */
export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.header('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Autenticación requerida' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Token de acceso faltante' });
    return;
  }

  try {
    const payload = verifyAccessToken(token);
    const user = dbService.findUserById(payload.sub);
    if (!user) {
      res.status(401).json({ error: 'Sesión inválida o usuario inexistente' });
      return;
    }
    req.authUser = {
      userId: user.id,
      email: user.email,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Token expirado o inválido' });
  }
}

/**
 * Middleware de autenticación para clientes de la API REST mediante encabezado X-API-Key.
 * Verifica estado activo y cuota mensual del plan.
 */
export function requireApiKey(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const rawKey = req.header('X-API-Key')?.trim();
  if (!rawKey || !rawKey.startsWith('qrly_live_')) {
    res.status(401).json({ error: 'Clave API inválida o faltante en el encabezado X-API-Key' });
    return;
  }

  const keyHash = hashApiKey(rawKey);
  const record = dbService.findApiKeyByHash(keyHash);
  if (!record) {
    res.status(401).json({ error: 'Clave API no reconocida' });
    return;
  }

  if (!record.active) {
    res.status(403).json({ error: 'Esta clave API ha sido desactivada' });
    return;
  }

  if (record.usedThisMonth >= record.monthlyLimit) {
    res.status(429).json({
      error: 'Has alcanzado el límite mensual de tu plan API. Actualiza tu plan para continuar.',
    });
    return;
  }

  req.apiKeyRecord = record;
  next();
}
