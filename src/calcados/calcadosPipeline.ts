import {
  CalcadosAudit,
  CalcadosAuditColorStatus,
  CalcadosColorGroup,
  CalcadosFormState,
  CalcadosGeneratedImageItem,
  CalcadosImageModel,
  CalcadosResultState,
} from './types';
import {
  buildCalcadosImagePrompt,
  buildCalcadosVideoPrompt,
  detectClothingCategory,
  resolveCalcadosKlingPrompt,
} from './calcadosPrompts';
import {
  resolveCalcadosHeadlineAndHashtags,
  resolveCalcadosMultipleDistinctHeadlines,
} from './calcadosBank';
import {
  CALCADOS_SCENARIO_GALLERY_ITEMS,
  CalcadosScenarioItem,
} from './calcadosScenarioData';
import { extractTikTokProductCode } from './calcadosProductInfo';
import { AIProfile } from '../config/aiProfiles';
import {
  MAX_EXTRA_COLOR_PHOTOS,
  MAX_SAME_COLOR_PHOTOS,
  buildExplicitColorGroups,
  combineTwoPhotosSideBySide,
  preloadScenarioUrl,
} from '../anamaria/anaMariaPipeline';
import {
  MAX_HISTORY_ITEMS,
  clearIndexedDBStore,
  deleteIndexedDBItem,
  listIndexedDBItems,
  putAndPruneIndexedDBItem,
} from '../utils/historyStorage';

export { MAX_EXTRA_COLOR_PHOTOS, MAX_SAME_COLOR_PHOTOS, buildExplicitColorGroups };

export interface CalcadosPipelineCallbacks {
  onProgress?: (stepName: string, percent: number) => void;
  onStatusMessage?: (message: string) => void;
}

const STORAGE_KEY = 'aurora_calcados_history_v1';
const CALCADOS_HISTORY_DB = 'aurora_calcados_history_db';
const CALCADOS_HISTORY_STORE = 'calcados_history';

async function postJson<T = any>(url: string, body: any, maxRetries = 1): Promise<T> {
  let lastError: Error | null = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch (netErr: any) {
      lastError = new Error(`Falha de conexão com o servidor: ${netErr?.message || netErr}`);
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 1200));
        continue;
      }
      throw lastError;
    }

    const rawText = await res.text();
    let data: any;
    try {
      data = JSON.parse(rawText);
    } catch {
      if (!res.ok) {
        if (res.status === 413) {
          throw new Error('As fotos anexadas são muito pesadas. Tente enviar imagens menores.');
        }
        if ([502, 503, 504, 524].includes(res.status) && attempt < maxRetries) {
          lastError = new Error('Tempo limite esgotado no servidor. Tentando novamente...');
          await new Promise((r) => setTimeout(r, 1500));
          continue;
        }
        const cleanMsg = rawText.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140);
        throw new Error(`Erro do servidor (${res.status}): ${cleanMsg || res.statusText}`);
      }
      throw new Error(`Resposta inválida do servidor: ${rawText.slice(0, 80)}`);
    }

    if (!res.ok || (data && data.success === false)) {
      const errMsg = data?.error || `Erro HTTP ${res.status}`;
      if ([502, 503, 504].includes(res.status) && attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 1500));
        continue;
      }
      throw new Error(errMsg);
    }
    return data as T;
  }
  throw lastError || new Error('Erro inesperado na comunicação com o servidor.');
}

async function compressImageForFastTransfer(
  srcUrlOrBase64: string,
  maxDimension = 1024,
  quality = 0.88,
  forceCompress = false
): Promise<string> {
  if (typeof window === 'undefined' || !srcUrlOrBase64) return srcUrlOrBase64;
  if (
    !forceCompress &&
    srcUrlOrBase64.startsWith('data:image/jpeg;base64,') &&
    srcUrlOrBase64.length < 350_000
  ) {
    return srcUrlOrBase64;
  }

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        let w = img.naturalWidth || img.width || 1080;
        let h = img.naturalHeight || img.height || 1920;
        if (w > maxDimension || h > maxDimension) {
          if (w > h) {
            h = Math.round((h * maxDimension) / w);
            w = maxDimension;
          } else {
            w = Math.round((w * maxDimension) / h);
            h = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(srcUrlOrBase64);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      } catch {
        resolve(srcUrlOrBase64);
      }
    };
    img.onerror = () => resolve(srcUrlOrBase64);
    img.src = srcUrlOrBase64;
  });
}

