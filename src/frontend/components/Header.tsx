import React, { useEffect, useState } from 'react';

export type AppView = 'generator' | 'api' | 'pricing' | 'auth' | 'dashboard';

interface HeaderProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
}

export const Header: React.FC<HeaderProps> = ({ currentView, onNavigate }) => {
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof document !== 'undefined') {
      return document.documentElement.classList.contains('dark');
    }
    return false;
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem('qrly-theme');
      if (saved === 'dark') {
        document.documentElement.classList.add('dark');
        setIsDark(true);
      } else if (saved === 'light') {
        document.documentElement.classList.remove('dark');
        setIsDark(false);
      }
    } catch {
      // Ignorar si localStorage no está disponible
    }
  }, []);

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    document.documentElement.classList.toggle('dark', nextDark);
    try {
      localStorage.setItem('qrly-theme', nextDark ? 'dark' : 'light');
    } catch {
      // Ignorar errores de almacenamiento
    }
  };

  return (
    <header className="bg-white dark:bg-[#1E293B] border-b border-slate-200 dark:border-slate-700 sticky top-0 z-30 transition-colors duration-300 ease-in-out">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-16 py-2 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zona 1: Logo Qrly + botón de modo nocturno */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('generator')}
            className="inline-flex items-center gap-2 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-vibrant rounded-md cursor-pointer text-left"
          >
            <span
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-brand-vibrant flex items-center justify-center shadow-sm shrink-0"
              aria-hidden="true"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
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
            <span className="flex flex-col leading-none">
              <span className="font-headline text-[20px] leading-7 font-semibold text-[#1E293B] dark:text-[#F1F5F9] tracking-tight whitespace-nowrap transition-colors duration-300 ease-in-out">
                Qrly
              </span>
              <span className="font-body text-[12px] leading-4 text-slate-600 dark:text-slate-300 hidden md:inline whitespace-nowrap transition-colors duration-300 ease-in-out">
                Tu QR, a tu estilo
              </span>
            </span>
          </button>

          {/* Botón redondo pequeño para alternar modo claro / oscuro */}
          <button
            id="theme-toggle-btn"
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo nocturno'}
            title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo nocturno'}
            className="w-9 h-9 rounded-full border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0F172A] text-slate-600 dark:text-[#F1F5F9] hover:border-brand-vibrant hover:text-[#1E40AF] dark:hover:text-[#3B82F6] flex items-center justify-center transition-colors duration-300 ease-in-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-vibrant"
          >
            <span className="text-[16px] leading-none" aria-hidden="true">
              {isDark ? '☀️' : '🌙'}
            </span>
          </button>
        </div>

        {/* Navegación principal */}
        <nav aria-label="Navegación principal" className="flex items-center justify-end gap-4 sm:gap-6 min-w-0">
          <button
            type="button"
            onClick={() => onNavigate('generator')}
            className={`font-label text-[13px] font-medium whitespace-nowrap shrink-0 py-1 cursor-pointer transition-colors duration-150 ${
              currentView === 'generator'
                ? 'text-[#1E40AF] dark:text-[#3B82F6] underline underline-offset-4'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#1E40AF] dark:hover:text-[#3B82F6]'
            }`}
          >
            Generador
          </button>
        </nav>
      </div>
    </header>
  );
};
