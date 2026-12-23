import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';

/**
 * Gestión criptográfica de contraseñas, JWT, claves API y cifrado en reposo (AES-256-GCM).
 * Las claves de firma y cifrado se leen exclusivamente desde variables de entorno;
 * si no existen en entorno local, se generan en memoria de forma efímera por proceso.
 */

const ACCESS_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || crypto.randomBytes(32).toString('hex');
const ENCRYPTION_MASTER = process.env.DATA_ENCRYPTION_KEY || ACCESS_SECRET;
const ENCRYPTION_KEY = crypto.scryptSync(ENCRYPTION_MASTER, 'qrly-salt-v1', 32);

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60; // 15 minutos
export const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 días

export interface AccessTokenPayload {
  sub: string;
  email: string;
  type: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  jti: string;
  type: 'refresh';
}

export async function hashPassword(plainPassword: string): Promise<string> {
  // bcrypt con costo 12 para protección contra fuerza bruta
  return bcrypt.hash(plainPassword, 12);
}

export async function verifyPassword(plainPassword: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plainPassword, hash);
}

export function signAccessToken(userId: string, email: string): string {
  const payload: AccessTokenPayload = { sub: userId, email, type: 'access' };
  return jwt.sign(payload, ACCESS_SECRET, {
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    issuer: 'qrly-api',
    audience: 'qrly-web',
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, ACCESS_SECRET, {
    issuer: 'qrly-api',
    audience: 'qrly-web',
  }) as AccessTokenPayload;
  if (!decoded || decoded.type !== 'access' || !decoded.sub) {
    throw new Error('Token de acceso inválido');
  }
  return decoded;
}

export function signRefreshToken(userId: string, tokenId: string): string {
  const payload: RefreshTokenPayload = { sub: userId, jti: tokenId, type: 'refresh' };
  return jwt.sign(payload, REFRESH_SECRET, {
    expiresIn: REFRESH_TOKEN_TTL_SECONDS,
    issuer: 'qrly-api',
    audience: 'qrly-refresh',
  });
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  const decoded = jwt.verify(token, REFRESH_SECRET, {
    issuer: 'qrly-api',
    audience: 'qrly-refresh',
  }) as RefreshTokenPayload;
  if (!decoded || decoded.type !== 'refresh' || !decoded.sub || !decoded.jti) {
    throw new Error('Token de refresco inválido');
  }
  return decoded;
}

/**
 * Cifrado AES-256-GCM para datos fiscales y referencias sensibles antes de persistir.
 */
export function encryptSensitiveField(plaintext: string | null | undefined): string | null {
  if (!plaintext) return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', ENCRYPTION_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSensitiveField(ciphertext: string | null | undefined): string | null {
  if (!ciphertext) return null;
  const parts = ciphertext.split(':');
  if (parts.length !== 3) return null;
  try {
    const iv = Buffer.from(parts[0], 'hex');
    const tag = Buffer.from(parts[1], 'hex');
    const encrypted = Buffer.from(parts[2], 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', ENCRYPTION_KEY, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return null;
  }
}

export function generateApiKeyRaw(): { rawKey: string; maskedKey: string; keyHash: string } {
  const randomPart = crypto.randomBytes(24).toString('hex');
  const rawKey = `qrly_live_${randomPart}`;
  const maskedKey = `qrly_live_••••••••${randomPart.slice(-6)}`;
  const keyHash = hashApiKey(rawKey);
  return { rawKey, maskedKey, keyHash };
}

export function hashApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey).digest('hex');
}
