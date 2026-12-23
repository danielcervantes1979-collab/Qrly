import React from 'react';
import { useAuth } from '../context/AuthContext.tsx';

interface ApiDocsPageProps {
  onOpenAuth: () => void;
  onOpenDashboardApi: () => void;
}

export const ApiDocsPage: React.FC<ApiDocsPageProps> = ({
  onOpenAuth,
  onOpenDashboardApi,
}) => {
  const { user } = useAuth();

  return (
    <section className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="flex flex-col gap-2 max-w-2xl">
          <span className="font-label text-[13px] font-semibold text-primary dark:text-[#3B82F6]">
            API REST para Desarrolladores
          </span>
          <h1 className="font-display text-[28px] leading-[34px] lg:text-[36px] lg:leading-[44px] tracking-[-0.75px] font-bold text-on-surface dark:text-[#E2E3E3] text-balance">
            Genera códigos QR programáticamente desde tu servidor
          </h1>
          <p className="font-body text-[16px] leading-6 text-on-surface-variant dark:text-[#C4C7C7] text-pretty">
            Integra generación en PNG y SVG con validación de esquemas, control de cuotas mensuales y autenticación por clave API.
          </p>
        </div>

        <button
          type="button"
          onClick={() => (user ? onOpenDashboardApi() : onOpenAuth())}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-primary dark:bg-[#3B82F6] text-on-primary shadow-md hover:bg-brand-vibrant dark:hover:bg-[#2563EB] font-label text-[15px] font-semibold transition-colors cursor-pointer self-start"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            key
          </span>
          <span>{user ? 'Ir a mis Claves API' : 'Obtener clave API gratis'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <article className="bg-surface dark:bg-[#242728] border border-outline-variant dark:border-[#444749] rounded-xl p-6 shadow-sm flex flex-col gap-4 transition-colors duration-300 ease-in-out">
          <h2 className="font-headline text-[18px] font-semibold text-on-surface dark:text-[#E2E3E3]">
            Endpoint principal
          </h2>
          <div className="p-3 rounded-md bg-surface-container-low dark:bg-[#191C1E] border border-outline-variant dark:border-[#444749] font-mono text-[13px] text-on-surface dark:text-[#E2E3E3]">
            POST /api/v1/qr
          </div>
          <p className="font-body text-[14px] text-on-surface-variant dark:text-[#C4C7C7]">
            Envía tu clave privada en el encabezado <code className="font-mono text-primary dark:text-[#3B82F6]">X-API-Key</code>. Nunca expongas tu clave API en el código frontend público.
          </p>
          <pre className="p-4 rounded-md bg-[#191C1E] border border-[#444749] text-[#E2E3E3] text-[12px] leading-5 overflow-x-auto font-mono">
{`curl -X POST https://tu-dominio.com/api/v1/qr \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: qrly_live_tu_clave_aqui" \\
  -d '{
    "content": "https://tuempresa.mx/promo",
    "fgColor": "#1E40AF",
    "bgColor": "#FFFFFF",
    "resolution": 1024
  }'`}
          </pre>
        </article>

        <article className="bg-surface dark:bg-[#242728] border border-outline-variant dark:border-[#444749] rounded-xl p-6 shadow-sm flex flex-col gap-4 transition-colors duration-300 ease-in-out">
          <h2 className="font-headline text-[18px] font-semibold text-on-surface dark:text-[#E2E3E3]">
            Capas de seguridad integradas
          </h2>
          <ul className="flex flex-col gap-3">
            <li className="flex items-start gap-2.5">
              <span className="material-symbols-outlined text-[20px] text-brand-vibrant dark:text-[#3B82F6] shrink-0" aria-hidden="true">
                shield
              </span>
              <div className="font-body text-[14px] text-on-surface-variant dark:text-[#C4C7C7]">
                <strong className="text-on-surface dark:text-[#E2E3E3]">Validación estricta con Zod:</strong> Bloquea esquemas peligrosos, valida colores hexadecimales y restringe resoluciones permitidas.
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="material-symbols-outlined text-[20px] text-brand-vibrant dark:text-[#3B82F6] shrink-0" aria-hidden="true">
                speed
              </span>
              <div className="font-body text-[14px] text-on-surface-variant dark:text-[#C4C7C7]">
                <strong className="text-on-surface dark:text-[#E2E3E3]">Control de cuota y Rate Limiting:</strong> 100 solicitudes por IP cada 15 minutos en endpoints públicos y límites mensuales por usuario/clave API en rutas privadas.
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="material-symbols-outlined text-[20px] text-brand-vibrant dark:text-[#3B82F6] shrink-0" aria-hidden="true">
                lock
              </span>
              <div className="font-body text-[14px] text-on-surface-variant dark:text-[#C4C7C7]">
                <strong className="text-on-surface dark:text-[#E2E3E3]">Almacenamiento con hash SHA-256:</strong> Tus claves API se validan mediante hash en el servidor y puedes revocarlas al instante desde tu panel.
              </div>
            </li>
          </ul>
        </article>
      </div>
    </section>
  );
};
