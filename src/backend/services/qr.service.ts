import QRCode from 'qrcode';
import type { QrConfig } from '../../shared/types.ts';

export interface GeneratedQrOutput {
  pngDataUrl: string;
  svg: string;
  resolution: number;
  errorCorrectionLevel: 'H' | 'M';
}

/**
 * Servicio de generación de códigos QR en el servidor (para endpoints públicos y API REST).
 * Utiliza nivel de corrección 'H' cuando hay logotipo para preservar la escaneabilidad.
 */
export async function generateQrOnServer(config: QrConfig): Promise<GeneratedQrOutput> {
  const ecl: 'H' | 'M' = config.logoDataUrl ? 'H' : 'M';

  const pngDataUrl = await QRCode.toDataURL(config.content, {
    width: config.resolution,
    margin: 2,
    errorCorrectionLevel: ecl,
    color: {
      dark: config.fgColor,
      light: config.bgColor,
    },
  });

  const svg = await QRCode.toString(config.content, {
    type: 'svg',
    width: config.resolution,
    margin: 2,
    errorCorrectionLevel: ecl,
    color: {
      dark: config.fgColor,
      light: config.bgColor,
    },
  });

  return {
    pngDataUrl,
    svg,
    resolution: config.resolution,
    errorCorrectionLevel: ecl,
  };
}