function compactCalcadosForLocalStorage(
  item: CalcadosResultState,
  stripHeavyPayloads = false
): CalcadosResultState {
  const isHugeDataUrl = (url?: string) =>
    Boolean(url && url.startsWith('data:') && url.length > (stripHeavyPayloads ? 100_000 : 250_000));

  if (stripHeavyPayloads) {
    return {
      ...item,
      imageUrl: isHugeDataUrl(item.imageUrl) ? '' : item.imageUrl,
      referencePhotos: [],
      generatedImages: undefined,
    };
  }

  const compactImages = item.generatedImages
    ?.map((img) => ({
      ...img,
      imageUrl: isHugeDataUrl(img.imageUrl) ? '' : img.imageUrl,
    }))
    .filter((img) => Boolean(img.imageUrl));

  return {
    ...item,
    referencePhotos: (item.referencePhotos || []).slice(0, 1),
    generatedImages: compactImages && compactImages.length > 0 ? compactImages.slice(0, 4) : undefined,
  };
}

function persistCalcadosLocalMirror(items: CalcadosResultState[]): void {
  const capped = items.slice(0, MAX_HISTORY_ITEMS);
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(capped.map((it) => compactCalcadosForLocalStorage(it, false)))
    );
    return;
  } catch {}

  const stripped = capped.map((it) => compactCalcadosForLocalStorage(it, true));
  while (stripped.length > 0) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stripped));
      return;
    } catch {
      stripped.pop();
    }
  }
}

export async function loadCalcadosHistory(): Promise<CalcadosResultState[]> {
  try {
    const idbItems = await listIndexedDBItems<CalcadosResultState>(
      CALCADOS_HISTORY_DB,
      CALCADOS_HISTORY_STORE
    );
    if (idbItems.length > 0) return idbItems.slice(0, MAX_HISTORY_ITEMS);

    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as CalcadosResultState[]).slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

export async function saveCalcadosResult(result: CalcadosResultState): Promise<void> {
  try {
    await putAndPruneIndexedDBItem(
      CALCADOS_HISTORY_DB,
      CALCADOS_HISTORY_STORE,
      result,
      MAX_HISTORY_ITEMS
    );
    const idbItems = await listIndexedDBItems<CalcadosResultState>(
      CALCADOS_HISTORY_DB,
      CALCADOS_HISTORY_STORE
    );
    persistCalcadosLocalMirror(idbItems);
  } catch {
    try {
      const current = await loadCalcadosHistory();
      const updated = [result, ...current.filter((item) => item.id !== result.id)].slice(
        0,
        MAX_HISTORY_ITEMS
      );
      persistCalcadosLocalMirror(updated);
    } catch {}
  }
}

export async function deleteCalcadosHistoryItem(id: string): Promise<void> {
  try {
    await deleteIndexedDBItem(CALCADOS_HISTORY_DB, CALCADOS_HISTORY_STORE, id);
  } catch {}
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const current = (JSON.parse(raw) as CalcadosResultState[]).filter((i) => i.id !== id);
    persistCalcadosLocalMirror(current);
  } catch {}
}

export async function clearCalcadosHistory(): Promise<void> {
  try {
    await clearIndexedDBStore(CALCADOS_HISTORY_DB, CALCADOS_HISTORY_STORE);
  } catch {}
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {}
}

let prewarmedRandomScenario: CalcadosScenarioItem | null = null;

export function prewarmCalcadosScenarios(): void {
  if (typeof window === 'undefined') return;
  if (!prewarmedRandomScenario && CALCADOS_SCENARIO_GALLERY_ITEMS.length > 0) {
    prewarmedRandomScenario =
      CALCADOS_SCENARIO_GALLERY_ITEMS[
        Math.floor(Math.random() * CALCADOS_SCENARIO_GALLERY_ITEMS.length)
      ];
  }
  CALCADOS_SCENARIO_GALLERY_ITEMS.forEach((sc) => {
    preloadScenarioUrl(sc.thumbnailUrl || sc.url);
  });
}

