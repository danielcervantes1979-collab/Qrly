import React, { useEffect, useRef } from 'react';

interface AdSenseSlotProps {
  slotId: string;
  slotName: string;
  className?: string;
}

/**
 * Contenedor de anuncios preparado para recibir Google AdSense sin romper el diseño.
 * Mantiene altura mínima reservada (CLS = 0) y estilos exactos del sistema Stitch.
 * Cuando VITE_ADSENSE_CLIENT_ID esté configurado, inicializa la unidad <ins class="adsbygoogle">.
 */
export const AdSenseSlot: React.FC<AdSenseSlotProps> = ({ slotId, slotName, className = '' }) => {
  const adsenseClient = import.meta.env.VITE_ADSENSE_CLIENT_ID as string | undefined;
  const pushedRef = useRef(false);

  useEffect(() => {
    if (!adsenseClient || pushedRef.current) return;
    try {
      const win = window as unknown as { adsbygoogle?: unknown[] };
      win.adsbygoogle = win.adsbygoogle || [];
      win.adsbygoogle.push({});
      pushedRef.current = true;
    } catch {
      // Si bloqueador de anuncios o entorno local impide ejecución, conservamos el contenedor reservado
    }
  }, [adsenseClient]);

  if (adsenseClient && adsenseClient.trim() !== '') {
    return (
      <div
        id={`adsense-container-${slotName}`}
        className={`w-full min-h-[80px] rounded-[12px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] overflow-hidden flex items-center justify-center transition-colors duration-300 ease-in-out ${className}`}
        data-adsense-ready="true"
      >
        <ins
          className="adsbygoogle block w-full"
          style={{ display: 'block', minHeight: '80px' }}
          data-ad-client={adsenseClient}
          data-ad-slot={slotId}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      </div>
    );
  }

  return (
    <div
      id={`adsense-container-${slotName}`}
      data-ad-slot={slotId}
      data-adsense-ready="true"
      className={`w-full h-20 rounded-[12px] border-2 border-dotted border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0F172A] flex items-center justify-center px-4 overflow-hidden transition-colors duration-300 ease-in-out ${className}`}
      aria-label="Espacio reservado para anuncios"
    >
      <span className="font-body text-[14px] leading-5 text-slate-500 dark:text-slate-400 text-center transition-colors duration-300 ease-in-out">
        Espacio para anuncios — reservado
      </span>
    </div>
  );
};
