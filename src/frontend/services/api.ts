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

/**
 * Cliente HTTP del frontend.
 * El token JWT de acceso vive EXCLUSIVAMENTE en memoria JS (nunca en localStorage/sessionStorage).
 * El token de refresco reside en cookie HttpOnly manejada por el servidor.
 */

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

let memoryAccessToken: string | null = null;

export function setAccessToken(token: string | null): void {
  memoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return memoryAccessToken;
}

export class ApiError extends Error {
  status: number;
  field?: string;
  constructor(message: string, status: number, field?: string) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

async function refreshSessionToken(): Promise<string | null> {
  try {
    const res = await fetch(`${API_BASE}/api/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'X-Requested-With': 'QrlyApp',
      },
    });
    if (!res.ok) {
      memoryAccessToken = null;
      return null;
    }
    const data = (await res.json()) as { accessToken?: string };
    memoryAccessToken = data.accessToken ?? null;
    return memoryAccessToken;
  } catch {
    memoryAccessToken = null;
    return null;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  requiresAuth = false,
  retryOn401 = true
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Requested-With', 'QrlyApp');

  if (requiresAuth && memoryAccessToken) {
    headers.set('Authorization', `Bearer ${memoryAccessToken}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (response.status === 401 && requiresAuth && retryOn401) {
    const newToken = await refreshSessionToken();
    if (newToken) {
      return request<T>(path, options, requiresAuth, false);
    }
  }

  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    throw new ApiError(
      (typeof data.error === 'string' && data.error) || 'Error en la solicitud',
      response.status,
      typeof data.field === 'string' ? data.field : undefined
    );
  }

  return data as T;
}

export const apiClient = {
  // Público
  generatePublicQr(config: QrConfig) {
    return request<{
      success: boolean;
      pngDataUrl: string;
      svg: string;
      resolution: number;
      errorCorrectionLevel: string;
    }>('/api/public/generate-qr', {
      method: 'POST',
      body: JSON.stringify(config),
    });
  },

  validateLogoUpload(file: File) {
    const form = new FormData();
    form.append('logo', file);
    return request<{
      success: boolean;
      filename: string;
      mimeType: string;
      sizeBytes: number;
      dataUrl: string;
    }>('/api/public/validate-logo', {
      method: 'POST',
      body: form,
    });
  },

  // Autenticación
  async register(payload: {
    name: string;
    email: string;
    password: string;
    regimenFiscal?: string;
    rfc?: string;
  }) {
    const data = await request<{
      accessToken: string;
      user: UserProfile;
      initialApiKey?: ApiKeyRecord & { rawKey: string };
    }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    memoryAccessToken = data.accessToken;
    return data;
  },

  async login(payload: { email: string; password: string }) {
    const data = await request<{
      accessToken: string;
      user: UserProfile;
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    memoryAccessToken = data.accessToken;
    return data;
  },

  async tryRestoreSession(): Promise<UserProfile | null> {
    try {
      const res = await fetch(`${API_BASE}/api/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Requested-With': 'QrlyApp' },
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { accessToken?: string; user?: UserProfile };
      if (data.accessToken && data.user) {
        memoryAccessToken = data.accessToken;
        return data.user;
      }
      return null;
    } catch {
      return null;
    }
  },

  async logout() {
    await request<{ success: boolean }>('/api/auth/logout', { method: 'POST' });
    memoryAccessToken = null;
  },

  // Cuenta privada
  getProfile() {
    return request<{ user: UserProfile; subscription: SubscriptionRecord | null }>(
      '/api/account/profile',
      { method: 'GET' },
      true
    );
  },

  updateFiscalProfile(payload: {
    regimenFiscal: string;
    rfc: string;
    razonSocial: string;
    codigoPostal: string;
  }) {
    return request<{ user: UserProfile }>(
      '/api/account/fiscal',
      { method: 'PUT', body: JSON.stringify(payload) },
      true
    );
  },

  getSavedQrs() {
    return request<{ qrCodes: SavedQrCode[] }>('/api/qr-codes', { method: 'GET' }, true);
  },

  saveQr(name: string, config: QrConfig) {
    return request<{ qrCode: SavedQrCode }>(
      '/api/qr-codes',
      { method: 'POST', body: JSON.stringify({ name, config }) },
      true
    );
  },

  deleteQr(id: string) {
    return request<{ success: boolean }>(
      `/api/qr-codes/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      true
    );
  },

  // API Keys
  getApiKeys() {
    return request<{ apiKeys: ApiKeyRecord[]; usageLogs: ApiUsageLog[] }>(
      '/api/api-keys',
      { method: 'GET' },
      true
    );
  },

  createApiKey(label: string) {
    return request<{ apiKey: ApiKeyRecord; rawKey: string }>(
      '/api/api-keys',
      { method: 'POST', body: JSON.stringify({ label }) },
      true
    );
  },

  toggleApiKey(id: string, active: boolean) {
    return request<{ apiKey: ApiKeyRecord }>(
      `/api/api-keys/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify({ active }) },
      true
    );
  },

  async testApiKeyEndpoint(rawKey: string, content: string) {
    const res = await fetch(`${API_BASE}/api/v1/qr`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': rawKey,
      },
      body: JSON.stringify({
        content,
        fgColor: '#1E40AF',
        bgColor: '#FFFFFF',
        dotShape: 'round',
        eyeStyle: 'rounded',
        logoSize: 22,
        frameText: '',
        framePos: 'none',
        resolution: 512,
      }),
    });
    const data = (await res.json()) as {
      error?: string;
      pngDataUrl?: string;
      quota?: { usedThisMonth: number; monthlyLimit: number; plan: string };
    };
    if (!res.ok) {
      throw new ApiError(data.error || 'Error probando API Key', res.status);
    }
    return data;
  },

  // Marca Blanca & Stripe
  getWhiteLabel() {
    return request<{ whiteLabel: WhiteLabelConfig }>('/api/white-label', { method: 'GET' }, true);
  },

  updateWhiteLabel(payload: {
    brandName: string;
    customDomain: string;
    primaryColor: string;
    hideQrlyBranding: boolean;
    supportEmail: string;
  }) {
    return request<{ whiteLabel: WhiteLabelConfig }>(
      '/api/white-label',
      { method: 'PUT', body: JSON.stringify(payload) },
      true
    );
  },

  createCheckoutSession(plan: Exclude<PlanTier, 'gratis'>, cycle: BillingCycle) {
    return request<{ configured: boolean; checkoutUrl?: string; message?: string }>(
      '/api/billing/create-checkout-session',
      { method: 'POST', body: JSON.stringify({ plan, cycle }) },
      true
    );
  },

  syncCfdiProfile() {
    return request<{ configured: boolean; status: string; message: string; invoiceId?: string }>(
      '/api/billing/cfdi-sync',
      { method: 'POST' },
      true
    );
  },
};