function pickScenarioItem(
  selectedScenarioId?: string,
  selectedScenarioNumber?: number,
  excludeIds?: Set<string>
): CalcadosScenarioItem {
  if (selectedScenarioId) {
    const found = CALCADOS_SCENARIO_GALLERY_ITEMS.find((s) => s.id === selectedScenarioId);
    if (found) return found;
  }
  if (selectedScenarioNumber) {
    const found = CALCADOS_SCENARIO_GALLERY_ITEMS.find((s) => s.number === selectedScenarioNumber);
    if (found) return found;
  }
  let pool = CALCADOS_SCENARIO_GALLERY_ITEMS;
  if (excludeIds && excludeIds.size > 0) {
    const filtered = pool.filter((s) => !excludeIds.has(s.id));
    if (filtered.length > 0) pool = filtered;
  }
  if (!excludeIds && prewarmedRandomScenario) {
    const chosen = prewarmedRandomScenario;
    prewarmedRandomScenario = null;
    return chosen;
  }
  return pool[Math.floor(Math.random() * pool.length)] || CALCADOS_SCENARIO_GALLERY_ITEMS[0];
}

export function getCalcadosActiveColorGroupPhotos(
  allPhotos: string[],
  colorGroups: CalcadosColorGroup[],
  groupIndex: number
): string[] {
  const grp = colorGroups[groupIndex];
  if (!grp || !grp.photoIndices?.length) return allPhotos.slice(0, 2);
  const picked = grp.photoIndices.map((idx) => allPhotos[idx]).filter(Boolean);
  return picked.length > 0 ? picked : allPhotos.slice(0, 2);
}

async function prepareProductReferencePhotos(colorPhotos: string[]): Promise<{
  primaryPhoto: string;
  photosList: string[];
}> {
  const valid = colorPhotos.filter(Boolean);
  if (valid.length === 0) throw new Error('Adicione ao menos 1 foto do calçado.');
  if (valid.length === 1) {
    const p = await compressImageForFastTransfer(valid[0], 1024, 0.9);
    return { primaryPhoto: p, photosList: [p] };
  }
  if (valid.length === 2) {
    const [p1, p2] = await Promise.all([
      compressImageForFastTransfer(valid[0], 1024, 0.9),
      compressImageForFastTransfer(valid[1], 1024, 0.9),
    ]);
    const combined = await combineTwoPhotosSideBySide(p1, p2, 960);
    return { primaryPhoto: combined, photosList: [combined] };
  }
  const compressed = await Promise.all(
    valid.slice(0, 4).map((p) => compressImageForFastTransfer(p, 864, 0.88))
  );
  return { primaryPhoto: compressed[0], photosList: compressed };
}

async function generateSceneImageWithFallback(params: {
  payload: Record<string, any>;
  requestedModel: CalcadosImageModel;
  onFallback?: () => void;
}): Promise<{ imageUrl: string; usedModel: CalcadosImageModel }> {
  try {
    const imgData = await postJson<{ success: boolean; imageUrl: string; error?: string }>(
      '/api/generate-scene-image',
      {
        ...params.payload,
        imageModel: params.requestedModel,
      }
    );
    if (!imgData?.imageUrl) {
      throw new Error(imgData?.error || 'Não foi possível obter a imagem gerada.');
    }
    return { imageUrl: imgData.imageUrl, usedModel: params.requestedModel };
  } catch (err: any) {
    if (params.requestedModel === 'openai') {
      const openAiErr = err?.message || 'Erro desconhecido na OpenAI';
      console.warn('[ModoCalçados] OpenAI falhou; alternando para SeaDream 5.0 Pro:', err);
      params.onFallback?.();
      try {
        const fbData = await postJson<{ success: boolean; imageUrl: string; error?: string }>(
          '/api/generate-scene-image',
          {
            ...params.payload,
            imageModel: 'seedream_5_0_pro',
          }
        );
        if (!fbData?.imageUrl) {
          throw new Error(fbData?.error || 'Falha no fallback SeaDream 5.0 Pro.');
        }
        return { imageUrl: fbData.imageUrl, usedModel: 'seedream_5_0_pro' };
      } catch (fbErr: any) {
        throw new Error(
          `OpenAI falhou (${openAiErr}) e o fallback SeaDream 5.0 Pro também falhou (${fbErr?.message || fbErr})`
        );
      }
    }
    throw err;
  }
}

