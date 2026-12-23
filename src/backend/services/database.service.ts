import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  ApiKeyRecord,
  ApiUsageLog,
  BillingCycle,
  PlanTier,
  QrConfig,
  SavedQrCode,
  SubscriptionRecord,
  UserProfile,
  WhiteLabelConfig,
} from '../../shared/types.ts';
import { decryptSensitiveField, encryptSensitiveField } from '../utils/crypto.ts';

/**
 * Capa de persistencia local estructurada (espejo del esquema PostgreSQL en database/schema.sql).
 * Cifra campos fiscales y referencias sensibles en reposo mediante AES-256-GCM.
 */

export interface StoredUser {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  regimenFiscalEnc: string | null;
  rfcEnc: string | null;
  razonSocialEnc: string | null;
  codigoPostal: string | null;
  createdAt: string;
}

export interface StoredApiKey {
  id: string;
  userId: string;
  label: string;
  keyHash: string;
  maskedKey: string;
  planName: PlanTier;
  monthlyLimit: number;
  usedThisMonth: number;
  active: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface StoredSubscription {
  id: string;
  userId: string;
  stripeCustomerIdEnc: string | null;
  stripeSubscriptionId: string | null;
  plan: PlanTier;
  cycle: BillingCycle;
  status: 'active' | 'trialing' | 'past_due' | 'canceled' | 'free';
  expiresAt: string | null;
  updatedAt: string;
}

interface RefreshTokenEntry {
  jti: string;
  userId: string;
  expiresAt: number;
}

interface DatabaseState {
  users: StoredUser[];
  apiKeys: StoredApiKey[];
  subscriptions: StoredSubscription[];
  qrCodes: SavedQrCode[];
  whiteLabelSettings: WhiteLabelConfig[];
  apiUsageLogs: ApiUsageLog[];
  refreshTokens: RefreshTokenEntry[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'qrly-db.json');

export const PLAN_LIMITS: Record<PlanTier, { monthlyApiLimit: number; subAccountsLimit: number }> = {
  gratis: { monthlyApiLimit: 100, subAccountsLimit: 0 },
  inicial: { monthlyApiLimit: 5000, subAccountsLimit: 1 },
  agencia: { monthlyApiLimit: 50000, subAccountsLimit: 10 },
  enterprise: { monthlyApiLimit: 500000, subAccountsLimit: 999 },
};

class DatabaseService {
  private state: DatabaseState;

  constructor() {
    this.state = this.loadState();
  }

  private loadState(): DatabaseState {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf8');
        const parsed = JSON.parse(raw) as Partial<DatabaseState>;
        return {
          users: parsed.users ?? [],
          apiKeys: parsed.apiKeys ?? [],
          subscriptions: parsed.subscriptions ?? [],
          qrCodes: parsed.qrCodes ?? [],
          whiteLabelSettings: parsed.whiteLabelSettings ?? [],
          apiUsageLogs: parsed.apiUsageLogs ?? [],
          refreshTokens: parsed.refreshTokens ?? [],
        };
      }
    } catch {
      // Si el archivo estuviera corrupto, iniciamos estado limpio seguro
    }
    return {
      users: [],
      apiKeys: [],
      subscriptions: [],
      qrCodes: [],
      whiteLabelSettings: [],
      apiUsageLogs: [],
      refreshTokens: [],
    };
  }

