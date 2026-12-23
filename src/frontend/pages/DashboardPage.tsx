import React, { useCallback, useEffect, useState } from 'react';
import type {
  ApiKeyRecord,
  ApiUsageLog,
  QrConfig,
  SavedQrCode,
  WhiteLabelConfig,
} from '../../shared/types.ts';
import { cfdiProfileSchema, whiteLabelSchema } from '../../shared/validation.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { apiClient, ApiError } from '../services/api.ts';

export type DashboardTab = 'qrs' | 'api' | 'whitelabel';

interface DashboardPageProps {
  initialTab?: DashboardTab;
  onCreateNewQr: (preset?: QrConfig) => void;
  onOpenPricing: () => void;
}

const REGIMENES_SAT = [
  { code: '601', label: '601 — General de Ley Personas Morales' },
  { code: '612', label: '612 — Personas Físicas con Actividades Empresariales' },
  { code: '626', label: '626 — Régimen Simplificado de Confianza (RESICO)' },
  { code: '605', label: '605 — Sueldos y Salarios' },
];

export const DashboardPage: React.FC<DashboardPageProps> = ({
  initialTab = 'qrs',
  onCreateNewQr,
  onOpenPricing,
}) => {
  const { user, logout, refreshProfile, newlyIssuedApiKey, clearNewlyIssuedApiKey } = useAuth();

  const [tab, setTab] = useState<DashboardTab>(initialTab);
  const [loadingData, setLoadingData] = useState(true);

  const [savedQrs, setSavedQrs] = useState<SavedQrCode[]>([]);
  const [qrSearch, setQrSearch] = useState('');

  const [apiKeys, setApiKeys] = useState<ApiKeyRecord[]>([]);
  const [usageLogs, setUsageLogs] = useState<ApiUsageLog[]>([]);
  const [newKeyLabel, setNewKeyLabel] = useState('');
  const [revealedRawKey, setRevealedRawKey] = useState<string | null>(newlyIssuedApiKey);
  const [apiKeyBusy, setApiKeyBusy] = useState(false);

  // Prueba en vivo de API Key
  const [testKeyInput, setTestKeyInput] = useState(newlyIssuedApiKey || '');
  const [testContentInput, setTestContentInput] = useState('https://qrly.app/api-test');
  const [testQrResult, setTestQrResult] = useState<string | null>(null);
  const [testQrMsg, setTestQrMsg] = useState<string | null>(null);

  // Marca Blanca
  const [whiteLabel, setWhiteLabel] = useState<WhiteLabelConfig | null>(null);
  const [wlBrandName, setWlBrandName] = useState('');
  const [wlDomain, setWlDomain] = useState('');
  const [wlColor, setWlColor] = useState('#1E40AF');
  const [wlHideBranding, setWlHideBranding] = useState(false);
  const [wlSupportEmail, setWlSupportEmail] = useState('');
  const [wlStatus, setWlStatus] = useState<string | null>(null);

  // Facturación CFDI México
  const [rfc, setRfc] = useState(user?.rfc || '');
  const [razonSocial, setRazonSocial] = useState(user?.razonSocial || '');
  const [regimenFiscal, setRegimenFiscal] = useState(user?.regimenFiscal || '612');
  const [codigoPostal, setCodigoPostal] = useState(user?.codigoPostal || '');
  const [cfdiStatus, setCfdiStatus] = useState<string | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (newlyIssuedApiKey) {
      setRevealedRawKey(newlyIssuedApiKey);
      setTestKeyInput(newlyIssuedApiKey);
    }
  }, [newlyIssuedApiKey]);

  const loadDashboardData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [qrsRes, keysRes, wlRes] = await Promise.all([
        apiClient.getSavedQrs(),
        apiClient.getApiKeys(),
        apiClient.getWhiteLabel(),
      ]);
      setSavedQrs(qrsRes.qrCodes);
      setApiKeys(keysRes.apiKeys);
      setUsageLogs(keysRes.usageLogs);
      setWhiteLabel(wlRes.whiteLabel);
      setWlBrandName(wlRes.whiteLabel.brandName);
      setWlDomain(wlRes.whiteLabel.customDomain);
      setWlColor(wlRes.whiteLabel.primaryColor);
      setWlHideBranding(wlRes.whiteLabel.hideQrlyBranding);
      setWlSupportEmail(wlRes.whiteLabel.supportEmail);
    } catch {
      // Manejado por AuthContext si expiró sesión
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  if (!user) return null;

  const totalApiUsed = apiKeys.reduce((acc, k) => acc + k.usedThisMonth, 0);
  const maxMonthlyLimit = apiKeys[0]?.monthlyLimit ?? 100;

  const filteredQrs = savedQrs.filter((qr) => {
    const q = qrSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      qr.name.toLowerCase().includes(q) || qr.config.content.toLowerCase().includes(q)
    );
  });

  const handleDeleteQr = async (id: string) => {
    try {
      await apiClient.deleteQr(id);
      setSavedQrs((prev) => prev.filter((item) => item.id !== id));
    } catch {
      // ignore
    }
  };

  const handleCreateApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newKeyLabel.trim().length < 2) return;
    setApiKeyBusy(true);
    try {
      const res = await apiClient.createApiKey(newKeyLabel.trim());
      setApiKeys((prev) => [...prev, res.apiKey]);
      setRevealedRawKey(res.rawKey);
      setTestKeyInput(res.rawKey);
      setNewKeyLabel('');
    } catch (err) {
      setTestQrMsg(err instanceof ApiError ? err.message : 'No se pudo crear la clave API');
    } finally {
      setApiKeyBusy(false);
    }
  };

  const handleToggleApiKey = async (key: ApiKeyRecord) => {
    try {
      const res = await apiClient.toggleApiKey(key.id, !key.active);
      setApiKeys((prev) => prev.map((k) => (k.id === key.id ? res.apiKey : k)));
    } catch {
      // ignore
    }
  };

  const handleTestApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setTestQrMsg(null);
    setTestQrResult(null);
    try {
      const res = await apiClient.testApiKeyEndpoint(testKeyInput.trim(), testContentInput.trim());
      setTestQrResult(res.pngDataUrl || null);
      setTestQrMsg(
        `Respuesta 200 OK · Uso actual: ${res.quota?.usedThisMonth ?? 0} / ${res.quota?.monthlyLimit ?? 0}`
      );
      const keysRes = await apiClient.getApiKeys();
      setApiKeys(keysRes.apiKeys);
      setUsageLogs(keysRes.usageLogs);
    } catch (err) {
      setTestQrMsg(err instanceof ApiError ? err.message : 'Error al probar la clave API');
    }
  };

  const handleSaveWhiteLabel = async (e: React.FormEvent) => {
    e.preventDefault();
    setWlStatus(null);
    const parsed = whiteLabelSchema.safeParse({
      brandName: wlBrandName,
      customDomain: wlDomain,
      primaryColor: wlColor,
      hideQrlyBranding: wlHideBranding,
      supportEmail: wlSupportEmail,
    });
    if (!parsed.success) {
      setWlStatus(parsed.error.issues[0]?.message || 'Verifica los campos de Marca Blanca');
      return;
    }
    try {
      const res = await apiClient.updateWhiteLabel(parsed.data);
      setWhiteLabel(res.whiteLabel);
      setWlStatus('Configuración de Marca Blanca guardada correctamente.');
    } catch (err) {
      setWlStatus(err instanceof ApiError ? err.message : 'No se pudo guardar la configuración.');
    }
  };

  const handleSaveFiscal = async (e: React.FormEvent) => {
    e.preventDefault();
    setCfdiStatus(null);
    const parsed = cfdiProfileSchema.safeParse({
      regimenFiscal,
      rfc: rfc.toUpperCase(),
      razonSocial,
      codigoPostal,
    });
    if (!parsed.success) {
      setCfdiStatus(parsed.error.issues[0]?.message || 'Verifica tus datos fiscales');
      return;
    }
    try {
      await apiClient.updateFiscalProfile(parsed.data);
      await refreshProfile();
      const cfdiRes = await apiClient.syncCfdiProfile();
      setCfdiStatus(cfdiRes.message);
    } catch (err) {
      setCfdiStatus(err instanceof ApiError ? err.message : 'Error guardando datos fiscales');
    }
  };

  const planDisplay: Record<string, string> = {
    gratis: 'Plan Gratuito',
    inicial: 'Plan Inicial',
    agencia: 'Plan Agencia',
    enterprise: 'Plan Enterprise',
  };

  return (
    <section className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-6 sm:gap-8">
      {/* Encabezado de bienvenida + CTA principal */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-[28px] leading-[34px] lg:text-[36px] lg:leading-[44px] font-bold text-on-surface dark:text-[#E2E3E3]">
              Mi Cuenta
            </h1>
            <span className="font-label text-[13px] font-semibold text-primary dark:text-[#3B82F6]">
              {planDisplay[user.plan] || user.plan}
            </span>
          </div>
          <p className="font-body text-[16px] text-on-surface-variant dark:text-[#C4C7C7]">
            Hola, {user.name} · {user.email}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onCreateNewQr()}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-primary dark:bg-[#3B82F6] text-on-primary shadow-md hover:bg-brand-vibrant dark:hover:bg-[#2563EB] font-label text-[14px] font-semibold transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              add
            </span>
            <span>Crear nuevo QR</span>
          </button>

          <button
            type="button"
            onClick={() => logout()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-lg bg-surface dark:bg-[#242728] border border-outline-variant dark:border-[#444749] text-on-surface-variant dark:text-[#C4C7C7] hover:text-error hover:border-error font-label text-[13px] font-semibold transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              logout
            </span>
            <span>Cerrar sesión</span>
          </button>
        </div>
      </div>

      {/* Métricas de cuenta */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-stretch">
        <article className="bg-surface dark:bg-[#242728] border border-outline-variant dark:border-[#444749] rounded-xl p-6 shadow-sm flex flex-col gap-1 transition-colors duration-300 ease-in-out">
          <span className="font-label text-[13px] font-semibold text-on-surface-variant dark:text-[#C4C7C7]">
            Códigos QR guardados
          </span>
          <span className="font-display text-[32px] leading-[40px] font-bold text-on-surface dark:text-[#E2E3E3] tabular-nums">
            {savedQrs.length}
          </span>
          <span className="font-body text-[12px] text-primary dark:text-[#3B82F6]">
            Listos para editar o exportar
          </span>
        </article>

        <article className="bg-surface dark:bg-[#242728] border border-outline-variant dark:border-[#444749] rounded-xl p-6 shadow-sm flex flex-col gap-1 transition-colors duration-300 ease-in-out">
          <span className="font-label text-[13px] font-semibold text-on-surface-variant dark:text-[#C4C7C7]">
            Uso mensual de API
          </span>
          <span className="font-display text-[32px] leading-[40px] font-bold text-on-surface dark:text-[#E2E3E3] tabular-nums">
            {totalApiUsed} / {maxMonthlyLimit}
          </span>
          <span className="font-body text-[12px] text-primary dark:text-[#3B82F6]">
            {apiKeys.filter((k) => k.active).length} claves API activas
          </span>
        </article>

        <article className="bg-surface dark:bg-[#242728] border border-outline-variant dark:border-[#444749] rounded-xl p-6 shadow-sm flex flex-col gap-1 transition-colors duration-300 ease-in-out">
          <span className="font-label text-[13px] font-semibold text-on-surface-variant dark:text-[#C4C7C7]">
            Subcuentas Marca Blanca
          </span>
          <span className="font-display text-[32px] leading-[40px] font-bold text-on-surface dark:text-[#E2E3E3] tabular-nums">
            {whiteLabel?.subAccountsCount ?? 0} / {whiteLabel?.subAccountsLimit ?? 0}
          </span>
          <span className="font-body text-[12px] text-on-surface-variant dark:text-[#C4C7C7] truncate">
            {whiteLabel?.customDomain
              ? `Dominio: ${whiteLabel.customDomain}`
              : 'Sin dominio personalizado aún'}
          </span>
        </article>
      </div>

      {/* Navegación interna de paneles */}
      <div
        role="tablist"
        aria-label="Secciones de la cuenta"
        className="inline-flex flex-wrap gap-1 p-1 bg-surface dark:bg-[#242728] rounded-md border border-outline-variant dark:border-[#444749] self-start"
      >
        <button
          role="tab"
          aria-selected={tab === 'qrs'}
          type="button"
          onClick={() => setTab('qrs')}
          className={`px-4 py-2 rounded-sm font-label text-[13px] font-semibold cursor-pointer transition-colors duration-200 ${
            tab === 'qrs'
              ? 'bg-[#1E40AF] dark:bg-[#3B82F6] text-white'
              : 'text-on-surface-variant dark:text-[#C4C7C7] hover:text-on-surface dark:hover:text-[#E2E3E3]'
          }`}
        >
          Mis QRs guardados
        </button>
        <button
          role="tab"
          aria-selected={tab === 'api'}
          type="button"
          onClick={() => setTab('api')}
          className={`px-4 py-2 rounded-sm font-label text-[13px] font-semibold cursor-pointer transition-colors duration-200 ${
            tab === 'api'
              ? 'bg-[#1E40AF] dark:bg-[#3B82F6] text-white'
              : 'text-on-surface-variant dark:text-[#C4C7C7] hover:text-on-surface dark:hover:text-[#E2E3E3]'
          }`}
        >
          Panel Cliente API
        </button>
        <button
          role="tab"
          aria-selected={tab === 'whitelabel'}
          type="button"
          onClick={() => setTab('whitelabel')}
          className={`px-4 py-2 rounded-sm font-label text-[13px] font-semibold cursor-pointer transition-colors duration-200 ${
            tab === 'whitelabel'
              ? 'bg-[#1E40AF] dark:bg-[#3B82F6] text-white'
              : 'text-on-surface-variant dark:text-[#C4C7C7] hover:text-on-surface dark:hover:text-[#E2E3E3]'
          }`}
        >
          Marca Blanca y Facturación
        </button>
      </div>

      {/* TAB 1: MIS QRS */}
      {tab === 'qrs' && (
        <article className="bg-surface dark:bg-[#242728] border border-outline-variant dark:border-[#444749] rounded-xl p-6 shadow-sm flex flex-col gap-6 qr-panel-animate transition-colors duration-300 ease-in-out">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-col gap-0.5">
              <h2 className="font-headline text-[20px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                Mis códigos QR guardados
              </h2>
              <p className="font-body text-[13px] text-on-surface-variant dark:text-[#C4C7C7]">
                Cárgalos en el estudio para modificar colores o descargar en 2048px
              </p>
            </div>

            <label className="relative flex items-center w-full sm:w-72">
              <span
                className="material-symbols-outlined text-[20px] text-on-surface-variant dark:text-[#C4C7C7] absolute left-3 pointer-events-none"
                aria-hidden="true"
              >
                search
              </span>
              <input
                type="search"
                value={qrSearch}
                onChange={(e) => setQrSearch(e.target.value)}
                placeholder="Buscar por nombre o URL..."
                className="w-full rounded-[10px] border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#191C1E] pl-10 pr-4 py-2 font-body text-[14px] text-on-surface dark:text-[#E2E3E3] placeholder:text-outline dark:placeholder:text-[#C4C7C7]/60 focus:border-brand-vibrant focus:outline-none"
              />
            </label>
          </div>

          {loadingData ? (
            <div className="py-8 text-center font-body text-[14px] text-on-surface-variant dark:text-[#C4C7C7]">
              Cargando tus códigos QR...
            </div>
          ) : filteredQrs.length === 0 ? (
            <div className="py-10 text-center flex flex-col items-center gap-3 border-t border-outline-variant dark:border-[#444749]">
              <span className="material-symbols-outlined text-[36px] text-outline dark:text-[#C4C7C7]" aria-hidden="true">
                qr_code_2
              </span>
              <p className="font-body text-[14px] text-on-surface-variant dark:text-[#C4C7C7]">
                {savedQrs.length === 0
                  ? 'Aún no has guardado códigos QR en tu cuenta.'
                  : 'Ningún código QR coincide con tu búsqueda.'}
              </p>
              <button
                type="button"
                onClick={() => onCreateNewQr()}
                className="px-4 py-2 rounded-md bg-primary dark:bg-[#3B82F6] text-on-primary font-label text-[13px] font-semibold hover:bg-brand-vibrant cursor-pointer"
              >
                Crear mi primer QR
              </button>
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-outline-variant dark:divide-[#444749]">
              {filteredQrs.map((item) => (
                <div
                  key={item.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-11 h-11 rounded-md bg-primary-container dark:bg-[#3B82F6]/20 text-primary dark:text-[#3B82F6] flex items-center justify-center shrink-0"
                      aria-hidden="true"
                    >
                      <span className="material-symbols-outlined text-[24px]">qr_code_2</span>
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="font-title text-[16px] font-semibold text-on-surface dark:text-[#E2E3E3] truncate">
                        {item.name}
                      </span>
                      <span className="font-body text-[12px] text-on-surface-variant dark:text-[#C4C7C7] truncate">
                        {item.config.content}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <span className="font-body text-[12px] text-primary dark:text-[#3B82F6] tabular-nums">
                      {item.config.resolution}px
                    </span>
                    <button
                      type="button"
                      onClick={() => onCreateNewQr(item.config)}
                      className="px-4 py-2 rounded-md border border-outline-variant dark:border-[#444749] text-on-surface dark:text-[#E2E3E3] hover:bg-surface-container-low dark:hover:bg-[#191C1E] font-label text-[13px] font-semibold cursor-pointer"
                    >
                      Abrir en editor
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteQr(item.id)}
                      aria-label={`Eliminar ${item.name}`}
                      className="p-2 rounded-md border border-outline-variant dark:border-[#444749] text-on-surface-variant dark:text-[#C4C7C7] hover:text-error hover:border-error cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        delete
                      </span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>
      )}

      {/* TAB 2: PANEL CLIENTE API */}
      {tab === 'api' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start qr-panel-animate">
          <article className="bg-surface dark:bg-[#242728] border border-outline-variant dark:border-[#444749] rounded-xl p-6 shadow-sm flex flex-col gap-5 transition-colors duration-300 ease-in-out">
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-[20px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                Claves API y Límite Mensual
              </h2>
              <p className="font-body text-[13px] text-on-surface-variant dark:text-[#C4C7C7]">
                Las claves se almacenan con hash SHA-256. Copia tu clave recién generada de inmediato.
              </p>
            </div>

            {revealedRawKey && (
              <div className="p-4 rounded-md bg-primary-container dark:bg-[#3B82F6]/15 border border-brand-vibrant/40 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-[13px] font-semibold text-on-primary-container dark:text-[#E2E3E3]">
                    Nueva clave API lista (guárdala en un lugar seguro):
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setRevealedRawKey(null);
                      clearNewlyIssuedApiKey();
                    }}
                    className="text-[12px] text-primary dark:text-[#3B82F6] hover:underline cursor-pointer"
                  >
                    Ocultar
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <code className="flex-1 p-2 rounded bg-surface dark:bg-[#191C1E] border border-outline-variant dark:border-[#444749] font-mono text-[12px] text-on-surface dark:text-[#E2E3E3] overflow-x-auto">
                    {revealedRawKey}
                  </code>
                  <button
                    type="button"
                    onClick={() => navigator.clipboard?.writeText(revealedRawKey)}
                    className="px-3 py-2 rounded bg-primary dark:bg-[#3B82F6] text-on-primary font-label text-[12px] font-semibold cursor-pointer shrink-0"
                  >
                    Copiar
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleCreateApiKey} className="flex gap-2">
              <input
                type="text"
                required
                minLength={2}
                maxLength={50}
                value={newKeyLabel}
                onChange={(e) => setNewKeyLabel(e.target.value)}
                placeholder="Nombre de la clave (ej. Producción Ecommerce)"
                className="flex-1 rounded-[10px] border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#191C1E] px-4 py-2 font-body text-[14px] text-on-surface dark:text-[#E2E3E3] focus:border-brand-vibrant focus:outline-none"
              />
              <button
                type="submit"
                disabled={apiKeyBusy}
                className="px-4 py-2 rounded-md bg-primary dark:bg-[#3B82F6] text-on-primary hover:bg-brand-vibrant font-label text-[13px] font-semibold cursor-pointer whitespace-nowrap"
              >
                {apiKeyBusy ? 'Creando...' : 'Generar clave'}
              </button>
            </form>

            <div className="flex flex-col divide-y divide-outline-variant dark:divide-[#444749]">
              {apiKeys.map((k) => {
                const pct = Math.min(100, Math.round((k.usedThisMonth / k.monthlyLimit) * 100));
                return (
                  <div key={k.id} className="py-3 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-title text-[14px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                          {k.label}
                        </p>
                        <code className="font-mono text-[12px] text-on-surface-variant dark:text-[#C4C7C7]">
                          {k.maskedKey}
                        </code>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleApiKey(k)}
                        className={`px-3 py-1 rounded-md border font-label text-[12px] font-semibold cursor-pointer ${
                          k.active
                            ? 'border-outline-variant dark:border-[#444749] text-on-surface dark:text-[#E2E3E3] hover:border-error hover:text-error'
                            : 'border-brand-vibrant text-primary dark:text-[#3B82F6] hover:bg-primary-container dark:hover:bg-[#3B82F6]/15'
                        }`}
                      >
                        {k.active ? 'Desactivar' : 'Reactivar'}
                      </button>
                    </div>
                    <div className="flex items-center justify-between text-[12px] text-on-surface-variant dark:text-[#C4C7C7] tabular-nums">
                      <span>
                        Uso: {k.usedThisMonth} / {k.monthlyLimit} peticiones
                      </span>
                      <span>{k.active ? 'Activa' : 'Inactiva'}</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-surface-container-low dark:bg-[#191C1E] overflow-hidden">
                      <div
                        className="h-full bg-brand-vibrant dark:bg-[#3B82F6]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </article>

          <div className="flex flex-col gap-6">
            {/* Probador en vivo del endpoint /api/v1/qr */}
            <article className="bg-surface dark:bg-[#242728] border border-outline-variant dark:border-[#444749] rounded-xl p-6 shadow-sm flex flex-col gap-4 transition-colors duration-300 ease-in-out">
              <h2 className="font-headline text-[18px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                Probar endpoint <code className="font-mono text-primary dark:text-[#3B82F6]">POST /api/v1/qr</code>
              </h2>
              <form onSubmit={handleTestApiKey} className="flex flex-col gap-3">
                <input
                  type="text"
                  required
                  value={testKeyInput}
                  onChange={(e) => setTestKeyInput(e.target.value)}
                  placeholder="Pega tu clave completa qrly_live_..."
                  className="w-full rounded-[10px] border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#191C1E] px-4 py-2 font-mono text-[12px] text-on-surface dark:text-[#E2E3E3] focus:border-brand-vibrant focus:outline-none"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={testContentInput}
                    onChange={(e) => setTestContentInput(e.target.value)}
                    placeholder="URL o texto del QR"
                    className="flex-1 rounded-[10px] border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#191C1E] px-4 py-2 font-body text-[14px] text-on-surface dark:text-[#E2E3E3] focus:border-brand-vibrant focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-md bg-primary dark:bg-[#3B82F6] text-on-primary hover:bg-brand-vibrant font-label text-[13px] font-semibold cursor-pointer shrink-0"
                  >
                    Ejecutar
                  </button>
                </div>
              </form>

              {testQrMsg && (
                <p className="font-body text-[13px] text-primary dark:text-[#3B82F6]">{testQrMsg}</p>
              )}

              {testQrResult && (
                <div className="flex items-center gap-4 p-3 rounded-md bg-surface-container-low dark:bg-[#191C1E] border border-outline-variant dark:border-[#444749]">
                  <img
                    src={testQrResult}
                    alt="QR generado por API"
                    className="w-20 h-20 rounded border border-outline-variant bg-white"
                  />
                  <span className="font-body text-[12px] text-on-surface-variant dark:text-[#C4C7C7]">
                    QR generado en el servidor vía <code className="font-mono">X-API-Key</code> y registrado en tu historial de uso.
                  </span>
                </div>
              )}
            </article>

            {/* Historial reciente */}
            <article className="bg-surface dark:bg-[#242728] border border-outline-variant dark:border-[#444749] rounded-xl p-6 shadow-sm flex flex-col gap-3 transition-colors duration-300 ease-in-out">
              <h2 className="font-headline text-[18px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                Historial reciente de API
              </h2>
              {usageLogs.length === 0 ? (
                <p className="font-body text-[13px] text-on-surface-variant dark:text-[#C4C7C7]">
                  Aún no hay llamadas registradas este mes.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left font-body text-[13px]">
                    <thead>
                      <tr className="border-b border-outline-variant dark:border-[#444749] text-on-surface-variant dark:text-[#C4C7C7]">
                        <th className="py-2 font-semibold">Endpoint</th>
                        <th className="py-2 font-semibold">Resolución</th>
                        <th className="py-2 font-semibold text-right">Estado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant dark:divide-[#444749]">
                      {usageLogs.slice(0, 8).map((log) => (
                        <tr key={log.id} className="text-on-surface dark:text-[#E2E3E3]">
                          <td className="py-2 font-mono text-[12px]">{log.endpoint}</td>
                          <td className="py-2 tabular-nums">{log.resolution}px</td>
                          <td className="py-2 text-right font-mono tabular-nums text-primary dark:text-[#3B82F6]">
                            {log.statusCode}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </article>
          </div>
        </div>
      )}

      {/* TAB 3: MARCA BLANCA Y FACTURACIÓN CFDI */}
      {tab === 'whitelabel' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start qr-panel-animate">
          {/* Personalización Marca Blanca */}
          <article className="bg-surface dark:bg-[#242728] border border-outline-variant dark:border-[#444749] rounded-xl p-6 shadow-sm flex flex-col gap-5 transition-colors duration-300 ease-in-out">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-headline text-[20px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                  Portal de Marca Blanca
                </h2>
                <p className="font-body text-[13px] text-on-surface-variant dark:text-[#C4C7C7]">
                  Personaliza dominio propio, identidad visual y visibilidad de marca.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenPricing}
                className="px-3 py-1.5 rounded-md bg-primary-container dark:bg-[#3B82F6]/20 text-on-primary-container dark:text-[#E2E3E3] hover:bg-brand-vibrant hover:text-on-primary font-label text-[12px] font-semibold cursor-pointer shrink-0"
              >
                Mejorar plan
              </button>
            </div>

            <form onSubmit={handleSaveWhiteLabel} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1">
                <span className="font-label text-[13px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                  Nombre de tu marca o agencia
                </span>
                <input
                  type="text"
                  required
                  value={wlBrandName}
                  onChange={(e) => setWlBrandName(e.target.value)}
                  className="w-full rounded-[10px] border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#191C1E] px-4 py-2 font-body text-[14px] text-on-surface dark:text-[#E2E3E3] focus:border-brand-vibrant focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-[13px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                  Dominio personalizado (CNAME)
                </span>
                <input
                  type="text"
                  value={wlDomain}
                  onChange={(e) => setWlDomain(e.target.value)}
                  placeholder="qr.tuagencia.mx"
                  className="w-full rounded-[10px] border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#191C1E] px-4 py-2 font-body text-[14px] text-on-surface dark:text-[#E2E3E3] focus:border-brand-vibrant focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[13px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                    Color principal
                  </span>
                  <div className="flex items-center gap-2 p-2 rounded-[10px] border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#191C1E]">
                    <input
                      type="color"
                      value={wlColor}
                      onChange={(e) => setWlColor(e.target.value)}
                      className="w-8 h-8 rounded cursor-pointer bg-transparent"
                    />
                    <span className="font-mono text-[13px] uppercase text-on-surface dark:text-[#E2E3E3]">
                      {wlColor}
                    </span>
                  </div>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-[13px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                    Correo de soporte
                  </span>
                  <input
                    type="email"
                    value={wlSupportEmail}
                    onChange={(e) => setWlSupportEmail(e.target.value)}
                    placeholder="soporte@tuagencia.mx"
                    className="w-full rounded-[10px] border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#191C1E] px-4 py-2 font-body text-[14px] text-on-surface dark:text-[#E2E3E3] focus:border-brand-vibrant focus:outline-none"
                  />
                </label>
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={wlHideBranding}
                  onChange={(e) => setWlHideBranding(e.target.checked)}
                  className="rounded border-outline-variant dark:border-[#444749] text-primary focus:ring-brand-vibrant"
                />
                <span className="font-body text-[14px] text-on-surface dark:text-[#E2E3E3]">
                  Ocultar menciones a Qrly en el portal de clientes
                </span>
              </label>

              {wlStatus && (
                <p className="font-body text-[13px] text-primary dark:text-[#3B82F6]">{wlStatus}</p>
              )}

              <button
                type="submit"
                className="px-5 py-2.5 rounded-md bg-primary dark:bg-[#3B82F6] text-on-primary hover:bg-brand-vibrant font-label text-[14px] font-semibold cursor-pointer self-start"
              >
                Guardar Marca Blanca
              </button>
            </form>
          </article>

          {/* Facturación Mexicana CFDI 4.0 + Stripe */}
          <article className="bg-surface dark:bg-[#242728] border border-outline-variant dark:border-[#444749] rounded-xl p-6 shadow-sm flex flex-col gap-5 transition-colors duration-300 ease-in-out">
            <div>
              <h2 className="font-headline text-[20px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                Facturación CFDI (México) y Suscripción
              </h2>
              <p className="font-body text-[13px] text-on-surface-variant dark:text-[#C4C7C7]">
                Tus datos fiscales se cifran en reposo (AES-256-GCM) y los pagos se procesan únicamente vía Stripe.
              </p>
            </div>

            <form onSubmit={handleSaveFiscal} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[13px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                    RFC
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={13}
                    value={rfc}
                    onChange={(e) => setRfc(e.target.value.toUpperCase())}
                    placeholder="XAXX010101000"
                    className="w-full rounded-[10px] border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#191C1E] px-4 py-2 font-body text-[14px] uppercase text-on-surface dark:text-[#E2E3E3] focus:border-brand-vibrant focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-[13px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                    Código Postal Fiscal
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={5}
                    value={codigoPostal}
                    onChange={(e) => setCodigoPostal(e.target.value)}
                    placeholder="06600"
                    className="w-full rounded-[10px] border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#191C1E] px-4 py-2 font-body text-[14px] tabular-nums text-on-surface dark:text-[#E2E3E3] focus:border-brand-vibrant focus:outline-none"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-label text-[13px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                  Razón Social o Nombre Fiscal
                </span>
                <input
                  type="text"
                  required
                  value={razonSocial}
                  onChange={(e) => setRazonSocial(e.target.value)}
                  placeholder="Agencia Creativa S.A. de C.V."
                  className="w-full rounded-[10px] border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#191C1E] px-4 py-2 font-body text-[14px] text-on-surface dark:text-[#E2E3E3] focus:border-brand-vibrant focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-[13px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                  Régimen Fiscal (SAT)
                </span>
                <select
                  value={regimenFiscal}
                  onChange={(e) => setRegimenFiscal(e.target.value)}
                  className="w-full rounded-[10px] border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#191C1E] px-4 py-2 font-body text-[14px] text-on-surface dark:text-[#E2E3E3] focus:border-brand-vibrant focus:outline-none"
                >
                  {REGIMENES_SAT.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </label>

              {cfdiStatus && (
                <p className="font-body text-[13px] text-primary dark:text-[#3B82F6]">{cfdiStatus}</p>
              )}

              <button
                type="submit"
                className="px-5 py-2.5 rounded-md bg-primary dark:bg-[#3B82F6] text-on-primary hover:bg-brand-vibrant font-label text-[14px] font-semibold cursor-pointer self-start"
              >
                Guardar datos CFDI
              </button>
            </form>
          </article>
        </div>
      )}
    </section>
  );
};