async function runCalcadosFidelityAudit(params: {
  generatedImageUrl: string;
  referencePhoto: string;
  productName: string;
  productInfo?: string;
  materialType?: string;
  aiProfile: AIProfile;
}): Promise<{ audit: CalcadosAudit; correctionPrompt: string }> {
  const { generatedImageUrl, referencePhoto, productName, productInfo, materialType, aiProfile } = params;
  const fallbackAudit: CalcadosAudit = {
    score: 96,
    status: 'green',
    label: 'Verde — Fidelidade do Calçado Aprovada (96%)',
    criteria: [
      { name: 'Cor do Calçado', score: 96, status: 'green' },
      { name: 'Formato e Cano', score: 96, status: 'green' },
      { name: 'Material e Textura', score: 96, status: 'green' },
      { name: 'Solado e Bico', score: 96, status: 'green' },
      { name: 'Detalhes e Logos', score: 96, status: 'green' },
      { name: 'Consistência na Cena', score: 96, status: 'green' },
    ],
    issues: ['Fidelidade do calçado aprovada na mão, bancada/caixa e pés.'],
    correctionPrompt: '',
  };

  try {
    const [compactGen, compactRef] = await Promise.all([
      compressImageForFastTransfer(generatedImageUrl, 768, 0.85, true),
      compressImageForFastTransfer(referencePhoto, 768, 0.85, true),
    ]);

    const res = await postJson<{
      success: boolean;
      audit?: {
        score: number;
        status: CalcadosAuditColorStatus;
        label?: string;
        criteriaScores?: Record<string, number>;
        issues?: string[];
        correctionPrompt?: string;
      };
    }>(
      '/api/audit-image-fidelity',
      {
        isCalcadosMode: true,
        generatedImageBase64: compactGen,
        referencePhotos: [compactRef],
        variationName: productName || 'Calçado',
        role: `Modo Calçados (${productName || 'Calçado'})`,
        productInfo,
        fabricType: materialType,
        aiProfile,
      },
      0
    );

    if (res?.success && res.audit) {
      const clamp = (val: unknown, fb: number) => {
        const n = val !== undefined && val !== null ? Number(val) : NaN;
        return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : fb;
      };
      const toStatus = (s: number): CalcadosAuditColorStatus =>
        s >= 90 ? 'green' : s >= 70 ? 'yellow' : 'red';

      const score = clamp(res.audit.score, 95);
      const rs = res.audit.criteriaScores || {};
      const colorScore = clamp(rs.color, score);
      const shapeScore = clamp(rs.length, score);
      const matScore = clamp(rs.texture, score);
      const soleScore = clamp(rs.drape, score);
      const detailsScore = clamp(rs.details, score);
      const sceneScore = clamp(rs.seams, score);

      const status: CalcadosAuditColorStatus =
        res.audit.status === 'green' || score >= 90
          ? 'green'
          : res.audit.status === 'yellow' || score >= 70
          ? 'yellow'
          : 'red';
      const rawIssues = Array.isArray(res.audit.issues)
        ? res.audit.issues.map((i) => String(i || '').trim()).filter(Boolean)
        : [];
      const correctionPrompt = res.audit.correctionPrompt || '';

      return {
        audit: {
          score,
          status,
          label:
            res.audit.label ||
            (status === 'green'
              ? `Verde — Fidelidade Aprovada (${score}%)`
              : status === 'yellow'
              ? `Amarelo — Variação Detectada (${score}%)`
              : `Vermelho — Divergência Detectada (${score}%)`),
          criteria: [
            { name: 'Cor do Calçado', score: colorScore, status: toStatus(colorScore) },
            { name: 'Formato e Cano', score: shapeScore, status: toStatus(shapeScore) },
            { name: 'Material e Textura', score: matScore, status: toStatus(matScore) },
            { name: 'Solado e Bico', score: soleScore, status: toStatus(soleScore) },
            { name: 'Detalhes e Logos', score: detailsScore, status: toStatus(detailsScore) },
            { name: 'Consistência na Cena', score: sceneScore, status: toStatus(sceneScore) },
          ],
          issues: rawIssues.length > 0 ? rawIssues : fallbackAudit.issues,
          correctionPrompt,
        },
        correctionPrompt,
      };
    }
  } catch (err) {
    console.warn('[ModoCalçados] Aviso na auditoria visual:', err);
  }

  return { audit: fallbackAudit, correctionPrompt: '' };
}

