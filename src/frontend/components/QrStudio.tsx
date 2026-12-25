import jsQR from 'jsqr';
import QRCodeStyling, {
  type CornerDotType,
  type CornerSquareType,
  type DotType,
  type Gradient,
  type Options,
} from 'qr-code-styling';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  DotShape,
  ExportResolution,
  EyeStyle,
  FrameFont,
  FramePosition,
  GradientDirection,
  QrConfig,
} from '../../shared/types.ts';
import { isSafeQrContent } from '../../shared/validation.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { ApiError, apiClient } from '../services/api.ts';
import { AdSenseSlot } from './AdSenseSlot.tsx';

type StudioTab = 'diseno' | 'logo' | 'tamano';
type ScanLevel = 'checking' | 'high' | 'medium' | 'low' | 'unverified';

interface QrStudioProps {
  initialConfig?: QrConfig | null;
  onRequireAuth?: () => void;
}

const DEFAULT_CONFIG: QrConfig = {
  content: 'https://qrly.app',
  colorMode: 'solid',
  fgColor: '#1E40AF',
  gradientSecondaryColor: '#3B82F6',
  gradientTertiaryColor: '#0EA5E9',
  useTertiaryColor: false,
  gradientDirection: 'vertical',
  bgColor: '#FFFFFF',
  dotShape: 'round',
  eyeStyle: 'rounded',
  logoDataUrl: null,
  logoSize: 22,
  frameText: 'Escanea aquí',
  frameTextColor: '#191C1E',
  frameFont: 'sans',
  framePos: 'bottom',
  resolution: 1024,
};

function mergeConfig(partial?: Partial<QrConfig> | null): QrConfig {
  if (!partial) return DEFAULT_CONFIG;
  return {
    ...DEFAULT_CONFIG,
    ...partial,
  };
}

function mapDotType(shape: DotShape): DotType {
  if (shape === 'round') return 'dots';
  if (shape === 'diamond') return 'classy';
  return 'square';
}

function mapCornerSquareType(style: EyeStyle): CornerSquareType {
  if (style === 'circle') return 'dot';
  if (style === 'rounded') return 'extra-rounded';
  return 'square';
}

function mapCornerDotType(style: EyeStyle): CornerDotType {
  if (style === 'circle') return 'dot';
  return 'square';
}

function mapFrameCanvasFont(font: FrameFont): string {
  if (font === 'serif') return 'Georgia, "Times New Roman", serif';
  if (font === 'mono') return 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
  return 'Inter, system-ui, sans-serif';
}

function mapFrameFontClass(font: FrameFont): string {
  if (font === 'serif') return 'font-serif';
  if (font === 'mono') return 'font-mono';
  return 'font-label';
}

function buildQrGradient(cfg: QrConfig): Gradient | undefined {
  if (cfg.colorMode !== 'gradient') return undefined;

  const colorStops = cfg.useTertiaryColor
    ? [
        { offset: 0, color: cfg.fgColor },
        { offset: 0.5, color: cfg.gradientSecondaryColor },
        { offset: 1, color: cfg.gradientTertiaryColor },
      ]
    : [
        { offset: 0, color: cfg.fgColor },
        { offset: 1, color: cfg.gradientSecondaryColor },
      ];

  if (cfg.gradientDirection === 'radial') {
    return {
      type: 'radial',
      rotation: 0,
      colorStops,
    };
  }

  let rotation = Math.PI / 2; // vertical (↓)
  if (cfg.gradientDirection === 'horizontal') {
    rotation = 0; // (→)
  } else if (cfg.gradientDirection === 'diagonal') {
    rotation = Math.PI / 4; // (↘)
  }

  return {
    type: 'linear',
    rotation,
    colorStops,
  };
}

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function getRelativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
}

function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = getRelativeLuminance(hexA);
  const l2 = getRelativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function buildStylingOptions(cfg: QrConfig, sizePx: number): Options {
  const safeContent = cfg.content.trim() || 'https://qrly.app';
  const gradient = buildQrGradient(cfg);

  return {
    width: sizePx,
    height: sizePx,
    type: 'canvas',
    data: safeContent,
    // El logo se compone directamente sobre el canvas tras validar que la imagen esté cargada,
    // evitando bloqueos internos o lienzos en blanco cuando una imagen tarda o falla al cargar.
    image: undefined,
    margin: Math.round(sizePx * 0.04),
    qrOptions: {
      errorCorrectionLevel: 'H',
    },
    dotsOptions: {
      color: cfg.fgColor,
      gradient,
      type: mapDotType(cfg.dotShape),
    },
    cornersSquareOptions: {
      color: cfg.fgColor,
      gradient,
      type: mapCornerSquareType(cfg.eyeStyle),
    },
    cornersDotOptions: {
      color: cfg.fgColor,
      gradient,
      type: mapCornerDotType(cfg.eyeStyle),
    },
    backgroundOptions: {
      color: cfg.bgColor,
    },
  };
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      if (img.complete && img.naturalHeight !== 0) {
        resolve(img);
      } else {
        reject(new Error('Imagen de logo incompleta'));
      }
    };
    img.onerror = () => reject(new Error('No se pudo cargar el logotipo'));
    img.src = src;
  });
}

async function renderQrToCanvas(
  cfg: QrConfig,
  sizePx: number,
  targetCanvas: HTMLCanvasElement,
  logoImage: HTMLImageElement | null,
  isCancelled?: () => boolean
): Promise<void> {
  const baseQr = new QRCodeStyling(buildStylingOptions(cfg, sizePx));
  const rawData = await baseQr.getRawData('png');
  if (!rawData || isCancelled?.()) return;

  const baseBlob =
    rawData instanceof Blob
      ? rawData
      : new Blob([new Uint8Array(rawData as unknown as ArrayBuffer)], { type: 'image/png' });
  const baseUrl = URL.createObjectURL(baseBlob);

  try {
    const baseImg = await loadHtmlImage(baseUrl);
    if (isCancelled?.()) return;

    if (targetCanvas.width !== sizePx || targetCanvas.height !== sizePx) {
      targetCanvas.width = sizePx;
      targetCanvas.height = sizePx;
    }

    const context = targetCanvas.getContext('2d', { willReadFrequently: true });
    if (!context) return;

    context.clearRect(0, 0, sizePx, sizePx);
    context.drawImage(baseImg, 0, 0, sizePx, sizePx);

    // Protección del renderizado: dibuja el logo solo si está completamente cargado
    if (logoImage && logoImage.complete && logoImage.naturalHeight !== 0) {
      const margin = Math.round(sizePx * 0.04);
      const innerSize = sizePx - margin * 2;
      const maxLogoSpan = innerSize * Math.min(0.4, Math.max(0.1, cfg.logoSize / 100));
      const natW = logoImage.naturalWidth || logoImage.width;
      const natH = logoImage.naturalHeight || logoImage.height;

      if (natW > 0 && natH > 0) {
        const aspect = natW / natH;
        const drawW = aspect >= 1 ? maxLogoSpan : maxLogoSpan * aspect;
        const drawH = aspect >= 1 ? maxLogoSpan / aspect : maxLogoSpan;
        const drawX = (sizePx - drawW) / 2;
        const drawY = (sizePx - drawH) / 2;
        const pad = Math.max(4, Math.round(sizePx * 0.015));

        context.save();
        context.fillStyle = cfg.bgColor || '#FFFFFF';
        drawRoundedRectPath(
          context,
          drawX - pad,
          drawY - pad,
          drawW + pad * 2,
          drawH + pad * 2,
          Math.max(4, Math.round(sizePx * 0.02))
        );
        context.fill();
        context.drawImage(logoImage, drawX, drawY, drawW, drawH);
        context.restore();
      }
    }
    // Si no está lista, se conserva el QR dibujado SIN el logo — NUNCA se deja el canvas vacío
  } finally {
    URL.revokeObjectURL(baseUrl);
  }
}

