import { compressImageForFastTransfer } from '../anamaria/anaMariaPipeline';
import { calculateSceneCount } from '../config/models';
import { ExtractedFrame, ProductVariation, VeoModelMode } from '../types';
import { selectRepresentativeKeyframes } from './frameSampler';

// Margem segura abaixo do limite de 4.5 MB do Vercel (FUNCTION_PAYLOAD_TOO_LARGE)
export const VERCEL_SAFE_PAYLOAD_BYTES = 3_600_000;

export type ImageCompressorFn = (
  srcUrlOrBase64: string,
  maxDimension: number,
  quality: number,
  forceCompress?: boolean
) => Promise<string>;

export interface BuildAnalyzeVideoPayloadParams {
  durationSeconds: number;
  frames: ExtractedFrame[];
  variations: ProductVariation[];
  audioBase64?: string;
  modelPhotoUrl?: string | null;
  veoModelMode: VeoModelMode;
  additionalInstructions: string;
  productInfo: string;
  aiProfile: string;
  compressImage?: ImageCompressorFn;
  maxPayloadBytes?: number;
}

function estimateJsonSize(obj: unknown): number {
  return JSON.stringify(obj).length;
}

/**
 * Reduz com segurança um Data URI de áudio WAV PCM 16-bit mono caso o payload total
 * exceda o limite seguro mesmo após comprimir imagens e frames.
 */
function trimWavBase64ToMaxBytes(audioDataUri: string, maxDataUriLength: number): string {
  if (!audioDataUri || audioDataUri.length <= maxDataUriLength) return audioDataUri;
  const prefixMatch = audioDataUri.match(/^(data:audio\/[^;]+;base64,)(.*)$/);
  if (!prefixMatch) return '';

  const prefix = prefixMatch[1];
  const rawBase64 = prefixMatch[2];
  try {
    const decode =
      typeof atob === 'function'
        ? (b64: string) => {
            const bin = atob(b64);
            const arr = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
            return arr;
          }
        : (b64: string) => new Uint8Array(Buffer.from(b64, 'base64'));

    const encode =
      typeof btoa === 'function'
        ? (bytes: Uint8Array) => {
            let bin = '';
            const chunk = 8192;
            for (let i = 0; i < bytes.length; i += chunk) {
              bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk) as any);
            }
            return btoa(bin);
          }
        : (bytes: Uint8Array) => Buffer.from(bytes).toString('base64');

    const bytes = decode(rawBase64);
    if (bytes.length <= 44) return '';

    const targetRawBytes = Math.floor(((maxDataUriLength - prefix.length) * 3) / 4);
    // Garante tamanho par após o cabeçalho WAV de 44 bytes (PCM 16-bit)
    const maxDataBytes = Math.max(16000, ((targetRawBytes - 44) >> 1) << 1);
    const totalLen = Math.min(bytes.length, 44 + maxDataBytes);
    const sliced = bytes.slice(0, totalLen);
    const view = new DataView(sliced.buffer, sliced.byteOffset, sliced.byteLength);
    view.setUint32(4, sliced.byteLength - 8, true);
    view.setUint32(40, sliced.byteLength - 44, true);
    return `${prefix}${encode(sliced)}`;
  } catch {
    return '';
  }
}

/**
 * Monta e comprime o payload de /api/analyze-video (Modo Clonagem) garantindo que:
 * 1) Apenas os keyframes representativos usados pelo backend sejam enviados (~12 frames @ low detail);
 * 2) Apenas até 2 fotos comprimidas por variação (e foto da modelo) sejam enviadas;
 * 3) O JSON final fique estritamente abaixo do limite de 4.5 MB do Vercel (FUNCTION_PAYLOAD_TOO_LARGE).
 */