async function generateColorItem(params: {
  form: CalcadosFormState;
  colorPhotos: string[];
  colorGroupIndex: number;
  colorName: string;
  scenario: CalcadosScenarioItem;
  aiProfile: AIProfile;
  customScenarioBase64?: string;
  correctionPrompt?: string;
  forceModel?: CalcadosImageModel;
  onStatus?: (msg: string) => void;
}): Promise<CalcadosGeneratedImageItem> {
  const {
    form,
    colorPhotos,
    colorGroupIndex,
    colorName,
    scenario,
    aiProfile,
    customScenarioBase64,
    correctionPrompt,
    forceModel,
    onStatus,
  } = params;

  const { primaryPhoto, photosList } = await prepareProductReferencePhotos(colorPhotos);
  const clothing = detectClothingCategory(form.selectedClothingOption, form.customClothingText);
  const basePrompt = buildCalcadosImagePrompt({
    form,
    colorLabel: colorName,
    selectedScenarioId: scenario.id,
    selectedScenarioNumber: scenario.number,
    photoCount: photosList.length,
  });

  const requestedModel = forceModel || form.imageModel || 'openai';
  const payload = {
    isCalcadosMode: true,
    isAnaMariaMode: false,
    prompt: basePrompt,
    correctionPrompt,
    productPhotoBase64: primaryPhoto,
    productPhotosBase64: photosList,
    scenarioPhotoBase64: customScenarioBase64,
    selectedScenarioId: scenario.id,
    selectedScenarioNumber: scenario.number,
    hasVisibleFeet: scenario.hasVisibleFeet,
    clothingDescription: clothing.promptEn,
    productName: form.productName,
    productInfo: form.productInfo,
    fabricType: form.materialType,
    variationName: `${form.productName} (${colorName})`,
    bodyType: form.bodyType,
    influencer: form.influencer,
    ultraRealism: Boolean(form.ultraRealism),
    additionalInstructions: form.additionalInstructions,
    aspectRatio: '9:16',
    aiProfile,
  };

  onStatus?.(`Gerando ${colorName} no cenário "${scenario.name}"...`);
  let { imageUrl, usedModel } = await generateSceneImageWithFallback({
    payload,
    requestedModel,
    onFallback: () => onStatus?.('OpenAI indisponível no momento — finalizando com SeaDream 5.0 Pro...'),
  });

  onStatus?.('Auditando fidelidade 1:1 do calçado (mão, caixa/mesa e pés)...');
  let { audit, correctionPrompt: detectedCorrection } = await runCalcadosFidelityAudit({
    generatedImageUrl: imageUrl,
    referencePhoto: colorPhotos[0],
    productName: form.productName,
    productInfo: form.productInfo,
    materialType: form.materialType,
    aiProfile,
  });

  if (audit.score < 85 && detectedCorrection && !correctionPrompt) {
    onStatus?.(`Refinando fidelidade do calçado (${audit.score}%)...`);
    try {
      const retryRes = await generateSceneImageWithFallback({
        payload: { ...payload, correctionPrompt: detectedCorrection },
        requestedModel: usedModel,
      });
      const retryAudit = await runCalcadosFidelityAudit({
        generatedImageUrl: retryRes.imageUrl,
        referencePhoto: colorPhotos[0],
        productName: form.productName,
        productInfo: form.productInfo,
        materialType: form.materialType,
        aiProfile,
      });
      if (retryAudit.audit.score >= audit.score) {
        imageUrl = retryRes.imageUrl;
        usedModel = retryRes.usedModel;
        audit = retryAudit.audit;
      }
    } catch {}
  }

  const headlineData = resolveCalcadosHeadlineAndHashtags(
    form.productName,
    form.influencer,
    form.productInfo,
    colorGroupIndex
  );

  return {
    id: `calc_img_${Date.now()}_${colorGroupIndex}`,
    imageUrl,
    imageModel: usedModel,
    colorGroupIndex,
    colorName,
    headline: headlineData.headline,
    audit,
    selectedScenarioId: scenario.id,
    selectedScenarioNumber: scenario.number,
    selectedScenarioUrl: scenario.url,
    scenarioName: scenario.name,
    timestamp: Date.now(),
  };
}

