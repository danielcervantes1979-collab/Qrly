import React, { useEffect, useState } from 'react';
import { AdSenseSlot } from './AdSenseSlot.tsx';
import type { AppView } from './Header.tsx';

type LegalTopic = 'quienes' | 'terminos' | 'privacidad' | 'contacto' | null;

interface FooterProps {
  onNavigate?: (view: AppView) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const [activeTopic, setActiveTopic] = useState<LegalTopic>(null);

  useEffect(() => {
    if (!activeTopic) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActiveTopic(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTopic]);

  const handleNav = (view: AppView) => {
    if (onNavigate) {
      onNavigate(view);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <>
      <footer className="mt-12 bg-white dark:bg-[#1E293B] border-t border-slate-200 dark:border-slate-700 transition-colors duration-300 ease-in-out">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col gap-8">
          <div className="grid grid-cols-1 md:grid-cols-[1.4fr_1fr_1fr] gap-8 items-start">
            {/* Identidad izquierda */}
            <div className="flex flex-col gap-2">
              <div className="inline-flex items-center gap-2.5">
                <span
                  className="w-8 h-8 rounded-full bg-[#1E40AF] dark:bg-[#3B82F6] flex items-center justify-center shadow-sm shrink-0"
                  aria-hidden="true"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <rect x="3" y="3" width="7" height="7" rx="2" stroke="#FFFFFF" strokeWidth="2.2" />
                    <rect x="5.5" y="5.5" width="2" height="2" rx="0.5" fill="#FFFFFF" />
                    <rect x="14" y="3" width="7" height="7" rx="2" stroke="#FFFFFF" strokeWidth="2.2" />
                    <rect x="16.5" y="5.5" width="2" height="2" rx="0.5" fill="#FFFFFF" />
                    <rect x="3" y="14" width="7" height="7" rx="2" stroke="#FFFFFF" strokeWidth="2.2" />
                    <rect x="5.5" y="16.5" width="2" height="2" rx="0.5" fill="#FFFFFF" />
                    <circle cx="15.5" cy="15.5" r="1.5" fill="#FFFFFF" />
                    <circle cx="19.5" cy="15.5" r="1.5" fill="#FFFFFF" />
                    <circle cx="15.5" cy="19.5" r="1.5" fill="#FFFFFF" />
                    <rect x="18.5" y="18.5" width="2.5" height="2.5" rx="0.8" fill="#FFFFFF" />
                  </svg>
                </span>
                <span className="font-headline text-[20px] font-bold text-[#1E293B] dark:text-[#F1F5F9]">
                  Qrly
                </span>
              </div>
              <p className="font-body text-[14px] font-medium text-[#1E293B] dark:text-[#F1F5F9]">
                Tu QR, a tu estilo
              </p>
              <p className="font-body text-[13px] leading-5 text-slate-600 dark:text-slate-300 max-w-sm">
                Generador gratuito de códigos QR personalizados
              </p>
            </div>

            {/* Columna 1: Herramientas */}
            <nav aria-label="Herramientas" className="flex flex-col gap-2.5 items-start">
              <h3 className="font-headline text-[14px] font-semibold text-[#1E293B] dark:text-[#F1F5F9]">
                Herramientas
              </h3>
              <button
                type="button"
                onClick={() => handleNav('generator')}
                className="font-body text-[14px] text-slate-600 dark:text-slate-300 hover:text-[#1E40AF] dark:hover:text-[#3B82F6] hover:underline underline-offset-4 transition-colors cursor-pointer"
              >
                Generador
              </button>
            </nav>

            {/* Columna 2: Legal y Contacto */}
            <nav aria-label="Legal y Contacto" className="flex flex-col gap-2.5 items-start">
              <h3 className="font-headline text-[14px] font-semibold text-[#1E293B] dark:text-[#F1F5F9]">
                Legal y Contacto
              </h3>
              <button
                type="button"
                onClick={() => setActiveTopic('quienes')}
                className="font-body text-[14px] text-slate-600 dark:text-slate-300 hover:text-[#1E40AF] dark:hover:text-[#3B82F6] hover:underline underline-offset-4 transition-colors cursor-pointer text-left"
              >
                Quiénes somos
              </button>
              <button
                type="button"
                onClick={() => setActiveTopic('contacto')}
                className="font-body text-[14px] text-slate-600 dark:text-slate-300 hover:text-[#1E40AF] dark:hover:text-[#3B82F6] hover:underline underline-offset-4 transition-colors cursor-pointer text-left"
              >
                Contacto
              </button>
              <button
                type="button"
                onClick={() => setActiveTopic('privacidad')}
                className="font-body text-[14px] text-slate-600 dark:text-slate-300 hover:text-[#1E40AF] dark:hover:text-[#3B82F6] hover:underline underline-offset-4 transition-colors cursor-pointer text-left"
              >
                Aviso de Privacidad
              </button>
              <button
                type="button"
                onClick={() => setActiveTopic('terminos')}
                className="font-body text-[14px] text-slate-600 dark:text-slate-300 hover:text-[#1E40AF] dark:hover:text-[#3B82F6] hover:underline underline-offset-4 transition-colors cursor-pointer text-left"
              >
                Términos de Uso
              </button>
            </nav>
          </div>

          <div className="border-t border-slate-200 dark:border-slate-700 pt-6 flex flex-col gap-5">
            <p className="font-body text-[13px] leading-5 text-slate-600 dark:text-slate-300 text-center sm:text-left">
              © 2026 Qrly — Hecho con ❤️ en México. Gratis para siempre.
            </p>
            <AdSenseSlot slotId="footer-banner-unit" slotName="footer-bottom" />
          </div>
        </div>
      </footer>

      {activeTopic && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="legal-modal-title"
          onClick={() => setActiveTopic(null)}
        >
          <div
            className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-[12px] max-w-[480px] w-full max-h-[85vh] overflow-y-auto p-7 sm:p-8 shadow-xl flex flex-col gap-5 transition-colors duration-300 ease-in-out"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-700 pb-4 shrink-0">
              <h2 id="legal-modal-title" className="font-headline text-[20px] font-semibold text-[#1E293B] dark:text-[#F1F5F9]">
                {activeTopic === 'quienes' && 'Quiénes somos'}
                {activeTopic === 'privacidad' && 'Aviso de Privacidad'}
                {activeTopic === 'terminos' && 'Términos de Uso'}
                {activeTopic === 'contacto' && 'Contacto'}
              </h2>
              <button
                type="button"
                onClick={() => setActiveTopic(null)}
                aria-label="Cerrar ventana"
                className="p-1.5 rounded-md text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#0F172A] cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            {activeTopic === 'quienes' && (
              <div className="flex flex-col gap-4 font-body text-[14px] leading-6 text-slate-600 dark:text-slate-300">
                <p>
                  Qrly es una herramienta web gratuita pensada para permitir a cualquier persona crear códigos QR personalizados, sin necesidad de registrarse ni pagar.
                </p>
                <p>
                  Nuestro objetivo es ofrecer un generador sencillo, rápido y accesible para negocios, emprendedores, estudiantes y cualquier persona que necesite un código QR.
                </p>
                <p>
                  Todos los códigos QR estáticos se procesan directamente dentro del navegador del usuario, por lo que no se almacenan en servidores.
                </p>
              </div>
            )}

            {activeTopic === 'privacidad' && (
              <div className="flex flex-col gap-4 font-body text-[14px] leading-6 text-slate-600 dark:text-slate-300">
                <p>
                  En cumplimiento con la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP):
                </p>
                <ol className="list-decimal pl-5 flex flex-col gap-3">
                  <li>
                    <strong className="text-[#1E293B] dark:text-[#F1F5F9]">Generador público sin registro:</strong>{' '}
                    Los códigos QR estáticos generados se procesan directamente en tu navegador. No solicitamos ni almacenamos datos personales para usar el generador.
                  </li>
                  <li>
                    <strong className="text-[#1E293B] dark:text-[#F1F5F9]">Cookies y publicidad:</strong>{' '}
                    Este sitio utiliza Google AdSense para mostrar anuncios. Google puede utilizar cookies para personalizar los anuncios que se muestran a los usuarios.
                  </li>
                  <li>
                    <strong className="text-[#1E293B] dark:text-[#F1F5F9]">Contacto:</strong>{' '}
                    Para cualquier asunto relacionado con la privacidad, puedes escribirnos a{' '}
                    <a
                      href="mailto:daniel.cervantes.9791@gmail.com"
                      className="font-semibold text-[14px] dark:text-[#3B82F6] hover:underline"
                    >
                      📧 Contactar con el equipo de Herramientas Gratis
                    </a>
                  </li>
                </ol>
              </div>
            )}

            {activeTopic === 'terminos' && (
              <div className="flex flex-col gap-4 font-body text-[14px] leading-6 text-slate-600 dark:text-slate-300">
                <p>
                  Qrly ofrece generación gratuita de códigos QR estáticos para uso personal y comercial. Los códigos generados no caducan. Está prohibido usar esta herramienta para distribuir enlaces maliciosos, contenido ilegal o dañino.
                </p>
              </div>
            )}

            {activeTopic === 'contacto' && (
              <div className="flex flex-col gap-4 font-body text-[14px] leading-6 text-slate-600 dark:text-slate-300">
                <p>Para cualquier duda, sugerencia o reporte, puedes escribirnos a:</p>
                <p className="font-medium text-[#1E293B] dark:text-[#F1F5F9]">
                  <span aria-hidden="true">📧 </span>
                  <a
                    href="mailto:daniel.cervantes.9791@gmail.com"
                    className="font-semibold text-[#1E40AF] dark:text-[#3B82F6] hover:underline"
                  >
                    📧 Contactar con el equipo de Herramientas Gratis
                  </a>
                </p>
              </div>
            )}

            <div className="flex justify-end pt-3 border-t border-slate-200 dark:border-slate-700 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTopic(null)}
                className="px-5 py-2.5 rounded-md bg-[#1E40AF] dark:bg-[#3B82F6] text-white font-label text-[13px] font-semibold hover:bg-brand-vibrant transition-colors cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