  private persist(): void {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tempPath = `${DB_FILE}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(this.state, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tempPath, DB_FILE);
  }

  public findUserByEmail(email: string): StoredUser | undefined {
    const normalized = email.trim().toLowerCase();
    return this.state.users.find((u) => u.email === normalized);
  }

  public findUserById(userId: string): StoredUser | undefined {
    return this.state.users.find((u) => u.id === userId);
  }

  public createUser(params: {
    email: string;
    passwordHash: string;
    name: string;
    regimenFiscal?: string;
    rfc?: string;
  }): StoredUser {
    const now = new Date().toISOString();
    const user: StoredUser = {
      id: crypto.randomUUID(),
      email: params.email.trim().toLowerCase(),
      passwordHash: params.passwordHash,
      name: params.name.trim(),
      regimenFiscalEnc: encryptSensitiveField(params.regimenFiscal || null),
      rfcEnc: encryptSensitiveField(params.rfc ? params.rfc.toUpperCase() : null),
      razonSocialEnc: null,
      codigoPostal: null,
      createdAt: now,
    };
    this.state.users.push(user);

    // Crear suscripción gratuita inicial y configuración marca blanca base
    this.state.subscriptions.push({
      id: crypto.randomUUID(),
      userId: user.id,
      stripeCustomerIdEnc: null,
      stripeSubscriptionId: null,
      plan: 'gratis',
      cycle: 'monthly',
      status: 'free',
      expiresAt: null,
      updatedAt: now,
    });

    this.state.whiteLabelSettings.push({
      userId: user.id,
      brandName: params.name.trim(),
      customDomain: '',
      primaryColor: '#1E40AF',
      hideQrlyBranding: false,
      supportEmail: user.email,
      subAccountsCount: 0,
      subAccountsLimit: PLAN_LIMITS.gratis.subAccountsLimit,
      updatedAt: now,
    });

    this.persist();
    return user;
  }

  public updateFiscalProfile(
    userId: string,
    data: { regimenFiscal: string; rfc: string; razonSocial: string; codigoPostal: string }
  ): UserProfile | null {
    const user = this.findUserById(userId);
    if (!user) return null;
    user.regimenFiscalEnc = encryptSensitiveField(data.regimenFiscal);
    user.rfcEnc = encryptSensitiveField(data.rfc.toUpperCase());
    user.razonSocialEnc = encryptSensitiveField(data.razonSocial);
    user.codigoPostal = data.codigoPostal;
    this.persist();
    return this.getUserProfile(userId);
  }

  public getUserProfile(userId: string): UserProfile | null {
    const user = this.findUserById(userId);
    if (!user) return null;
    const sub = this.getSubscriptionByUserId(userId);
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      createdAt: user.createdAt,
      regimenFiscal: decryptSensitiveField(user.regimenFiscalEnc),
      rfc: decryptSensitiveField(user.rfcEnc),
      razonSocial: decryptSensitiveField(user.razonSocialEnc),
      codigoPostal: user.codigoPostal,
      plan: sub?.plan ?? 'gratis',
      subscriptionStatus: sub?.status ?? 'free',
      subscriptionExpiresAt: sub?.expiresAt ?? null,
    };
  }

  public getSubscriptionByUserId(userId: string): SubscriptionRecord | null {
    const sub = this.state.subscriptions.find((s) => s.userId === userId);
    if (!sub) return null;
    return {
      id: sub.id,
      userId: sub.userId,
      stripeCustomerId: decryptSensitiveField(sub.stripeCustomerIdEnc),
      stripeSubscriptionId: sub.stripeSubscriptionId,
      plan: sub.plan,
      cycle: sub.cycle,
      status: sub.status,
      expiresAt: sub.expiresAt,
      updatedAt: sub.updatedAt,
    };
  }

  public updateSubscription(params: {
    userId: string;
    plan: PlanTier;
    cycle: BillingCycle;
    status: SubscriptionRecord['status'];
    stripeCustomerId?: string | null;
    stripeSubscriptionId?: string | null;
    expiresAt?: string | null;
  }): SubscriptionRecord {
    const now = new Date().toISOString();
    let sub = this.state.subscriptions.find((s) => s.userId === params.userId);
    if (!sub) {
      sub = {
        id: crypto.randomUUID(),
        userId: params.userId,
        stripeCustomerIdEnc: null,
        stripeSubscriptionId: null,
        plan: params.plan,
        cycle: params.cycle,
        status: params.status,
        expiresAt: params.expiresAt ?? null,
        updatedAt: now,
      };
      this.state.subscriptions.push(sub);
    } else {
      sub.plan = params.plan;
      sub.cycle = params.cycle;
      sub.status = params.status;
      if (params.stripeCustomerId !== undefined) {
        sub.stripeCustomerIdEnc = encryptSensitiveField(params.stripeCustomerId);
      }
      if (params.stripeSubscriptionId !== undefined) {
        sub.stripeSubscriptionId = params.stripeSubscriptionId;
      }
      sub.expiresAt = params.expiresAt ?? sub.expiresAt;
      sub.updatedAt = now;
    }

    // Actualizar límites de claves API y subcuentas de Marca Blanca al nuevo plan
    const limits = PLAN_LIMITS[params.plan];
    this.state.apiKeys.forEach((k) => {
      if (k.userId === params.userId) {
        k.planName = params.plan;
        k.monthlyLimit = limits.monthlyApiLimit;
      }
    });

    const wl = this.state.whiteLabelSettings.find((w) => w.userId === params.userId);
    if (wl) {
      wl.subAccountsLimit = limits.subAccountsLimit;
      wl.updatedAt = now;
    }

    this.persist();
    return this.getSubscriptionByUserId(params.userId)!;
  }

  public findSubscriptionByStripeId(stripeSubscriptionId: string): StoredSubscription | undefined {
    return this.state.subscriptions.find((s) => s.stripeSubscriptionId === stripeSubscriptionId);
  }

  // --- Refresh Tokens ---
  public saveRefreshToken(jti: string, userId: string, ttlSeconds: number): void {
    const now = Date.now();
    this.state.refreshTokens = this.state.refreshTokens.filter((t) => t.expiresAt > now);
    this.state.refreshTokens.push({
      jti,
      userId,
      expiresAt: now + ttlSeconds * 1000,
    });
    this.persist();
  }

  public hasRefreshToken(jti: string, userId: string): boolean {
    const now = Date.now();
    return this.state.refreshTokens.some(
      (t) => t.jti === jti && t.userId === userId && t.expiresAt > now
    );
  }

  public revokeRefreshToken(jti: string): void {
    this.state.refreshTokens = this.state.refreshTokens.filter((t) => t.jti !== jti);
    this.persist();
  }

  // --- API Keys ---
  public listApiKeys(userId: string): ApiKeyRecord[] {
    return this.state.apiKeys
      .filter((k) => k.userId === userId)
      .map((k) => ({
        id: k.id,
        userId: k.userId,
        label: k.label,
        maskedKey: k.maskedKey,
        planName: k.planName,
        monthlyLimit: k.monthlyLimit,
        usedThisMonth: k.usedThisMonth,
        active: k.active,
        createdAt: k.createdAt,
        lastUsedAt: k.lastUsedAt,
      }));
  }

  public createApiKey(params: {
    userId: string;
    label: string;
    keyHash: string;
    maskedKey: string;
  }): ApiKeyRecord {
    const sub = this.getSubscriptionByUserId(params.userId);
    const plan = sub?.plan ?? 'gratis';
    const record: StoredApiKey = {
      id: crypto.randomUUID(),
      userId: params.userId,
      label: params.label,
      keyHash: params.keyHash,
      maskedKey: params.maskedKey,
      planName: plan,
      monthlyLimit: PLAN_LIMITS[plan].monthlyApiLimit,
      usedThisMonth: 0,
      active: true,
      createdAt: new Date().toISOString(),
      lastUsedAt: null,
    };
    this.state.apiKeys.push(record);
    this.persist();
    return {
      id: record.id,
      userId: record.userId,
      label: record.label,
      maskedKey: record.maskedKey,
      planName: record.planName,
      monthlyLimit: record.monthlyLimit,
      usedThisMonth: record.usedThisMonth,
      active: record.active,
      createdAt: record.createdAt,
      lastUsedAt: record.lastUsedAt,
    };
  }

  public toggleApiKey(userId: string, keyId: string, active: boolean): ApiKeyRecord | null {
    const key = this.state.apiKeys.find((k) => k.id === keyId && k.userId === userId);
    if (!key) return null;
    key.active = active;
    this.persist();
    return {
      id: key.id,
      userId: key.userId,
      label: key.label,
      maskedKey: key.maskedKey,
      planName: key.planName,
      monthlyLimit: key.monthlyLimit,
      usedThisMonth: key.usedThisMonth,
      active: key.active,
      createdAt: key.createdAt,
      lastUsedAt: key.lastUsedAt,
    };
  }

  public findApiKeyByHash(keyHash: string): StoredApiKey | undefined {
    return this.state.apiKeys.find((k) => k.keyHash === keyHash);
  }

  public recordApiUsage(apiKeyId: string, userId: string, endpoint: string, statusCode: number, resolution: number): void {
    const key = this.state.apiKeys.find((k) => k.id === apiKeyId);
    if (key) {
      key.usedThisMonth += 1;
      key.lastUsedAt = new Date().toISOString();
    }
    this.state.apiUsageLogs.unshift({
      id: crypto.randomUUID(),
      apiKeyId,
      userId,
      endpoint,
      statusCode,
      resolution,
      createdAt: new Date().toISOString(),
    });
    // Conservar últimas 200 entradas por eficiencia
    if (this.state.apiUsageLogs.length > 200) {
      this.state.apiUsageLogs = this.state.apiUsageLogs.slice(0, 200);
    }
    this.persist();
  }

  public listApiUsageLogs(userId: string): ApiUsageLog[] {
    return this.state.apiUsageLogs.filter((l) => l.userId === userId).slice(0, 30);
  }

  // --- Saved QR Codes ---
  public listSavedQrs(userId: string): SavedQrCode[] {
    return this.state.qrCodes.filter((q) => q.userId === userId);
  }

  public saveQrCode(userId: string, name: string, config: QrConfig): SavedQrCode {
    const now = new Date().toISOString();
    const record: SavedQrCode = {
      id: crypto.randomUUID(),
      userId,
      name,
      config,
      scansCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    this.state.qrCodes.unshift(record);
    this.persist();
    return record;
  }

  public deleteQrCode(userId: string, qrId: string): boolean {
    const before = this.state.qrCodes.length;
    this.state.qrCodes = this.state.qrCodes.filter((q) => !(q.id === qrId && q.userId === userId));
    if (this.state.qrCodes.length !== before) {
      this.persist();
      return true;
    }
    return false;
  }

  // --- White Label Settings ---
  public getWhiteLabelSettings(userId: string): WhiteLabelConfig {
    let wl = this.state.whiteLabelSettings.find((w) => w.userId === userId);
    if (!wl) {
      const sub = this.getSubscriptionByUserId(userId);
      const plan = sub?.plan ?? 'gratis';
      wl = {
        userId,
        brandName: 'Mi Agencia',
        customDomain: '',
        primaryColor: '#1E40AF',
        hideQrlyBranding: false,
        supportEmail: '',
        subAccountsCount: 0,
        subAccountsLimit: PLAN_LIMITS[plan].subAccountsLimit,
        updatedAt: new Date().toISOString(),
      };
      this.state.whiteLabelSettings.push(wl);
      this.persist();
    }
    return wl;
  }

  public updateWhiteLabelSettings(
    userId: string,
    data: Pick<WhiteLabelConfig, 'brandName' | 'customDomain' | 'primaryColor' | 'hideQrlyBranding' | 'supportEmail'>
  ): WhiteLabelConfig {
    const wl = this.getWhiteLabelSettings(userId);
    wl.brandName = data.brandName;
    wl.customDomain = data.customDomain;
    wl.primaryColor = data.primaryColor;
    wl.hideQrlyBranding = data.hideQrlyBranding;
    wl.supportEmail = data.supportEmail;
    wl.updatedAt = new Date().toISOString();
    this.persist();
    return wl;
  }
}

export const dbService = new DatabaseService();