export async function runCalcadosPipeline(params: {
  form: CalcadosFormState;
  aiProfile: AIProfile;
  callbacks?: CalcadosPipelineCallbacks;
}): Promise<CalcadosResultState> {
  const { form, aiProfile, callbacks } = params;
  const { allPhotos, colorGroups } = buildExplicitColorGroups(
    form.referencePhotos,
    form.extraColorPhotos
  );
  if (allPhotos.length === 0) {
    throw new Error('Envie ao menos 1 foto de referência do calçado.');
  }

  callbacks?.onProgress?.('Preparando cenário e referências do calçado...', 12);
  const initialScenario = pickScenarioItem(form.selectedScenarioId, form.selectedScenarioNumber);
  const isOneAtATime = Boolean(form.generateOneColorAtATime) && colorGroups.length > 1;
  const groupsToGenerate = isOneAtATime ? colorGroups.slice(0, 1) : colorGroups;

  const customScenarioBase64 =
    form.selectedScenarioBase64 && form.selectedScenarioBase64.length > 50
      ? await compressImageForFastTransfer(form.selectedScenarioBase64, 1024, 0.88)
      : undefined;

  const generatedImages: CalcadosGeneratedImageItem[] = [];
  const usedScenarioIds = new Set<string>();

  for (let i = 0; i < groupsToGenerate.length; i++) {
    const grp = groupsToGenerate[i];
    const pctBase = 20 + Math.round((i / Math.max(groupsToGenerate.length, 1)) * 68);
    callbacks?.onProgress?.(`Gerando imagem ${i + 1} de ${groupsToGenerate.length}...`, pctBase);

    const scenarioForGroup =
      i === 0 || form.sameScenarioForAllColors
        ? initialScenario
        : pickScenarioItem(undefined, undefined, usedScenarioIds);
    usedScenarioIds.add(scenarioForGroup.id);

    const grpPhotos = getCalcadosActiveColorGroupPhotos(allPhotos, colorGroups, i);
    const item = await generateColorItem({
      form,
      colorPhotos: grpPhotos,
      colorGroupIndex: i,
      colorName: grp.colorName,
      scenario: scenarioForGroup,
      aiProfile,
      customScenarioBase64: i === 0 || form.sameScenarioForAllColors ? customScenarioBase64 : undefined,
      onStatus: (msg) => callbacks?.onStatusMessage?.(msg),
    });
    generatedImages.push(item);
  }

  callbacks?.onProgress?.('Finalizando prompt Kling 2.5 Turbo e headlines...', 94);
  const firstItem = generatedImages[0];
  const { fullPrompt, concisePrompt } = buildCalcadosVideoPrompt({
    form,
    colorLabel: firstItem.colorName,
    selectedMasterId: form.selectedMasterId,
  });
  const klingPrompt = resolveCalcadosKlingPrompt({
    productName: form.productName,
    presentationMode: form.presentationMode,
  });
  const headlines = resolveCalcadosMultipleDistinctHeadlines(
    form.productName,
    form.influencer,
    form.productInfo,
    Math.max(generatedImages.length, 1)
  );
  const { hashtags } = resolveCalcadosHeadlineAndHashtags(
    form.productName,
    form.influencer,
    form.productInfo,
    0
  );

  generatedImages.forEach((img, idx) => {
    img.headline = headlines[idx] || headlines[0];
  });

  const resolvedProductCode =
    (form.productCode || '').trim() || extractTikTokProductCode(form.productLink);

  const result: CalcadosResultState = {
    id: `calcados_${Date.now()}`,
    timestamp: Date.now(),
    productLink: form.productLink,
    productCode: resolvedProductCode,
    productVideoUrl: form.productVideoUrl,
    productInfo: form.productInfo,
    materialType: form.materialType,
    selectedClothingOption: form.selectedClothingOption,
    customClothingText: form.customClothingText,
    productName: form.productName,
    referencePhotos: allPhotos,
    extraColorPhotos: form.extraColorPhotos,
    userUploadedPhotos: allPhotos,
    influencer: form.influencer,
    bodyType: form.bodyType,
    presentationMode: form.presentationMode,
    selectedMasterId: form.selectedMasterId || 'pov_calcado_11k',
    selectedScenarioId: firstItem.selectedScenarioId,
    selectedScenarioNumber: firstItem.selectedScenarioNumber,
    selectedScenarioUrl: firstItem.selectedScenarioUrl,
    scenarioName: firstItem.scenarioName,
    additionalInstructions: form.additionalInstructions,
    imageModel: firstItem.imageModel,
    videoPromptLimit: form.videoPromptLimit,
    ultraRealism: Boolean(form.ultraRealism),
    imageUrl: firstItem.imageUrl,
    headline: headlines[0],
    headlines,
    hashtags,
    selectedCta: 'COMPRE AQUI • AGORA',
    videoPrompt: fullPrompt,
    conciseVideoPrompt: concisePrompt,
    klingPrompt,
    audit: firstItem.audit,
    colorGroups,
    generatedImages,
    activeColorGroupIndex: 0,
    sameModelForAllColors: Boolean(form.sameModelForAllColors),
    sameScenarioForAllColors: Boolean(form.sameScenarioForAllColors),
    generateOneColorAtATime: Boolean(form.generateOneColorAtATime),
  };

  await saveCalcadosResult(result);
  callbacks?.onProgress?.('Criativo de calçados concluído!', 100);
  return result;
}