export async function buildAnalyzeVideoPayload(params: BuildAnalyzeVideoPayloadParams) {
  const {
    durationSeconds,
    frames,
    variations,
    audioBase64,
    modelPhotoUrl,
    veoModelMode,
    additionalInstructions,
    productInfo,
    aiProfile,
    compressImage = compressImageForFastTransfer,
    maxPayloadBytes = VERCEL_SAFE_PAYLOAD_BYTES,
  } = params;

  const validDuration = Math.min(40, Math.max(4, Math.round(Number(durationSeconds) || 12)));
  const calculatedScenes = calculateSceneCount(validDuration, veoModelMode);

  // Passo 1: Selecionar os mesmos 12 keyframes que o servidor usa + comprimir para detail: 'low' (512px)
  const representativeFrames = selectRepresentativeKeyframes(frames, validDuration, calculatedScenes, 12);
  let compressedFrames: ExtractedFrame[] = await Promise.all(
    representativeFrames.map(async (f) => ({
      ...f,
      dataUrl: await compressImage(f.dataUrl, 512, 0.72, f.dataUrl.length > 55_000),
    }))
  );

  // Passo 2: Comprimir até 2 fotos por variação (o analyzeVideo no servidor lê .slice(0, 2)) e foto da modelo
  let compressedVariations = await Promise.all(
    variations.map(async (v, i) => {
      const subset = (v.photos || []).filter(Boolean).slice(0, 2);
      const compPhotos = await Promise.all(
        subset.map((p) => compressImage(p, 1024, 0.82, p.length > 180_000))
      );
      return {
        id: v.id,
        name: v.name || `Variação ${i + 1}`,
        photos: compPhotos,
      };
    })
  );

  let compressedModelPhoto = modelPhotoUrl
    ? await compressImage(modelPhotoUrl, 1024, 0.82, modelPhotoUrl.length > 180_000)
    : modelPhotoUrl;

  let effectiveAudio = audioBase64;

  const assemble = () => ({
    durationSeconds,
    frames: compressedFrames,
    additionalInstructions,
    productInfo,
    modelPhotoUrl: compressedModelPhoto,
    veoModelMode,
    variations: compressedVariations,
    audioBase64: effectiveAudio,
    aiProfile,
  });

  let payload = assemble();
  if (estimateJsonSize(payload) <= maxPayloadBytes) {
    return payload;
  }

  // Fallback progressivo 1: reduzir frames para max 8 e 384px JPEG 0.62
  const reducedFrames = selectRepresentativeKeyframes(frames, validDuration, calculatedScenes, 8);
  compressedFrames = await Promise.all(
    reducedFrames.map(async (f) => ({
      ...f,
      dataUrl: await compressImage(f.dataUrl, 384, 0.62, true),
    }))
  );
  payload = assemble();
  if (estimateJsonSize(payload) <= maxPayloadBytes) {
    return payload;
  }

  // Fallback progressivo 2: comprimir fotos das variações e da modelo para 768px JPEG 0.72
  compressedVariations = await Promise.all(
    compressedVariations.map(async (v) => ({
      ...v,
      photos: await Promise.all(v.photos.map((p) => compressImage(p, 768, 0.72, true))),
    }))
  );
  if (compressedModelPhoto) {
    compressedModelPhoto = await compressImage(compressedModelPhoto, 768, 0.72, true);
  }
  payload = assemble();
  if (estimateJsonSize(payload) <= maxPayloadBytes) {
    return payload;
  }

  // Fallback progressivo 3: manter 1 foto principal por variação se houver múltiplas variações
  compressedVariations = compressedVariations.map((v) => ({
    ...v,
    photos: v.photos.slice(0, 1),
  }));
  payload = assemble();
  if (estimateJsonSize(payload) <= maxPayloadBytes) {
    return payload;
  }

  // Fallback progressivo 4: reduzir fotos e frames mais agressivamente antes de cortar o áudio
  compressedFrames = compressedFrames.slice(0, 6);
  compressedFrames = await Promise.all(
    compressedFrames.map(async (f) => ({
      ...f,
      dataUrl: await compressImage(f.dataUrl, 320, 0.55, true),
    }))
  );
  compressedVariations = await Promise.all(
    compressedVariations.map(async (v) => ({
      ...v,
      photos: await Promise.all(v.photos.map((p) => compressImage(p, 576, 0.65, true))),
    }))
  );
  if (compressedModelPhoto) {
    compressedModelPhoto = await compressImage(compressedModelPhoto, 576, 0.65, true);
  }
  payload = assemble();
  if (estimateJsonSize(payload) <= maxPayloadBytes) {
    return payload;
  }

  // Fallback final: ajustar duração do WAV mantendo cabeçalho válido para nunca estourar 413
  if (effectiveAudio) {
    const withoutAudioSize = estimateJsonSize({ ...payload, audioBase64: '' });
    const remainingBudget = Math.max(0, maxPayloadBytes - withoutAudioSize - 1024);
    effectiveAudio =
      remainingBudget >= 64_000 ? trimWavBase64ToMaxBytes(effectiveAudio, remainingBudget) : undefined;
    payload = assemble();
  }

  return payload;
}

/**
 * Comprime imagens de referência do Modo Clonagem para /api/generate-scene-image e /api/audit-image-fidelity
 */
export async function compressCloneImageForApi(
  srcUrlOrBase64: string,
  maxDimension = 1024,
  quality = 0.84
): Promise<string> {
  if (!srcUrlOrBase64) return srcUrlOrBase64;
  return compressImageForFastTransfer(
    srcUrlOrBase64,
    maxDimension,
    quality,
    srcUrlOrBase64.length > 220_000
  );
}
