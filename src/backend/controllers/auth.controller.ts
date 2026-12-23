import crypto from 'crypto';
import type { Request, Response } from 'express';
import { dbService } from '../services/database.service.ts';
import {
  generateApiKeyRaw,
  hashPassword,
  REFRESH_TOKEN_TTL_SECONDS,
  signAccessToken,
  signRefreshToken,
  verifyPassword,
  verifyRefreshToken,
} from '../utils/crypto.ts';
import { sanitizePlainText } from '../utils/sanitize.ts';

const REFRESH_COOKIE_NAME = 'qrly_refresh';

function setRefreshCookie(res: Response, token: string): void {
  // En entornos embebidos HTTPS (iframe), SameSite=None; Secure; Partitioned; HttpOnly
  // garantiza que la cookie de refresco se envíe de forma segura sin exponerse a JS.
  const cookieParts = [
    `${REFRESH_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
    'Path=/api/auth',
    `Max-Age=${REFRESH_TOKEN_TTL_SECONDS}`,
  ];
  res.setHeader('Set-Cookie', cookieParts.join('; '));
}

function clearRefreshCookie(res: Response): void {
  const cookieParts = [
    `${REFRESH_COOKIE_NAME}=`,
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
    'Path=/api/auth',
    'Max-Age=0',
  ];
  res.setHeader('Set-Cookie', cookieParts.join('; '));
}

export async function registerController(req: Request, res: Response): Promise<void> {
  try {
    const { name, email, password, regimenFiscal, rfc } = req.body as {
      name: string;
      email: string;
      password: string;
      regimenFiscal?: string;
      rfc?: string;
    };

    const existing = dbService.findUserByEmail(email);
    if (existing) {
      res.status(409).json({ error: 'Ya existe una cuenta registrada con ese correo electrónico.' });
      return;
    }

    const passwordHash = await hashPassword(password);
    const user = dbService.createUser({
      name: sanitizePlainText(name, 80),
      email,
      passwordHash,
      regimenFiscal: regimenFiscal ? sanitizePlainText(regimenFiscal, 10) : undefined,
      rfc: rfc ? sanitizePlainText(rfc, 13).toUpperCase() : undefined,
    });

    // Crear automáticamente una clave API inicial para el usuario
    const { rawKey, maskedKey, keyHash } = generateApiKeyRaw();
    const initialApiKey = dbService.createApiKey({
      userId: user.id,
      label: 'Clave API Principal',
      keyHash,
      maskedKey,
    });

    const jti = crypto.randomUUID();
    dbService.saveRefreshToken(jti, user.id, REFRESH_TOKEN_TTL_SECONDS);
    const refreshToken = signRefreshToken(user.id, jti);
    const accessToken = signAccessToken(user.id, user.email);

    setRefreshCookie(res, refreshToken);

    const profile = dbService.getUserProfile(user.id);
    res.status(201).json({
      accessToken,
      user: profile,
      initialApiKey: {
        ...initialApiKey,
        rawKey, // Se entrega una única vez al crear la clave
      },
    });
  } catch (err) {
    console.error('[Auth] Error en registro:', err);
    res.status(500).json({ error: 'No se pudo completar el registro. Intenta nuevamente.' });
  }
}

export async function loginController(req: Request, res: Response): Promise<void> {
  try {
    const { email, password } = req.body as { email: string; password: string };
    const user = dbService.findUserByEmail(email);

    if (!user) {
      res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
      return;
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
      return;
    }

    const jti = crypto.randomUUID();
    dbService.saveRefreshToken(jti, user.id, REFRESH_TOKEN_TTL_SECONDS);
    const refreshToken = signRefreshToken(user.id, jti);
    const accessToken = signAccessToken(user.id, user.email);

    setRefreshCookie(res, refreshToken);

    const profile = dbService.getUserProfile(user.id);
    res.status(200).json({
      accessToken,
      user: profile,
    });
  } catch (err) {
    console.error('[Auth] Error en login:', err);
    res.status(500).json({ error: 'Error al iniciar sesión. Intenta de nuevo.' });
  }
}

export function refreshController(req: Request, res: Response): void {
  try {
    const rawCookie = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    if (!rawCookie) {
      res.status(401).json({ error: 'No hay sesión activa.' });
      return;
    }

    const payload = verifyRefreshToken(rawCookie);
    if (!dbService.hasRefreshToken(payload.jti, payload.sub)) {
      clearRefreshCookie(res);
      res.status(401).json({ error: 'Sesión expirada o revocada.' });
      return;
    }

    const user = dbService.findUserById(payload.sub);
    if (!user) {
      clearRefreshCookie(res);
      res.status(401).json({ error: 'Usuario no encontrado.' });
      return;
    }

    // Rotación de refresh token
    dbService.revokeRefreshToken(payload.jti);
    const nextJti = crypto.randomUUID();
    dbService.saveRefreshToken(nextJti, user.id, REFRESH_TOKEN_TTL_SECONDS);
    const nextRefreshToken = signRefreshToken(user.id, nextJti);
    const accessToken = signAccessToken(user.id, user.email);

    setRefreshCookie(res, nextRefreshToken);

    res.status(200).json({
      accessToken,
      user: dbService.getUserProfile(user.id),
    });
  } catch {
    clearRefreshCookie(res);
    res.status(401).json({ error: 'Sesión inválida.' });
  }
}

export function logoutController(req: Request, res: Response): void {
  const rawCookie = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
  if (rawCookie) {
    try {
      const payload = verifyRefreshToken(rawCookie);
      dbService.revokeRefreshToken(payload.jti);
    } catch {
      // Ignorar si ya expiró
    }
  }
  clearRefreshCookie(res);
  res.status(200).json({ success: true });
}