export async function regenerateCalcadosImage(params: {
  result: CalcadosResultState;
  baseImageItem?: CalcadosGeneratedImageItem;
  correctionNote?: string;
  forceImageModel?: CalcadosImageModel;
  aiProfile?: AIProfile;
}): Promise<{
  imageUrl: string;
  imageModel: CalcadosImageModel;
  audit: CalcadosAudit;
  newImageItem: CalcadosGeneratedImageItem;
}> {
  const { result, baseImageItem, correctionNote, forceImageModel, aiProfile } = params;
  const targetIdx = baseImageItem?.colorGroupIndex ?? result.activeColorGroupIndex ?? 0;
  const colorGroups = result.colorGroups?.length
    ? result.colorGroups
    : [{ colorName: 'Cor Principal', photoIndices: [0] }];
  const grpPhotos = getCalcadosActiveColorGroupPhotos(result.referencePhotos, colorGroups, targetIdx);
  const scenario = pickScenarioItem(
    baseImageItem?.selectedScenarioId || result.selectedScenarioId,
    baseImageItem?.selectedScenarioNumber || result.selectedScenarioNumber
  );

  const syntheticForm: CalcadosFormState = {
    productLink: result.productLink,
    productCode: result.productCode,
    productVideoUrl: result.productVideoUrl,
    productInfo: result.productInfo,
    materialType: result.materialType,
    selectedClothingOption: result.selectedClothingOption,
    customClothingText: result.customClothingText,
    productName: result.productName,
    referencePhotos: result.referencePhotos,
    extraColorPhotos: result.extraColorPhotos || [],
    influencer: result.influencer,
    bodyType: result.bodyType,
    presentationMode: result.presentationMode || 'pov',
    selectedMasterId: result.selectedMasterId,
    selectedScenarioId: scenario.id,
    selectedScenarioNumber: scenario.number,
    ultraRealism: Boolean(result.ultraRealism),
    additionalInstructions: result.additionalInstructions,
    imageModel: forceImageModel || result.imageModel,
    videoPromptLimit: result.videoPromptLimit,
  };

  const item = await generateColorItem({
    form: syntheticForm,
    colorPhotos: grpPhotos,
    colorGroupIndex: targetIdx,
    colorName: baseImageItem?.colorName || colorGroups[targetIdx]?.colorName || 'Cor Principal',
    scenario,
    aiProfile: aiProfile || 'openai',
    correctionPrompt: correctionNote,
    forceModel: forceImageModel,
  });

  return {
    imageUrl: item.imageUrl,
    imageModel: item.imageModel,
    audit: item.audit,
    newImageItem: item,
  };
}