export const QrStudio: React.FC<QrStudioProps> = ({ initialConfig, onRequireAuth }) => {
  const { user } = useAuth();
  const [config, setConfig] = useState<QrConfig>(() => mergeConfig(initialConfig));
  const [activeTab, setActiveTab] = useState<StudioTab>('diseno');
  const [contentError, setContentError] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const [scannableState, setScannableState] = useState<ScanLevel>('checking');
  const [feedback, setFeedback] = useState<string>('');
  const [downloading, setDownloading] = useState(false);

  // Guardar en cuenta (para usuarios autenticados)
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [savingQr, setSavingQr] = useState(false);

  const qrMountRef = useRef<HTMLDivElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderSeqRef = useRef(0);
  const uploadSeqRef = useRef(0);
  const previewUrlRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [loadedLogoImg, setLoadedLogoImg] = useState<HTMLImageElement | null>(null);

  const revokePreviewUrl = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  }, []);

  // PARTE C — Liberar ObjectURL al desmontar el componente
  useEffect(() => {
    return () => {
      revokePreviewUrl();
    };
  }, [revokePreviewUrl]);

  useEffect(() => {
    if (initialConfig) {
      revokePreviewUrl();
      setConfig(mergeConfig(initialConfig));
    }
  }, [initialConfig, revokePreviewUrl]);

  // Precarga de logo desde config.logoDataUrl cuando proviene de un QR guardado (no de un previewUrl activo)
  useEffect(() => {
    const src = config.logoDataUrl;
    if (!src) {
      if (!previewUrlRef.current) {
        setLoadedLogoImg(null);
      }
      return;
    }

    if (previewUrlRef.current && loadedLogoImg && loadedLogoImg.complete && loadedLogoImg.naturalHeight !== 0) {
      return;
    }

    let cancelled = false;
    loadHtmlImage(src)
      .then((img) => {
        if (!cancelled) {
          setLoadedLogoImg(img);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadedLogoImg(null);
          setConfig((prev) => ({ ...prev, logoDataUrl: null }));
          setLogoError('No se pudo cargar esa imagen. Intenta con otra en formato PNG o JPG.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [config.logoDataUrl, loadedLogoImg]);

  // Calcular contraste mínimo frente al color de fondo (WCAG < 4.5:1)
  const minContrastRatio = useMemo(() => {
    const activeColors =
      config.colorMode === 'gradient'
        ? [
            config.fgColor,
            config.gradientSecondaryColor,
            ...(config.useTertiaryColor ? [config.gradientTertiaryColor] : []),
          ]
        : [config.fgColor];
    return Math.min(...activeColors.map((hex) => getContrastRatio(hex, config.bgColor)));
  }, [
    config.colorMode,
    config.fgColor,
    config.gradientSecondaryColor,
    config.gradientTertiaryColor,
    config.useTertiaryColor,
    config.bgColor,
  ]);

  // Umbral mínimo de contraste 3:1 para advertencia visual sin bloquear descarga
  const hasLowContrast = minContrastRatio < 3.0;

  // Renderizar QR en vista previa y evaluar nivel de escaneabilidad (solo informa, nunca bloquea descarga)
  useEffect(() => {
    const trimmed = config.content.trim();
    if (!trimmed) {
      setContentError('Ingresa un texto o enlace para generar tu QR');
      setScannableState('unverified');
      return;
    }
    if (!isSafeQrContent(trimmed)) {
      setContentError('Esquema de URL no permitido por seguridad');
      setScannableState('unverified');
      return;
    }
    setContentError(null);

    const canvas = previewCanvasRef.current;
    if (!canvas) return;

    const seq = ++renderSeqRef.current;
    const isCancelled = () => seq !== renderSeqRef.current;
    const activeLogo =
      config.logoDataUrl && loadedLogoImg && loadedLogoImg.complete && loadedLogoImg.naturalHeight !== 0
        ? loadedLogoImg
        : null;

    setScannableState('checking');

    renderQrToCanvas(config, 288, canvas, activeLogo, isCancelled)
      .then(() => {
        if (isCancelled()) return;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          setScannableState('unverified');
          return;
        }
        try {
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: 'attemptBoth',
          });

          // Caso extremo: contraste casi nulo (< 2:1) hace indetectable el patrón de alineación
          if (minContrastRatio < 2.0) {
            setScannableState('unverified');
            return;
          }

          if (decoded && decoded.data === trimmed) {
            if (minContrastRatio >= 4.5 && (!activeLogo || config.logoSize <= 30)) {
              setScannableState('high');
            } else if (minContrastRatio >= 3.0) {
              setScannableState('medium');
            } else {
              setScannableState('low');
            }
            return;
          }

          // Puntos redondos, diamante, degradados o logos grandes pueden no decodificarse con jsQR
          // pero son escaneables en lectores móviles: no rechazar ni bloquear la descarga.
          if (minContrastRatio >= 3.0) {
            if (activeLogo && config.logoSize > 32) {
              setScannableState('low');
            } else {
              setScannableState('medium');
            }
          } else {
            setScannableState('low');
          }
        } catch {
          setScannableState(minContrastRatio >= 3.0 ? 'medium' : 'unverified');
        }
      })
      .catch(() => {
        if (!isCancelled()) {
          setScannableState('unverified');
        }
      });
  }, [config, loadedLogoImg, minContrastRatio]);

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoError(null);

    // PARTE D — Validación de archivo antes de intentar cargar
    const allowedTypes = ['image/png', 'image/jpeg'];
    if (!allowedTypes.includes(file.type)) {
      setLogoError('Solo se permiten imágenes en formato PNG o JPG.');
      e.target.value = '';
      return;
    }
    if (file.size >= 2 * 1024 * 1024) {
      setLogoError('El logotipo debe ser menor a 2 MB.');
      e.target.value = '';
      return;
    }

    const uploadSeq = ++uploadSeqRef.current;
    revokePreviewUrl();

    // PARTE B — Crear URL temporal y esperar evento onload antes de actualizar vista previa
    const previewUrl = URL.createObjectURL(file);
    previewUrlRef.current = previewUrl;
    setUploadingLogo(true);

    const clearFailedLogo = () => {
      if (uploadSeq !== uploadSeqRef.current) return;
      revokePreviewUrl();
      setLoadedLogoImg(null);
      setConfig((prev) => ({ ...prev, logoDataUrl: null }));
      setLogoError('No se pudo cargar esa imagen. Intenta con otra en formato PNG o JPG.');
      setUploadingLogo(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    };

    const img = new Image();
    img.onload = async () => {
      if (uploadSeq !== uploadSeqRef.current) return;
      if (!img.complete || img.naturalHeight === 0) {
        clearFailedLogo();
        return;
      }

      // Actualizar estado y redibujar vista previa solo cuando onload se haya disparado
      setLoadedLogoImg(img);

      try {
        const validated = await apiClient.validateLogoUpload(file);
        if (uploadSeq !== uploadSeqRef.current) return;
        setConfig((prev) => ({ ...prev, logoDataUrl: validated.dataUrl }));
        setUploadingLogo(false);
      } catch (err) {
        if (uploadSeq !== uploadSeqRef.current) return;
        if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
          clearFailedLogo();
          return;
        }
        const reader = new FileReader();
        reader.onload = (ev) => {
          if (uploadSeq !== uploadSeqRef.current) return;
          const result = typeof ev.target?.result === 'string' ? ev.target.result : null;
          if (result) {
            setConfig((prev) => ({ ...prev, logoDataUrl: result }));
            setUploadingLogo(false);
          } else {
            clearFailedLogo();
          }
        };
        reader.onerror = clearFailedLogo;
        reader.readAsDataURL(file);
      }
    };

    img.onerror = clearFailedLogo;
    img.src = previewUrl;
  };

  const handleClearLogo = () => {
    uploadSeqRef.current += 1;
    revokePreviewUrl();
    setLoadedLogoImg(null);
    setConfig((prev) => ({ ...prev, logoDataUrl: null }));
    setLogoError(null);
    setUploadingLogo(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDownloadPng = useCallback(async () => {
    const trimmed = config.content.trim();
    if (!trimmed || contentError) {
      setFeedback('Corrige el contenido del QR antes de descargar.');
      return;
    }

    setDownloading(true);
    setFeedback('');

    try {
      const targetSize = config.resolution;
      let exportLogoImg: HTMLImageElement | null = loadedLogoImg;
      if (config.logoDataUrl && (!exportLogoImg || !exportLogoImg.complete || exportLogoImg.naturalHeight === 0)) {
        try {
          exportLogoImg = await loadHtmlImage(config.logoDataUrl);
        } catch {
          exportLogoImg = null;
        }
      }

      const qrCanvas = document.createElement('canvas');
      qrCanvas.width = targetSize;
      qrCanvas.height = targetSize;
      await renderQrToCanvas(config, targetSize, qrCanvas, exportLogoImg);

      const frameLabel = config.frameText.trim();
      const shouldRenderFrame = config.framePos !== 'none' && frameLabel.length > 0;

      let finalBlob: Blob;

      if (shouldRenderFrame) {
        const pad = Math.round(targetSize * 0.06);
        const textBand = Math.round(targetSize * 0.14);
        const totalW = targetSize + pad * 2;
        const totalH = targetSize + pad * 2 + textBand;

        const offscreen = document.createElement('canvas');
        offscreen.width = totalW;
        offscreen.height = totalH;
        const ctx = offscreen.getContext('2d');
        if (!ctx) throw new Error('Contexto 2D no disponible');

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, totalW, totalH);

        const qrY = config.framePos === 'top' ? pad + textBand : pad;
        ctx.drawImage(qrCanvas, pad, qrY, targetSize, targetSize);

        ctx.fillStyle = config.frameTextColor || '#191C1E';
        ctx.font = `600 ${Math.round(targetSize * 0.055)}px ${mapFrameCanvasFont(config.frameFont)}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const textY =
          config.framePos === 'top'
            ? pad + textBand / 2
            : pad + targetSize + textBand / 2;
        ctx.fillText(frameLabel, totalW / 2, textY);

        finalBlob = await new Promise<Blob>((resolve, reject) => {
          offscreen.toBlob((b) => (b ? resolve(b) : reject(new Error('Error PNG'))), 'image/png');
        });
      } else {
        finalBlob = await new Promise<Blob>((resolve, reject) => {
          qrCanvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Error PNG'))), 'image/png');
        });
      }

      const downloadUrl = URL.createObjectURL(finalBlob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `qrly-${targetSize}px.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(downloadUrl);

      // Registrar generación válida en el endpoint público sin bloquear la descarga
      apiClient.generatePublicQr({ ...config, logoDataUrl: null }).catch(() => {});

      setFeedback(`Descarga completada: qrly-${targetSize}px.png (${targetSize} × ${targetSize} px).`);
    } catch {
      setFeedback('No se pudo generar el archivo PNG. Intenta nuevamente.');
    } finally {
      setDownloading(false);
    }
  }, [config, contentError, loadedLogoImg]);

  const handleSaveToAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saveName.trim()) return;
    setSavingQr(true);
    try {
      await apiClient.saveQr(saveName.trim(), config);
      setSaveModalOpen(false);
      setSaveName('');
      setFeedback('Código QR guardado en tu cuenta.');
    } catch {
      setFeedback('No se pudo guardar el QR en tu cuenta.');
    } finally {
      setSavingQr(false);
    }
  };

  return (
    <section
      id="top"
      className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-6 sm:gap-8"
    >
      {/* Encabezado principal */}
      <div className="flex flex-col gap-2 max-w-3xl">
        <h1 className="font-display text-[28px] leading-[34px] lg:text-[36px] lg:leading-[44px] tracking-[-0.75px] font-bold text-[#1E293B] dark:text-[#F1F5F9] text-balance transition-colors duration-300 ease-in-out">
          Tu QR, a tu estilo ✨
        </h1>
        <p className="font-body text-[16px] leading-6 text-slate-600 dark:text-slate-300 transition-colors duration-300 ease-in-out">
          <strong className="font-semibold text-[#1E293B] dark:text-[#F1F5F9]">
            Diseña códigos QR únicos con colores, degradados, logo y marco. Sin cuentas, sin límites, sin complicaciones. Solo crea y descarga en PNG.
          </strong>
        </p>
      </div>

      {/* Sección 2 — Pasos Rápidos (justo encima del generador, centrado) */}
      <section aria-labelledby="quick-steps-heading" className="w-full flex flex-col items-center gap-4">
        <h2
          id="quick-steps-heading"
          className="font-headline text-[18px] sm:text-[20px] font-semibold text-[#1E293B] dark:text-[#F1F5F9] text-center transition-colors duration-300 ease-in-out"
        >
          En 3 sencillos pasos
        </h2>
        <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="flex flex-col items-center text-center gap-1.5 px-5 py-4 rounded-[12px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] shadow-xs transition-colors duration-300 ease-in-out">
            <span className="font-headline text-[15px] font-semibold text-[#1E293B] dark:text-[#F1F5F9] inline-flex items-center gap-1.5">
              <span aria-hidden="true">1️⃣</span>
              <span>Escribe</span>
            </span>
            <span className="font-body text-[14px] text-slate-600 dark:text-slate-300">
              tu contenido
            </span>
          </div>

          <div className="flex flex-col items-center text-center gap-1.5 px-5 py-4 rounded-[12px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] shadow-xs transition-colors duration-300 ease-in-out">
            <span className="font-headline text-[15px] font-semibold text-[#1E293B] dark:text-[#F1F5F9] inline-flex items-center gap-1.5">
              <span aria-hidden="true">2️⃣</span>
              <span>Personaliza</span>
            </span>
            <span className="font-body text-[14px] text-slate-600 dark:text-slate-300">
              con tu estilo
            </span>
          </div>

          <div className="flex flex-col items-center text-center gap-1.5 px-5 py-4 rounded-[12px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] shadow-xs transition-colors duration-300 ease-in-out">
            <span className="font-headline text-[15px] font-semibold text-[#1E293B] dark:text-[#F1F5F9] inline-flex items-center gap-1.5">
              <span aria-hidden="true">3️⃣</span>
              <span>Descarga</span>
            </span>
            <span className="font-body text-[14px] text-slate-600 dark:text-slate-300">
              en alta resolución
            </span>
          </div>
        </div>
      </section>

      {/* Texto breve de presentación y SEO justo antes del generador */}
      <div className="w-full max-w-3xl mx-auto text-center px-2 flex flex-col gap-1.5">
        <h2 className="font-headline text-[18px] sm:text-[20px] font-bold text-[#1E293B] dark:text-[#F1F5F9] transition-colors duration-300 ease-in-out">
          Crea tu código QR personalizado, completamente gratis
        </h2>
        <p className="font-body text-[14px] sm:text-[15px] leading-6 text-slate-600 dark:text-slate-300 transition-colors duration-300 ease-in-out">
          Diseña códigos QR con colores, degradados, formas, logotipos y marcos. Descárgalos en PNG en alta resolución, sin necesidad de registrarte.
        </p>
      </div>

      {/* Cuerpo principal dividido en dos columnas (45% / 55% en escritorio) */}
      <div className="grid grid-cols-1 lg:grid-cols-[45fr_55fr] gap-6 items-start">
        {/* Columna Izquierda (45%): Panel de configuración con pestañas */}
        <article className="bg-surface dark:bg-[#242728] border border-outline-variant dark:border-[#444749] rounded-xl p-4 sm:p-6 shadow-sm flex flex-col gap-6 transition-colors duration-300 ease-in-out">
          <div className="flex flex-col gap-6">
            {/* Barra de pestañas */}
            <div
              role="tablist"
              aria-label="Configuración del código QR"
              className="flex flex-wrap sm:flex-nowrap items-center gap-1 p-1 bg-surface-container-low dark:bg-[#191C1E] rounded-md border border-outline-variant dark:border-[#444749] transition-colors duration-300 ease-in-out"
            >
              {(
                [
                  { id: 'diseno', icon: 'palette', label: 'Diseño' },
                  { id: 'logo', icon: 'image', label: 'Logo y Marco' },
                  { id: 'tamano', icon: 'straighten', label: 'Tamaño y Descarga' },
                ] as const
              ).map((tabItem) => {
                const isActive = activeTab === tabItem.id;
                return (
                  <button
                    key={tabItem.id}
                    id={`studio-tab-${tabItem.id}`}
                    role="tab"
                    aria-selected={isActive}
                    aria-controls={`studio-panel-${tabItem.id}`}
                    type="button"
                    onClick={() => setActiveTab(tabItem.id)}
                    className={`flex-auto inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-sm font-label text-[13px] font-semibold transition-all duration-200 ease-out cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-[#1E40AF] dark:bg-[#3B82F6] text-white shadow-sm'
                        : 'text-on-surface-variant dark:text-[#C4C7C7] hover:text-on-surface dark:hover:text-[#E2E3E3]'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-[18px] shrink-0 ${
                        isActive ? 'text-white' : ''
                      }`}
                      aria-hidden="true"
                    >
                      {tabItem.icon}
                    </span>
                    <span>{tabItem.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Pestaña 1: Diseño */}
            {activeTab === 'diseno' && (
              <div
                key="panel-diseno"
                id="studio-panel-diseno"
                role="tabpanel"
                aria-labelledby="studio-tab-diseno"
                className="flex flex-col gap-6 qr-panel-animate"
              >
                <label className="flex flex-col gap-1 w-full">
                  <span className="font-label text-[13px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                    Contenido o enlace del QR
                  </span>
                  <div className="relative flex items-center">
                    <span
                      className="material-symbols-outlined text-[20px] text-on-surface-variant dark:text-[#C4C7C7] absolute left-3 pointer-events-none"
                      aria-hidden="true"
                    >
                      link
                    </span>
                    <input
                      id="qr-content-input"
                      type="text"
                      value={config.content}
                      maxLength={2048}
                      onChange={(e) => setConfig((prev) => ({ ...prev, content: e.target.value }))}
                      placeholder="Escribe una URL, texto o teléfono"
                      className="w-full rounded-[10px] border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#191C1E] pl-10 pr-4 py-2 font-body text-[14px] text-on-surface dark:text-[#E2E3E3] placeholder:text-outline dark:placeholder:text-[#C4C7C7]/60 focus:border-brand-vibrant dark:focus:border-[#3B82F6] focus:ring-2 focus:ring-brand-vibrant/20 focus:outline-none transition-colors duration-200"
                    />
                  </div>
                  {contentError ? (
                    <span className="font-body text-[12px] text-error">{contentError}</span>
                  ) : (
                    <span className="font-body text-[12px] text-on-surface-variant dark:text-[#C4C7C7]">
                      La vista previa se actualiza al instante mientras escribes
                    </span>
                  )}
                </label>

                {/* Color del QR: Sólido vs Degradado */}
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-label text-[13px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                      Color del QR
                    </span>
                    <div
                      role="radiogroup"
                      aria-label="Modo de color del QR"
                      className="inline-flex items-center gap-1 p-0.5 bg-surface-container-low dark:bg-[#191C1E] rounded-md border border-outline-variant dark:border-[#444749]"
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={config.colorMode === 'solid'}
                        onClick={() => setConfig((prev) => ({ ...prev, colorMode: 'solid' }))}
                        className={`px-3 py-1 rounded-sm font-label text-[12px] font-semibold transition-all duration-200 cursor-pointer ${
                          config.colorMode === 'solid'
                            ? 'bg-[#1E40AF] dark:bg-[#3B82F6] text-white shadow-sm'
                            : 'text-on-surface-variant dark:text-[#C4C7C7] hover:text-on-surface dark:hover:text-[#E2E3E3]'
                        }`}
                      >
                        Sólido
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={config.colorMode === 'gradient'}
                        onClick={() => setConfig((prev) => ({ ...prev, colorMode: 'gradient' }))}
                        className={`px-3 py-1 rounded-sm font-label text-[12px] font-semibold transition-all duration-200 cursor-pointer ${
                          config.colorMode === 'gradient'
                            ? 'bg-[#1E40AF] dark:bg-[#3B82F6] text-white shadow-sm'
                            : 'text-on-surface-variant dark:text-[#C4C7C7] hover:text-on-surface dark:hover:text-[#E2E3E3]'
                        }`}
                      >
                        Degradado
                      </button>
                    </div>
                  </div>

                  {config.colorMode === 'solid' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor="qr-fg-color"
                          className="font-label text-[13px] font-semibold text-on-surface dark:text-[#E2E3E3]"
                        >
                          Color del QR
                        </label>
                        <div className="flex items-center gap-2 p-2 rounded-[10px] border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#191C1E]">
                          <input
                            id="qr-fg-color"
                            type="color"
                            value={config.fgColor}
                            onChange={(e) => setConfig((prev) => ({ ...prev, fgColor: e.target.value }))}
                            className="w-9 h-9 rounded-sm border border-outline-variant dark:border-[#444749] cursor-pointer p-0 bg-transparent"
                          />
                          <span className="font-label text-[13px] font-semibold text-on-surface dark:text-[#E2E3E3] tabular-nums uppercase">
                            {config.fgColor}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor="qr-bg-color"
                          className="font-label text-[13px] font-semibold text-on-surface dark:text-[#E2E3E3]"
                        >
                          Color de fondo
                        </label>
                        <div className="flex items-center gap-2 p-2 rounded-[10px] border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#191C1E]">
                          <input
                            id="qr-bg-color"
                            type="color"
                            value={config.bgColor}
                            onChange={(e) => setConfig((prev) => ({ ...prev, bgColor: e.target.value }))}
                            className="w-9 h-9 rounded-sm border border-outline-variant dark:border-[#444749] cursor-pointer p-0 bg-transparent"
                          />
                          <span className="font-label text-[13px] font-semibold text-on-surface dark:text-[#E2E3E3] tabular-nums uppercase">
                            {config.bgColor}
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-4 p-3.5 rounded-lg bg-surface-container-low dark:bg-[#191C1E] border border-outline-variant dark:border-[#444749]">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="flex flex-col gap-1">
                          <label
                            htmlFor="qr-grad-primary"
                            className="font-label text-[12px] font-semibold text-on-surface dark:text-[#E2E3E3]"
                          >
                            Color principal
                          </label>
                          <div className="flex items-center gap-2 p-2 rounded-[10px] border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#242728]">
                            <input
                              id="qr-grad-primary"
                              type="color"
                              value={config.fgColor}
                              onChange={(e) => setConfig((prev) => ({ ...prev, fgColor: e.target.value }))}
                              className="w-8 h-8 rounded-sm border border-outline-variant dark:border-[#444749] cursor-pointer p-0 bg-transparent"
                            />
                            <span className="font-label text-[12px] font-semibold text-on-surface dark:text-[#E2E3E3] tabular-nums uppercase">
                              {config.fgColor}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-col gap-1">
                          <label
                            htmlFor="qr-grad-secondary"
                            className="font-label text-[12px] font-semibold text-on-surface dark:text-[#E2E3E3]"
                          >
                            Color secundario
                          </label>
                          <div className="flex items-center gap-2 p-2 rounded-[10px] border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#242728]">
                            <input
                              id="qr-grad-secondary"
                              type="color"
                              value={config.gradientSecondaryColor}
                              onChange={(e) =>
                                setConfig((prev) => ({
                                  ...prev,
                                  gradientSecondaryColor: e.target.value,
                                }))
                              }
                              className="w-8 h-8 rounded-sm border border-outline-variant dark:border-[#444749] cursor-pointer p-0 bg-transparent"
                            />
                            <span className="font-label text-[12px] font-semibold text-on-surface dark:text-[#E2E3E3] tabular-nums uppercase">
                              {config.gradientSecondaryColor}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Color terciario opcional con interruptor */}
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor="qr-grad-tertiary-toggle"
                            className="font-label text-[12px] font-semibold text-on-surface dark:text-[#E2E3E3] cursor-pointer"
                          >
                            Color terciario (opcional)
                          </label>
                          <button
                            id="qr-grad-tertiary-toggle"
                            type="button"
                            role="switch"
                            aria-checked={config.useTertiaryColor}
                            onClick={() =>
                              setConfig((prev) => ({
                                ...prev,
                                useTertiaryColor: !prev.useTertiaryColor,
                              }))
                            }
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-brand-vibrant ${
                              config.useTertiaryColor
                                ? 'bg-[#1E40AF] dark:bg-[#3B82F6]'
                                : 'bg-outline-variant dark:bg-[#444749]'
                            }`}
                          >
                            <span
                              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ease-in-out ${
                                config.useTertiaryColor ? 'translate-x-4' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>

                        {config.useTertiaryColor && (
                          <div className="flex items-center gap-2 p-2 rounded-[10px] border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#242728]">
                            <input
                              id="qr-grad-tertiary"
                              type="color"
                              value={config.gradientTertiaryColor}
                              onChange={(e) =>
                                setConfig((prev) => ({
                                  ...prev,
                                  gradientTertiaryColor: e.target.value,
                                }))
                              }
                              className="w-8 h-8 rounded-sm border border-outline-variant dark:border-[#444749] cursor-pointer p-0 bg-transparent"
                            />
                            <span className="font-label text-[12px] font-semibold text-on-surface dark:text-[#E2E3E3] tabular-nums uppercase">
                              {config.gradientTertiaryColor}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Dirección del degradado */}
                      <div className="flex flex-col gap-1.5">
                        <span className="font-label text-[12px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                          Dirección del degradado
                        </span>
                        <div
                          className="grid grid-cols-2 sm:grid-cols-4 gap-1.5"
                          role="radiogroup"
                          aria-label="Dirección del degradado"
                        >
                          {(
                            [
                              { id: 'vertical', symbol: '↓', label: 'Vertical' },
                              { id: 'horizontal', symbol: '→', label: 'Horizontal' },
                              { id: 'diagonal', symbol: '↘', label: 'Diagonal' },
                              { id: 'radial', symbol: '◎', label: 'Radial' },
                            ] as const
                          ).map((dir) => {
                            const active = config.gradientDirection === dir.id;
                            return (
                              <button
                                key={dir.id}
                                type="button"
                                role="radio"
                                aria-checked={active}
                                onClick={() =>
                                  setConfig((prev) => ({
                                    ...prev,
                                    gradientDirection: dir.id as GradientDirection,
                                  }))
                                }
                                className={`inline-flex items-center justify-center gap-1 py-2 px-2 rounded-md font-label text-[12px] font-medium transition-colors duration-150 cursor-pointer ${
                                  active
                                    ? 'border-2 border-brand-vibrant dark:border-[#3B82F6] bg-primary-container/60 dark:bg-[#3B82F6]/20 text-primary dark:text-[#E2E3E3]'
                                    : 'border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#242728] text-on-surface dark:text-[#C4C7C7] hover:border-brand-vibrant'
                                }`}
                              >
                                <span aria-hidden="true">{dir.symbol}</span>
                                <span>{dir.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Color de fondo en modo degradado */}
                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor="qr-bg-color-gradient"
                          className="font-label text-[12px] font-semibold text-on-surface dark:text-[#E2E3E3]"
                        >
                          Color de fondo
                        </label>
                        <div className="flex items-center gap-2 p-2 rounded-[10px] border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#242728]">
                          <input
                            id="qr-bg-color-gradient"
                            type="color"
                            value={config.bgColor}
                            onChange={(e) => setConfig((prev) => ({ ...prev, bgColor: e.target.value }))}
                            className="w-8 h-8 rounded-sm border border-outline-variant dark:border-[#444749] cursor-pointer p-0 bg-transparent"
                          />
                          <span className="font-label text-[12px] font-semibold text-on-surface dark:text-[#E2E3E3] tabular-nums uppercase">
                            {config.bgColor}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Validación de contraste WCAG (< 4.5:1) */}
                  {hasLowContrast && (
                    <div
                      role="status"
                      className="flex items-start gap-2 p-3 rounded-md bg-warning-container dark:bg-[#DF7412]/15 border border-warning-accent/40 text-on-warning-container dark:text-[#FDBA74]"
                    >
                      <p className="font-body text-[12px] leading-[18px]">
                        ⚠️ El contraste podría afectar el escaneo — prueba tu QR antes de usarlo
                      </p>
                    </div>
                  )}
                </div>

                {/* Forma de puntos */}
                <div className="flex flex-col gap-2">
                  <span className="font-label text-[13px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                    Forma de puntos
                  </span>
                  <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Forma de puntos">
                    {(
                      [
                        { id: 'square', label: 'Cuadrado' },
                        { id: 'round', label: 'Redondo' },
                        { id: 'diamond', label: 'Diamante' },
                      ] as const
                    ).map((opt) => {
                      const active = config.dotShape === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setConfig((prev) => ({ ...prev, dotShape: opt.id }))}
                          className={`flex flex-col items-center gap-1 p-4 rounded-md transition-colors duration-150 cursor-pointer ${
                            active
                              ? 'border-2 border-brand-vibrant dark:border-[#3B82F6] bg-primary-container/50 dark:bg-[#3B82F6]/20'
                              : 'border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#191C1E] hover:border-brand-vibrant'
                          }`}
                        >
                          {opt.id === 'square' && (
                            <svg
                              width="24"
                              height="24"
                              viewBox="0 0 24 24"
                              fill="currentColor"
                              className={
                                active
                                  ? 'text-primary dark:text-[#3B82F6]'
                                  : 'text-on-surface-variant dark:text-[#C4C7C7]'
                              }
                              aria-hidden="true"
                            >
                              <rect x="4" y="4" width="7" height="7" />
                              <rect x="13" y="4" width="7" height="7" />
                              <rect x="4" y="13" width="7" height="7" />
                              <rect x="13" y="13" width="7" height="7" />
                            </svg>
                          )}
                          {opt.id === 'round' && (
                            <svg
                              width="24"
                              height="24"
                              viewBox="0 0 24 24"
                              fill="currentColor"
                              className={
                                active
                                  ? 'text-primary dark:text-[#3B82F6]'
                                  : 'text-on-surface-variant dark:text-[#C4C7C7]'
                              }
                              aria-hidden="true"
                            >
                              <circle cx="7.5" cy="7.5" r="3.5" />
                              <circle cx="16.5" cy="7.5" r="3.5" />
                              <circle cx="7.5" cy="16.5" r="3.5" />
                              <circle cx="16.5" cy="16.5" r="3.5" />
                            </svg>
                          )}
                          {opt.id === 'diamond' && (
                            <svg
                              width="24"
                              height="24"
                              viewBox="0 0 24 24"
                              fill="currentColor"
                              className={
                                active
                                  ? 'text-primary dark:text-[#3B82F6]'
                                  : 'text-on-surface-variant dark:text-[#C4C7C7]'
                              }
                              aria-hidden="true"
                            >
                              <polygon points="7.5,3.5 11.5,7.5 7.5,11.5 3.5,7.5" />
                              <polygon points="16.5,3.5 20.5,7.5 16.5,11.5 12.5,7.5" />
                              <polygon points="7.5,12.5 11.5,16.5 7.5,20.5 3.5,16.5" />
                              <polygon points="16.5,12.5 20.5,16.5 16.5,20.5 12.5,16.5" />
                            </svg>
                          )}
                          <span
                            className={`font-label text-[12px] font-medium ${
                              active
                                ? 'text-primary dark:text-[#E2E3E3]'
                                : 'text-on-surface dark:text-[#C4C7C7]'
                            }`}
                          >
                            {opt.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Estilo de ojos del QR */}
                <div className="flex flex-col gap-2">
                  <span className="font-label text-[13px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                    Estilo de ojos del QR
                  </span>
                  <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Estilo de ojos del QR">
                    {(
                      [
                        { id: 'square', label: 'Clásico' },
                        { id: 'rounded', label: 'Redondeado' },
                        { id: 'circle', label: 'Circular' },
                      ] as const
                    ).map((opt) => {
                      const active = config.eyeStyle === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setConfig((prev) => ({ ...prev, eyeStyle: opt.id }))}
                          className={`flex flex-col items-center gap-1 p-4 rounded-md transition-colors duration-150 cursor-pointer ${
                            active
                              ? 'border-2 border-brand-vibrant dark:border-[#3B82F6] bg-primary-container/50 dark:bg-[#3B82F6]/20'
                              : 'border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#191C1E] hover:border-brand-vibrant'
                          }`}
                        >
                          {opt.id === 'square' && (
                            <svg
                              width="24"
                              height="24"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                              className={
                                active
                                  ? 'text-primary dark:text-[#3B82F6]'
                                  : 'text-on-surface-variant dark:text-[#C4C7C7]'
                              }
                              aria-hidden="true"
                            >
                              <rect x="4" y="4" width="16" height="16" />
                              <rect x="9" y="9" width="6" height="6" fill="currentColor" stroke="none" />
                            </svg>
                          )}
                          {opt.id === 'rounded' && (
                            <svg
                              width="24"
                              height="24"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                              className={
                                active
                                  ? 'text-primary dark:text-[#3B82F6]'
                                  : 'text-on-surface-variant dark:text-[#C4C7C7]'
                              }
                              aria-hidden="true"
                            >
                              <rect x="4" y="4" width="16" height="16" rx="4" />
                              <rect x="9" y="9" width="6" height="6" rx="1.5" fill="currentColor" stroke="none" />
                            </svg>
                          )}
                          {opt.id === 'circle' && (
                            <svg
                              width="24"
                              height="24"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                              className={
                                active
                                  ? 'text-primary dark:text-[#3B82F6]'
                                  : 'text-on-surface-variant dark:text-[#C4C7C7]'
                              }
                              aria-hidden="true"
                            >
                              <circle cx="12" cy="12" r="8" />
                              <circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" />
                            </svg>
                          )}
                          <span
                            className={`font-label text-[12px] font-medium ${
                              active
                                ? 'text-primary dark:text-[#E2E3E3]'
                                : 'text-on-surface dark:text-[#C4C7C7]'
                            }`}
                          >
                            {opt.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Pestaña 2: Logo y Marco */}
            {activeTab === 'logo' && (
              <div
                key="panel-logo"
                id="studio-panel-logo"
                role="tabpanel"
                aria-labelledby="studio-tab-logo"
                className="flex flex-col gap-6 qr-panel-animate"
              >
                <div className="flex flex-col gap-2">
                  <span className="font-label text-[13px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                    Imagen de logo (PNG o JPG, máx. 2 MB)
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-surface dark:bg-[#191C1E] border border-outline-variant dark:border-[#444749] text-on-surface dark:text-[#E2E3E3] hover:bg-surface-container-low dark:hover:bg-[#191C1E]/80 focus-within:ring-2 focus-within:ring-brand-vibrant transition-colors duration-150 cursor-pointer">
                      <span
                        className="material-symbols-outlined text-[20px] text-brand-vibrant dark:text-[#3B82F6]"
                        aria-hidden="true"
                      >
                        upload
                      </span>
                      <span className="font-label text-[13px] font-semibold">
                        {uploadingLogo ? 'Validando imagen...' : 'Subir imagen de logo'}
                      </span>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg"
                        onChange={handleLogoFileChange}
                        className="sr-only"
                      />
                    </label>
                    {(config.logoDataUrl || loadedLogoImg) && (
                      <button
                        type="button"
                        onClick={handleClearLogo}
                        className="inline-flex items-center gap-1 px-4 py-2 rounded-md border border-outline-variant dark:border-[#444749] text-on-surface-variant dark:text-[#C4C7C7] hover:text-error hover:border-error font-label text-[13px] font-semibold transition-colors duration-150 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          delete
                        </span>
                        <span>Quitar logo</span>
                      </button>
                    )}
                  </div>
                  {logoError && (
                    <p role="alert" className="font-body text-[12px] text-error dark:text-[#F87171]">
                      {logoError}
                    </p>
                  )}

                  {/* Aviso de escaneo */}
                  <div
                    className="flex items-start gap-2 p-4 rounded-md bg-warning-container dark:bg-[#DF7412]/15 text-on-warning-container dark:text-[#FDBA74]"
                    role="note"
                  >
                    <span
                      className="material-symbols-outlined text-[20px] text-warning-accent shrink-0 mt-0.5"
                      aria-hidden="true"
                    >
                      warning
                    </span>
                    <p className="font-body text-[12px] leading-[18px]">
                      Si tu logo es muy grande, el código podría no escanearse correctamente
                    </p>
                  </div>
                </div>

                {/* Slider tamaño del logo */}
                <label className="flex flex-col gap-2 w-full">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-[13px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                      Tamaño del logo
                    </span>
                    <span className="font-label text-[13px] font-semibold text-primary dark:text-[#3B82F6] tabular-nums">
                      {config.logoSize}%
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-body text-[12px] text-on-surface-variant dark:text-[#C4C7C7] tabular-nums">
                      10%
                    </span>
                    <input
                      type="range"
                      min={10}
                      max={40}
                      step={1}
                      value={config.logoSize}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, logoSize: Number(e.target.value) }))
                      }
                      className="w-full h-2 rounded-full bg-surface-container-high dark:bg-[#444749] accent-brand-vibrant dark:accent-[#3B82F6] cursor-pointer focus:outline-none focus:ring-2 focus:ring-brand-vibrant/30"
                    />
                    <span className="font-body text-[12px] text-on-surface-variant dark:text-[#C4C7C7] tabular-nums">
                      40%
                    </span>
                  </div>
                </label>

                {/* Texto del marco */}
                <label className="flex flex-col gap-1 w-full">
                  <span className="font-label text-[13px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                    Texto del marco
                  </span>
                  <input
                    id="qr-frame-text-input"
                    type="text"
                    value={config.frameText}
                    maxLength={32}
                    onChange={(e) => setConfig((prev) => ({ ...prev, frameText: e.target.value }))}
                    placeholder="Ej. Escanea aquí"
                    className="w-full rounded-[10px] border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#191C1E] px-4 py-2 font-body text-[14px] text-on-surface dark:text-[#E2E3E3] placeholder:text-outline dark:placeholder:text-[#C4C7C7]/60 focus:border-brand-vibrant dark:focus:border-[#3B82F6] focus:ring-2 focus:ring-brand-vibrant/20 focus:outline-none transition-colors duration-150"
                  />
                </label>

                {/* Color del texto del marco */}
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="qr-frame-text-color"
                    className="font-label text-[13px] font-semibold text-on-surface dark:text-[#E2E3E3]"
                  >
                    Color del texto del marco
                  </label>
                  <div className="flex items-center gap-2 p-2 rounded-[10px] border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#191C1E]">
                    <input
                      id="qr-frame-text-color"
                      type="color"
                      value={config.frameTextColor}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, frameTextColor: e.target.value }))
                      }
                      className="w-9 h-9 rounded-sm border border-outline-variant dark:border-[#444749] cursor-pointer p-0 bg-transparent"
                    />
                    <span className="font-label text-[13px] font-semibold text-on-surface dark:text-[#E2E3E3] tabular-nums uppercase">
                      {config.frameTextColor}
                    </span>
                  </div>
                </div>

                {/* Tipo de letra del marco */}
                <div className="flex flex-col gap-2">
                  <span className="font-label text-[13px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                    Tipo de letra del marco
                  </span>
                  <div
                    className="grid grid-cols-3 gap-2"
                    role="radiogroup"
                    aria-label="Tipo de letra del marco"
                  >
                    {(
                      [
                        { id: 'sans', label: 'Moderna', sampleClass: 'font-sans' },
                        { id: 'serif', label: 'Editorial', sampleClass: 'font-serif' },
                        { id: 'mono', label: 'Técnica', sampleClass: 'font-mono' },
                      ] as const
                    ).map((fontOpt) => {
                      const active = config.frameFont === fontOpt.id;
                      return (
                        <button
                          key={fontOpt.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() =>
                            setConfig((prev) => ({ ...prev, frameFont: fontOpt.id as FrameFont }))
                          }
                          className={`flex flex-col items-center gap-0.5 py-2.5 px-3 rounded-md transition-colors duration-150 cursor-pointer ${
                            active
                              ? 'border-2 border-brand-vibrant dark:border-[#3B82F6] bg-primary-container/50 dark:bg-[#3B82F6]/20 text-primary dark:text-[#E2E3E3]'
                              : 'border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#191C1E] hover:border-brand-vibrant text-on-surface dark:text-[#C4C7C7]'
                          }`}
                        >
                          <span className={`text-[15px] font-semibold ${fontOpt.sampleClass}`}>
                            Aa
                          </span>
                          <span className="font-label text-[12px] font-medium">
                            {fontOpt.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Posición del marco */}
                <div className="flex flex-col gap-2">
                  <span className="font-label text-[13px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                    Posición del marco
                  </span>
                  <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Posición del marco">
                    {(
                      [
                        { id: 'none', label: 'Sin marco' },
                        { id: 'bottom', label: 'Abajo' },
                        { id: 'top', label: 'Arriba' },
                      ] as const
                    ).map((opt) => {
                      const active = config.framePos === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() =>
                            setConfig((prev) => ({ ...prev, framePos: opt.id as FramePosition }))
                          }
                          className={`py-2 px-4 rounded-md font-label text-[12px] font-medium transition-colors duration-150 cursor-pointer ${
                            active
                              ? 'border-2 border-brand-vibrant dark:border-[#3B82F6] bg-primary-container/50 dark:bg-[#3B82F6]/20 text-primary dark:text-[#E2E3E3]'
                              : 'border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#191C1E] hover:border-brand-vibrant text-on-surface dark:text-[#C4C7C7]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Pestaña 3: Tamaño y Descarga */}
            {activeTab === 'tamano' && (
              <div
                key="panel-tamano"
                id="studio-panel-tamano"
                role="tabpanel"
                aria-labelledby="studio-tab-tamano"
                className="flex flex-col gap-6 qr-panel-animate"
              >
                <div className="flex flex-col gap-2">
                  <span className="font-label text-[13px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                    Resolución de exportación
                  </span>
                  <div
                    className="grid grid-cols-3 gap-2"
                    role="radiogroup"
                    aria-label="Resolución de exportación"
                  >
                    {(
                      [
                        { res: 512, desc: 'Web rápida' },
                        { res: 1024, desc: 'Recomendado' },
                        { res: 2048, desc: 'Alta impresión' },
                      ] as const
                    ).map((opt) => {
                      const active = config.resolution === opt.res;
                      return (
                        <button
                          key={opt.res}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() =>
                            setConfig((prev) => ({
                              ...prev,
                              resolution: opt.res as ExportResolution,
                            }))
                          }
                          className={`flex flex-col items-center gap-1 p-4 rounded-md transition-colors duration-150 cursor-pointer ${
                            active
                              ? 'border-2 border-brand-vibrant dark:border-[#3B82F6] bg-primary-container/50 dark:bg-[#3B82F6]/20'
                              : 'border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#191C1E] hover:border-brand-vibrant'
                          }`}
                        >
                          <span
                            className={`font-title text-[16px] font-semibold tabular-nums ${
                              active
                                ? 'text-primary dark:text-[#E2E3E3]'
                                : 'text-on-surface dark:text-[#E2E3E3]'
                            }`}
                          >
                            {opt.res}px
                          </span>
                          <span
                            className={`font-body text-[12px] ${
                              active
                                ? 'text-primary dark:text-[#C4C7C7]'
                                : 'text-on-surface-variant dark:text-[#C4C7C7]'
                            }`}
                          >
                            {opt.desc}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={downloading || Boolean(contentError)}
                  onClick={handleDownloadPng}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-4 rounded-md bg-primary dark:bg-[#3B82F6] text-on-primary shadow-md hover:bg-brand-vibrant dark:hover:bg-[#2563EB] disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-vibrant focus-visible:ring-offset-2 transition-colors duration-150 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                    download
                  </span>
                  <span className="font-label text-[15px] font-semibold">
                    {downloading ? 'Generando PNG...' : 'Descargar mi QR en PNG'}
                  </span>
                </button>
              </div>
            )}
          </div>
        </article>

        {/* Columna Derecha (55%): Vista previa en tiempo real + AdSense + Validación + Descarga */}
        <article className="bg-surface dark:bg-[#242728] border border-outline-variant dark:border-[#444749] rounded-xl p-4 sm:p-6 shadow-sm flex flex-col items-center gap-6 transition-colors duration-300 ease-in-out">
          <div className="w-full flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className="material-symbols-outlined text-[20px] text-brand-vibrant dark:text-[#3B82F6]"
                aria-hidden="true"
              >
                qr_code_2
              </span>
              <h2 className="font-title text-[16px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                Vista previa en vivo
              </h2>
            </div>

            <div className="flex items-center gap-3 text-[12px] font-medium text-on-surface-variant dark:text-[#C4C7C7]">
              <span className="tabular-nums">{config.resolution} px</span>
              <span aria-hidden="true">·</span>
              {scannableState === 'high' && (
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                  <span aria-hidden="true">✅</span>
                  <span>Escaneable verificado</span>
                </span>
              )}
              {scannableState === 'medium' && (
                <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold">
                  <span aria-hidden="true">⚠️</span>
                  <span>Escaneabilidad media — recomendado probar con tu teléfono</span>
                </span>
              )}
              {scannableState === 'low' && (
                <span className="inline-flex items-center gap-1 text-orange-600 dark:text-orange-400 font-semibold">
                  <span aria-hidden="true">⚠️</span>
                  <span>Algunos lectores pueden tener dificultades</span>
                </span>
              )}
              {scannableState === 'checking' && <span>Verificando lectura...</span>}
              {scannableState === 'unverified' && (
                <span className="inline-flex items-center gap-1 text-error dark:text-[#F87171] font-semibold">
                  <span aria-hidden="true">❌</span>
                  <span>No se puede verificar el código</span>
                </span>
              )}
            </div>
          </div>

          {/* Contenedor AdSense #1 arriba de la vista previa */}
          <AdSenseSlot slotId="preview-top-unit" slotName="preview-top" />

          {/* Escenario de vista previa del QR */}
          <div className="w-full bg-surface-container-low dark:bg-[#191C1E] rounded-lg p-6 sm:p-8 flex items-center justify-center border border-outline-variant dark:border-[#444749] transition-colors duration-300 ease-in-out">
            <div className="bg-white rounded-lg p-4 sm:p-6 shadow-md flex flex-col items-center gap-2 transition-colors duration-150">
              {config.framePos === 'top' && config.frameText.trim().length > 0 && (
                <p
                  className={`${mapFrameFontClass(config.frameFont)} text-[15px] font-semibold text-center px-2`}
                  style={{ color: config.frameTextColor }}
                >
                  {config.frameText.trim()}
                </p>
              )}

              <div
                ref={qrMountRef}
                aria-label="Vista previa del código QR generada con qr-code-styling"
                className="w-[240px] h-[240px] sm:w-[288px] sm:h-[288px] flex items-center justify-center overflow-hidden rounded-sm"
              >
                <canvas
                  ref={previewCanvasRef}
                  width={288}
                  height={288}
                  className="w-full h-full object-contain block"
                />
              </div>

              {config.framePos === 'bottom' && config.frameText.trim().length > 0 && (
                <p
                  className={`${mapFrameFontClass(config.frameFont)} text-[15px] font-semibold text-center px-2`}
                  style={{ color: config.frameTextColor }}
                >
                  {config.frameText.trim()}
                </p>
              )}
            </div>
          </div>

          {(scannableState === 'medium' || scannableState === 'low') && (
            <div
              className="w-full flex items-start gap-2 p-3 rounded-md bg-amber-50 dark:bg-amber-500/15 border border-amber-300/60 dark:border-amber-400/30 text-amber-900 dark:text-amber-200"
              role="status"
            >
              <span className="material-symbols-outlined text-[20px] text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true">
                warning
              </span>
              <p className="font-body text-[13px] leading-5">
                {scannableState === 'low'
                  ? 'Escaneabilidad baja — verifica antes de usar. Puedes descargar el PNG igualmente.'
                  : 'Escaneabilidad media — recomendado probar con tu teléfono antes de imprimir. Puedes descargar libremente.'}
              </p>
            </div>
          )}

          {scannableState === 'unverified' && (
            <div
              className="w-full flex items-start gap-2 p-3 rounded-md bg-red-50 dark:bg-red-500/15 border border-red-300/70 dark:border-red-400/30 text-red-900 dark:text-red-200"
              role="alert"
            >
              <span className="material-symbols-outlined text-[20px] text-error dark:text-[#F87171] shrink-0" aria-hidden="true">
                error
              </span>
              <p className="font-body text-[13px] leading-5">
                No se puede verificar el código automáticamente. Aumenta el contraste si es posible y pruébalo con tu teléfono, aunque puedes descargarlo ahora mismo.
              </p>
            </div>
          )}

          {/* Botón de descarga principal + opción de guardar en cuenta */}
          <div className="w-full flex flex-col gap-2">
            <div className="flex flex-col sm:flex-row gap-2 w-full">
              <button
                type="button"
                disabled={downloading || Boolean(contentError)}
                onClick={handleDownloadPng}
                className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-4 rounded-lg bg-primary dark:bg-[#3B82F6] text-on-primary shadow-lg hover:bg-brand-vibrant dark:hover:bg-[#2563EB] disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-vibrant focus-visible:ring-offset-2 transition-colors duration-150 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                  download
                </span>
                <span className="font-headline text-[18px] sm:text-[20px] font-semibold">
                  {downloading ? 'Exportando PNG...' : 'Descargar PNG'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    onRequireAuth?.();
                  } else {
                    setSaveModalOpen(true);
                  }
                }}
                className="inline-flex items-center justify-center gap-2 px-4 py-4 rounded-lg bg-surface dark:bg-[#191C1E] border border-outline-variant dark:border-[#444749] text-on-surface dark:text-[#E2E3E3] hover:bg-surface-container-low dark:hover:bg-[#191C1E]/80 font-label text-[14px] font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap"
              >
                <span
                  className="material-symbols-outlined text-[20px] text-brand-vibrant dark:text-[#3B82F6]"
                  aria-hidden="true"
                >
                  bookmark_add
                </span>
                <span>{user ? 'Guardar en cuenta' : 'Guardar'}</span>
              </button>
            </div>

            {feedback && (
              <p
                className={`font-body text-[13px] text-center min-h-5 ${
                  feedback.includes('bloqueada') || feedback.includes('No se pudo')
                    ? 'text-error'
                    : 'text-primary dark:text-[#3B82F6]'
                }`}
                aria-live="polite"
              >
                {feedback}
              </p>
            )}
          </div>
        </article>
      </div>

      {/* Sección 3 — Tarjetas de Beneficios */}
      <section aria-labelledby="benefits-heading" className="w-full pt-4 flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <h2
            id="benefits-heading"
            className="font-headline text-[22px] sm:text-[26px] font-bold text-[#1E293B] dark:text-[#F1F5F9] transition-colors duration-300 ease-in-out"
          >
            ¿Por qué usar Qrly?
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <article className="p-6 rounded-[12px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] shadow-xs flex flex-col gap-3 transition-colors duration-300 ease-in-out">
            <span
              className="material-symbols-outlined text-[34px] text-[#1E40AF] dark:text-[#3B82F6]"
              aria-hidden="true"
            >
              sell
            </span>
            <h3 className="font-headline text-[17px] font-bold text-[#1E293B] dark:text-[#F1F5F9]">
              🆓 Siempre Gratis
            </h3>
            <p className="font-body text-[14px] leading-6 text-slate-600 dark:text-slate-300">
              Genera y descarga sin límites. Sin cuentas obligatorias ni planes ocultos.
            </p>
          </article>

          <article className="p-6 rounded-[12px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] shadow-xs flex flex-col gap-3 transition-colors duration-300 ease-in-out">
            <span
              className="material-symbols-outlined text-[34px] text-[#1E40AF] dark:text-[#3B82F6]"
              aria-hidden="true"
            >
              palette
            </span>
            <h3 className="font-headline text-[17px] font-bold text-[#1E293B] dark:text-[#F1F5F9]">
              🎨 Diseño Completo
            </h3>
            <p className="font-body text-[14px] leading-6 text-slate-600 dark:text-slate-300">
              Degradados, formas, colores de marco y tipografía. Tu marca, en cada detalle.
            </p>
          </article>

          <article className="p-6 rounded-[12px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] shadow-xs flex flex-col gap-3 transition-colors duration-300 ease-in-out">
            <span
              className="material-symbols-outlined text-[34px] text-[#1E40AF] dark:text-[#3B82F6]"
              aria-hidden="true"
            >
              high_quality
            </span>
            <h3 className="font-headline text-[17px] font-bold text-[#1E293B] dark:text-[#F1F5F9]">
              📥 Alta Calidad
            </h3>
            <p className="font-body text-[14px] leading-6 text-slate-600 dark:text-slate-300">
              Descarga en PNG: 512px, 1024px y 2048px. Listo para imprimir y compartir.
            </p>
          </article>

          <article className="p-6 rounded-[12px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] shadow-xs flex flex-col gap-3 transition-colors duration-300 ease-in-out">
            <span
              className="material-symbols-outlined text-[34px] text-[#1E40AF] dark:text-[#3B82F6]"
              aria-hidden="true"
            >
              check_circle
            </span>
            <h3 className="font-headline text-[17px] font-bold text-[#1E293B] dark:text-[#F1F5F9]">
              ✅ Sin Complicaciones
            </h3>
            <p className="font-body text-[14px] leading-6 text-slate-600 dark:text-slate-300">
              Escribe, diseña, descarga. Tres pasos. Cero correos solicitados.
            </p>
          </article>
        </div>
      </section>

      {/* Sección 4 — Cómo Funciona */}
      <section aria-labelledby="how-it-works-heading" className="w-full pt-4 flex flex-col gap-5">
        <h2
          id="how-it-works-heading"
          className="font-headline text-[22px] sm:text-[26px] font-bold text-[#1E293B] dark:text-[#F1F5F9] transition-colors duration-300 ease-in-out"
        >
          ¿Cómo crear tu código QR?
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <article className="p-6 rounded-[12px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] shadow-xs flex flex-col gap-2.5 transition-colors duration-300 ease-in-out">
            <span className="inline-flex w-9 h-9 items-center justify-center rounded-[12px] bg-[#1E40AF]/10 dark:bg-[#3B82F6]/20 text-[#1E40AF] dark:text-[#3B82F6] font-headline text-[15px] font-bold">
              1
            </span>
            <h3 className="font-headline text-[16px] font-bold text-[#1E293B] dark:text-[#F1F5F9]">
              Paso 1 — Escribe tu contenido
            </h3>
            <p className="font-body text-[14px] leading-6 text-slate-600 dark:text-slate-300">
              Pega el enlace, texto o información que deseas compartir. La vista previa se actualiza al instante.
            </p>
          </article>

          <article className="p-6 rounded-[12px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] shadow-xs flex flex-col gap-2.5 transition-colors duration-300 ease-in-out">
            <span className="inline-flex w-9 h-9 items-center justify-center rounded-[12px] bg-[#1E40AF]/10 dark:bg-[#3B82F6]/20 text-[#1E40AF] dark:text-[#3B82F6] font-headline text-[15px] font-bold">
              2
            </span>
            <h3 className="font-headline text-[16px] font-bold text-[#1E293B] dark:text-[#F1F5F9]">
              Paso 2 — Personaliza tu diseño
            </h3>
            <p className="font-body text-[14px] leading-6 text-slate-600 dark:text-slate-300">
              Elige colores, degradados, forma de puntos, estilo de ojos del QR, sube tu logotipo y ajusta el marco con tu texto y tipografía.
            </p>
          </article>

          <article className="p-6 rounded-[12px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] shadow-xs flex flex-col gap-2.5 transition-colors duration-300 ease-in-out">
            <span className="inline-flex w-9 h-9 items-center justify-center rounded-[12px] bg-[#1E40AF]/10 dark:bg-[#3B82F6]/20 text-[#1E40AF] dark:text-[#3B82F6] font-headline text-[15px] font-bold">
              3
            </span>
            <h3 className="font-headline text-[16px] font-bold text-[#1E293B] dark:text-[#F1F5F9]">
              Paso 3 — Descarga y comparte
            </h3>
            <p className="font-body text-[14px] leading-6 text-slate-600 dark:text-slate-300">
              Verifica que tu código sea escaneable, elige el tamaño que necesitas y descárgalo en PNG. ¡Listo para usar! ✅
            </p>
          </article>
        </div>
      </section>

      {/* Sección 5 — Preguntas Frecuentes */}
      <section aria-labelledby="faq-heading" className="w-full pt-4 flex flex-col gap-5">
        <h2
          id="faq-heading"
          className="font-headline text-[22px] sm:text-[26px] font-bold text-[#1E293B] dark:text-[#F1F5F9] transition-colors duration-300 ease-in-out"
        >
          Preguntas frecuentes
        </h2>

        <div className="flex flex-col gap-3">
          <article className="p-5 rounded-[12px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] shadow-xs flex flex-col gap-1.5 transition-colors duration-300 ease-in-out">
            <h3 className="font-headline text-[16px] font-semibold text-[#1E293B] dark:text-[#F1F5F9]">
              ❓ ¿Necesito crear una cuenta?
            </h3>
            <p className="font-body text-[14px] leading-6 text-slate-600 dark:text-slate-300">
              No. Puedes generar y descargar códigos QR sin registrarte. Solo si necesitas acceso a la API o a la plataforma de Marca Blanca te pediremos crear una cuenta.
            </p>
          </article>

          <article className="p-5 rounded-[12px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] shadow-xs flex flex-col gap-1.5 transition-colors duration-300 ease-in-out">
            <h3 className="font-headline text-[16px] font-semibold text-[#1E293B] dark:text-[#F1F5F9]">
              ❓ ¿Hay un límite de uso?
            </h3>
            <p className="font-body text-[14px] leading-6 text-slate-600 dark:text-slate-300">
              No. Puedes generar todos los códigos que necesites. Si usas Qrly para fines comerciales, consulta nuestros planes de API y Marca Blanca.
            </p>
          </article>

          <article className="p-5 rounded-[12px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] shadow-xs flex flex-col gap-1.5 transition-colors duration-300 ease-in-out">
            <h3 className="font-headline text-[16px] font-semibold text-[#1E293B] dark:text-[#F1F5F9]">
              ❓ ¿El código QR vence o caduca?
            </h3>
            <p className="font-body text-[14px] leading-6 text-slate-600 dark:text-slate-300">
              No. Tu código QR contiene directamente tu información. No tiene fecha de caducidad y seguirá funcionando siempre.
            </p>
          </article>

          <article className="p-5 rounded-[12px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] shadow-xs flex flex-col gap-1.5 transition-colors duration-300 ease-in-out">
            <h3 className="font-headline text-[16px] font-semibold text-[#1E293B] dark:text-[#F1F5F9]">
              ❓ ¿Por qué dice &quot;No escaneable&quot;?
            </h3>
            <p className="font-body text-[14px] leading-6 text-slate-600 dark:text-slate-300">
              Es una recomendación de seguridad. Si tu teléfono lee el código sin problemas, está bien. Solo procura usar suficiente contraste y no colocar logos demasiado grandes.
            </p>
          </article>

          <article className="p-5 rounded-[12px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] shadow-xs flex flex-col gap-1.5 transition-colors duration-300 ease-in-out">
            <h3 className="font-headline text-[16px] font-semibold text-[#1E293B] dark:text-[#F1F5F9]">
              ❓ ¿Puedo usar mi propio logotipo?
            </h3>
            <p className="font-body text-[14px] leading-6 text-slate-600 dark:text-slate-300">
              ¡Sí! Sube tu imagen en formato PNG o JPG (máximo 2 MB). Te sugerimos dejar un margen blanco alrededor para mejor legibilidad.
            </p>
          </article>
        </div>
      </section>

      {/* Modal para guardar QR en cuenta autenticada */}
      {saveModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSaveModalOpen(false)}
        >
          <form
            onSubmit={handleSaveToAccount}
            onClick={(e) => e.stopPropagation()}
            className="bg-surface dark:bg-[#242728] border border-outline-variant dark:border-[#444749] rounded-xl max-w-md w-full p-6 shadow-xl flex flex-col gap-4"
          >
            <h3 className="font-headline text-[18px] font-semibold text-on-surface dark:text-[#E2E3E3]">
              Guardar QR en tu cuenta
            </h3>
            <label className="flex flex-col gap-1">
              <span className="font-label text-[13px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                Nombre del código QR
              </span>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={saveName}
                onChange={(e) => setSaveName(e.target.value)}
                placeholder="Ej. Carta Digital Restaurante"
                className="w-full rounded-[10px] border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#191C1E] px-4 py-2 font-body text-[14px] text-on-surface dark:text-[#E2E3E3] focus:border-brand-vibrant focus:outline-none"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSaveModalOpen(false)}
                className="px-4 py-2 rounded-md border border-outline-variant dark:border-[#444749] text-on-surface-variant dark:text-[#C4C7C7] hover:bg-surface-container-low dark:hover:bg-[#191C1E] font-label text-[13px] font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingQr}
                className="px-4 py-2 rounded-md bg-primary dark:bg-[#3B82F6] text-on-primary hover:bg-brand-vibrant font-label text-[13px] font-semibold cursor-pointer"
              >
                {savingQr ? 'Guardando...' : 'Guardar QR'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};