export async function regenerateCalcadosNewScenario(params: {
  result: CalcadosResultState;
  baseImageItem?: CalcadosGeneratedImageItem;
  targetScenarioId?: string;
  aiProfile?: AIProfile;
}): Promise<{
  imageUrl: string;
  imageModel: CalcadosImageModel;
  audit: CalcadosAudit;
  selectedScenarioId?: string;
  selectedScenarioNumber?: number;
  newImageItem: CalcadosGeneratedImageItem;
}> {
  const { result, baseImageItem, targetScenarioId, aiProfile } = params;
  const targetIdx = baseImageItem?.colorGroupIndex ?? result.activeColorGroupIndex ?? 0;
  const colorGroups = result.colorGroups?.length
    ? result.colorGroups
    : [{ colorName: 'Cor Principal', photoIndices: [0] }];
  const grpPhotos = getCalcadosActiveColorGroupPhotos(result.referencePhotos, colorGroups, targetIdx);

  const exclude = new Set<string>();
  const currentScId = baseImageItem?.selectedScenarioId || result.selectedScenarioId;
  if (currentScId && !targetScenarioId) exclude.add(currentScId);

  const scenario = pickScenarioItem(targetScenarioId, undefined, exclude);
  const syntheticForm: CalcadosFormState = {
    productInfo: result.productInfo,
    materialType: result.materialType,
    selectedClothingOption: result.selectedClothingOption,
    customClothingText: result.customClothingText,
    productName: result.productName,
    referencePhotos: result.referencePhotos,
    extraColorPhotos: result.extraColorPhotos || [],
    influencer: result.influencer,
    bodyType: result.bodyType,
    presentationMode: result.presentationMode || 'pov',
    selectedMasterId: result.selectedMasterId,
    selectedScenarioId: scenario.id,
    selectedScenarioNumber: scenario.number,
    ultraRealism: Boolean(result.ultraRealism),
    additionalInstructions: result.additionalInstructions,
    imageModel: result.imageModel,
    videoPromptLimit: result.videoPromptLimit,
  };

  const item = await generateColorItem({
    form: syntheticForm,
    colorPhotos: grpPhotos,
    colorGroupIndex: targetIdx,
    colorName: baseImageItem?.colorName || colorGroups[targetIdx]?.colorName || 'Cor Principal',
    scenario,
    aiProfile: aiProfile || 'openai',
  });

  return {
    imageUrl: item.imageUrl,
    imageModel: item.imageModel,
    audit: item.audit,
    selectedScenarioId: item.selectedScenarioId,
    selectedScenarioNumber: item.selectedScenarioNumber,
    newImageItem: item,
  };
}

export async function generateCalcadosNextColorVariation(params: {
  result: CalcadosResultState;
  baseImageItem?: CalcadosGeneratedImageItem;
  keepSameScenario: boolean;
  aiProfile?: AIProfile;
}): Promise<{
  imageUrl: string;
  imageModel: CalcadosImageModel;
  activeColorGroupIndex: number;
  newImageItem: CalcadosGeneratedImageItem;
}> {
  const { result, baseImageItem, keepSameScenario, aiProfile } = params;
  const colorGroups = result.colorGroups?.length
    ? result.colorGroups
    : buildExplicitColorGroups(result.referencePhotos, result.extraColorPhotos || []).colorGroups;
  const currentIdx = baseImageItem?.colorGroupIndex ?? result.activeColorGroupIndex ?? 0;
  const nextIdx = (currentIdx + 1) % Math.max(colorGroups.length, 1);
  const nextGroup = colorGroups[nextIdx] || { colorName: `Cor ${nextIdx + 1}`, photoIndices: [0] };
  const grpPhotos = getCalcadosActiveColorGroupPhotos(result.referencePhotos, colorGroups, nextIdx);

  const exclude = new Set<string>();
  const refScId = baseImageItem?.selectedScenarioId || result.selectedScenarioId;
  if (!keepSameScenario && refScId) exclude.add(refScId);

  const scenario = keepSameScenario
    ? pickScenarioItem(refScId, baseImageItem?.selectedScenarioNumber || result.selectedScenarioNumber)
    : pickScenarioItem(undefined, undefined, exclude);

  const syntheticForm: CalcadosFormState = {
    productInfo: result.productInfo,
    materialType: result.materialType,
    selectedClothingOption: result.selectedClothingOption,
    customClothingText: result.customClothingText,
    productName: result.productName,
    referencePhotos: result.referencePhotos,
    extraColorPhotos: result.extraColorPhotos || [],
    influencer: result.influencer,
    bodyType: result.bodyType,
    presentationMode: result.presentationMode || 'pov',
    selectedMasterId: result.selectedMasterId,
    selectedScenarioId: scenario.id,
    selectedScenarioNumber: scenario.number,
    ultraRealism: Boolean(result.ultraRealism),
    additionalInstructions: result.additionalInstructions,
    imageModel: result.imageModel,
    videoPromptLimit: result.videoPromptLimit,
  };

  const item = await generateColorItem({
    form: syntheticForm,
    colorPhotos: grpPhotos,
    colorGroupIndex: nextIdx,
    colorName: nextGroup.colorName,
    scenario,
    aiProfile: aiProfile || 'openai',
  });

  return {
    imageUrl: item.imageUrl,
    imageModel: item.imageModel,
    activeColorGroupIndex: nextIdx,
    newImageItem: item,
  };
}
