import { AnaMariaResultState } from '../anamaria/types';
import { CalcadosResultState } from '../calcados/types';
import { AniaFormState, AniaResultState } from '../ania/types';
import { ProdutoFormState, ProdutoResultState } from '../produto/types';
import { VideoAnalysisResult, VeoModelMode } from '../types';
import {
  clearAnaMariaHistory,
  deleteAnaMariaHistoryItem,
  loadAnaMariaHistory,
} from '../anamaria/anaMariaPipeline';
import {
  clearCalcadosHistory,
  deleteCalcadosHistoryItem,
  loadCalcadosHistory,
} from '../calcados/calcadosPipeline';
import {
  HistoryCreativeItem,
  MAX_HISTORY_ITEMS,
  clearAllCreativesHistory,
  clearIndexedDBStore,
  deleteCreativeFromHistory,
  deleteIndexedDBItem,
  getCreativesHistory,
  listIndexedDBItems,
  putAndPruneIndexedDBItem,
} from './historyStorage';

export type UnifiedAppMode =
  | 'anamaria'
  | 'calcados'
  | 'produtos2'
  | 'ania'
  | 'clone'
  | 'produto';

export interface ModeHistoryMeta {
  id: UnifiedAppMode;
  label: string;
  shortLabel: string;
  badgeClass: string;
}

export const MODE_HISTORY_META: Record<UnifiedAppMode, ModeHistoryMeta> = {
  anamaria: {
    id: 'anamaria',
    label: 'Modo Ana Maria',
    shortLabel: 'Ana Maria',
    badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
  },
  calcados: {
    id: 'calcados',
    label: 'Modo Calçados',
    shortLabel: 'Calçados',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
  },
  produtos2: {
    id: 'produtos2',
    label: 'Modo Produtos 2.0',
    shortLabel: 'Produtos 2.0',
    badgeClass: 'bg-teal-500/20 text-teal-300 border-teal-400/40',
  },
  ania: {
    id: 'ania',
    label: 'Modo Ania',
    shortLabel: 'Ania',
    badgeClass: 'bg-purple-500/20 text-purple-300 border-purple-400/40',
  },
  clone: {
    id: 'clone',
    label: 'Modo Clonagem',
    shortLabel: 'Clonagem',
    badgeClass: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/40',
  },
  produto: {
    id: 'produto',
    label: 'Modo Produto OLD',
    shortLabel: 'Produto OLD',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
  },
};

export interface ExtraModeHistoryRecord {
  id: string;
  mode: 'ania' | 'clone' | 'produto';
  timestamp: number;
  productName: string;
  thumbnailUrl?: string;
  subtitle?: string;
  promptText?: string;
  form?: AniaFormState | ProdutoFormState;
  productInfo?: string;
  additionalInstructions?: string;
  veoModelMode?: VeoModelMode;
  result: AniaResultState | VideoAnalysisResult | ProdutoResultState;
}

export interface UnifiedHistoryEntry {
  uid: string;
  id: string;
  mode: UnifiedAppMode;
  timestamp: number;
  title: string;
  subtitle: string;
  detailsLine: string;
  thumbnailUrl: string;
  copyPromptText: string;
  rawPayload:
    | AnaMariaResultState
    | CalcadosResultState
    | HistoryCreativeItem
    | ExtraModeHistoryRecord;
}

const EXTRA_DB_NAME = 'aurora_unified_extra_modes_db';
const EXTRA_STORE_NAME = 'extra_generations';
const EXTRA_STORAGE_KEY = 'aurora_extra_modes_history_v1';

function compactExtraRecord(record: ExtraModeHistoryRecord): ExtraModeHistoryRecord {
  return {
    ...record,
    form: record.form
      ? ({
          ...record.form,
          // Remove referências gigantes duplicadas caso caia no fallback localStorage
          colors:
            'colors' in record.form && Array.isArray(record.form.colors)
              ? record.form.colors.map((c) => ({ ...c, photoBase64: undefined }))
              : undefined,
          variations:
            'variations' in record.form && Array.isArray(record.form.variations)
              ? record.form.variations.map((v) => ({ ...v, photos: [] }))
              : undefined,
        } as any)
      : undefined,
  };
}

function readExtraFallback(): ExtraModeHistoryRecord[] {
  try {
    const raw = localStorage.getItem(EXTRA_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeExtraFallback(items: ExtraModeHistoryRecord[]): void {
  const trimmed = items.slice(0, MAX_HISTORY_ITEMS).map(compactExtraRecord);
  while (trimmed.length > 0) {
    try {
      localStorage.setItem(EXTRA_STORAGE_KEY, JSON.stringify(trimmed));
      return;
    } catch {
      trimmed.pop();
    }
  }
}

async function saveExtraModeRecord(record: ExtraModeHistoryRecord): Promise<void> {
  try {
    await putAndPruneIndexedDBItem(
      EXTRA_DB_NAME,
      EXTRA_STORE_NAME,
      record,
      MAX_HISTORY_ITEMS
    );
    const items = await listIndexedDBItems<ExtraModeHistoryRecord>(
      EXTRA_DB_NAME,
      EXTRA_STORE_NAME,
      MAX_HISTORY_ITEMS
    );
    writeExtraFallback(items);
  } catch {
    const existing = readExtraFallback().filter((i) => i.id !== record.id);
    writeExtraFallback([record, ...existing]);
  }
}

export async function saveAniaToHistory(
  form: AniaFormState,
  result: AniaResultState,
  existingId?: string
): Promise<string> {
  const id = existingId || `ania_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const firstImg = result.images?.find((im) => im.imageUrl && !im.hasError)?.imageUrl || '';
  const firstPrompt = result.videoPrompts?.[0]?.prompt || result.completeSpeech || '';
  const record: ExtraModeHistoryRecord = {
    id,
    mode: 'ania',
    timestamp: Date.now(),
    productName: result.planning?.peca || form.productName || 'Produto Ania',
    thumbnailUrl: firstImg,
    subtitle: result.description || result.completeSpeech || 'Geração Método Ania',
    promptText: firstPrompt,
    form: {
      ...form,
      colors: form.colors.map((c) => ({ ...c, photoBase64: c.photoBase64 })),
    },
    result,
  };
  await saveExtraModeRecord(record);
  return id;
}

export async function saveCloneToHistory(params: {
  result: VideoAnalysisResult;
  productInfo?: string;
  additionalInstructions?: string;
  veoModelMode?: VeoModelMode;
  existingId?: string;
}): Promise<string> {
  const { result, productInfo, additionalInstructions, veoModelMode, existingId } = params;
  const id = existingId || `clone_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const firstScene = result.scenes?.[0];
  const firstImg = firstScene?.images?.find((im) => im.imageUrl)?.imageUrl || '';
  const promptText = result.scenes
    ?.map((s) => `Cena ${s.sceneNumber}: ${s.veoPrompt}`)
    .join('\n\n') || '';
  const record: ExtraModeHistoryRecord = {
    id,
    mode: 'clone',
    timestamp: Date.now(),
    productName: result.productType || 'Clonagem de Vídeo',
    thumbnailUrl: firstImg,
    subtitle: `${result.scenes?.length || 0} cena(s) • ${result.environmentDescription?.slice(0, 90) || 'Vídeo Clonado'}`,
    promptText,
    productInfo,
    additionalInstructions,
    veoModelMode,
    result,
  };
  await saveExtraModeRecord(record);
  return id;
}

export async function saveProdutoOldToHistory(
  form: ProdutoFormState,
  result: ProdutoResultState,
  existingId?: string
): Promise<string> {
  const id = existingId || `produto_old_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const firstScene = result.scenes?.[0];
  const firstImg = firstScene?.images?.find((im) => im.imageUrl && !im.hasError)?.imageUrl || '';
  const promptText =
    result.scenes?.map((s) => `Cena ${s.sceneNumber}: ${s.prompt}`).join('\n\n') || '';
  const record: ExtraModeHistoryRecord = {
    id,
    mode: 'produto',
    timestamp: Date.now(),
    productName: result.productName || form.productName || 'Produto OLD',
    thumbnailUrl: firstImg,
    subtitle: result.description || result.speech || 'Geração Produto OLD',
    promptText,
    form,
    result,
  };
  await saveExtraModeRecord(record);
  return id;
}

async function loadExtraModesHistory(): Promise<ExtraModeHistoryRecord[]> {
  try {
    const idbItems = await listIndexedDBItems<ExtraModeHistoryRecord>(
      EXTRA_DB_NAME,
      EXTRA_STORE_NAME,
      MAX_HISTORY_ITEMS
    );
    if (idbItems.length > 0) return idbItems;
  } catch {}
  return readExtraFallback();
}

export async function loadAllModesHistory(): Promise<UnifiedHistoryEntry[]> {
  const [anaList, calcList, prod2List, extraList] = await Promise.all([
    loadAnaMariaHistory().catch(() => [] as AnaMariaResultState[]),
    loadCalcadosHistory().catch(() => [] as CalcadosResultState[]),
    getCreativesHistory().catch(() => [] as HistoryCreativeItem[]),
    loadExtraModesHistory().catch(() => [] as ExtraModeHistoryRecord[]),
  ]);

  const entries: UnifiedHistoryEntry[] = [];

  for (const it of anaList) {
    const thumb = it.imageUrl || it.generatedImages?.[0]?.imageUrl || '';
    entries.push({
      uid: `anamaria:${it.id}`,
      id: it.id,
      mode: 'anamaria',
      timestamp: Number(it.timestamp) || 0,
      title: it.productName || 'Peça Ana Maria',
      subtitle: it.headline || it.hashtags || '',
      detailsLine: `${it.influencer || 'Mulher'} · ${it.bodyType === 'plus_size' ? 'Plus' : 'Normal'}${it.ageGroup === 'idoso' ? (it.influencer === 'Homem' ? ' · Idoso' : ' · Idosa') : ''}${it.skinTone === 'preto' ? ' · Preto' : ''}${it.thematicCategory ? ` · ${it.thematicCategory}` : ''}${it.shoeDescription ? ` · ${it.shoeDescription}` : ''}`,
      thumbnailUrl: thumb,
      copyPromptText: it.videoPrompt || '',
      rawPayload: it,
    });
  }

  for (const it of calcList) {
    const thumb = it.imageUrl || it.generatedImages?.[0]?.imageUrl || '';
    entries.push({
      uid: `calcados:${it.id}`,
      id: it.id,
      mode: 'calcados',
      timestamp: Number(it.timestamp) || 0,
      title: it.productName || 'Calçado',
      subtitle: it.headline || it.hashtags || '',
      detailsLine: `${it.influencer} · ${it.bodyType === 'plus_size' ? 'Plus' : 'Normal'}${it.materialType ? ` · ${it.materialType}` : ''}`,
      thumbnailUrl: thumb,
      copyPromptText: it.klingPrompt || it.videoPrompt || '',
      rawPayload: it,
    });
  }

  for (const it of prod2List) {
    entries.push({
      uid: `produtos2:${it.id}`,
      id: it.id,
      mode: 'produtos2',
      timestamp: Number(it.timestamp) || 0,
      title: it.productName || 'Produto 2.0',
      subtitle: it.finalCopy || it.description || '',
      detailsLine: `${it.niche || 'Geral'} · ${it.duration || 10}s`,
      thumbnailUrl: it.storyboardImageUrl || it.result?.storyboardImageUrl || '',
      copyPromptText: it.veoPrompt || '',
      rawPayload: it,
    });
  }

  for (const it of extraList) {
    const resAny = it.result as any;
    const thumb =
      it.thumbnailUrl ||
      resAny?.images?.find((im: any) => im?.imageUrl)?.imageUrl ||
      resAny?.scenes?.[0]?.images?.find((im: any) => im?.imageUrl)?.imageUrl ||
      '';
    entries.push({
      uid: `${it.mode}:${it.id}`,
      id: it.id,
      mode: it.mode,
      timestamp: Number(it.timestamp) || 0,
      title: it.productName || MODE_HISTORY_META[it.mode].label,
      subtitle: it.subtitle || '',
      detailsLine: MODE_HISTORY_META[it.mode].label,
      thumbnailUrl: thumb,
      copyPromptText: it.promptText || '',
      rawPayload: it,
    });
  }

  entries.sort((a, b) => b.timestamp - a.timestamp);
  return entries;
}

export async function deleteUnifiedHistoryEntry(entry: UnifiedHistoryEntry): Promise<void> {
  if (entry.mode === 'anamaria') {
    await deleteAnaMariaHistoryItem(entry.id);
    return;
  }
  if (entry.mode === 'calcados') {
    await deleteCalcadosHistoryItem(entry.id);
    return;
  }
  if (entry.mode === 'produtos2') {
    await deleteCreativeFromHistory(entry.id);
    return;
  }
  try {
    await deleteIndexedDBItem(EXTRA_DB_NAME, EXTRA_STORE_NAME, entry.id);
  } catch {}
  const remaining = readExtraFallback().filter((i) => i.id !== entry.id);
  writeExtraFallback(remaining);
}

export async function clearUnifiedHistory(modeFilter: UnifiedAppMode | 'all' = 'all'): Promise<void> {
  if (modeFilter === 'all' || modeFilter === 'anamaria') {
    await clearAnaMariaHistory();
  }
  if (modeFilter === 'all' || modeFilter === 'calcados') {
    await clearCalcadosHistory();
  }
  if (modeFilter === 'all' || modeFilter === 'produtos2') {
    await clearAllCreativesHistory();
  }
  if (modeFilter === 'all') {
    try {
      await clearIndexedDBStore(EXTRA_DB_NAME, EXTRA_STORE_NAME);
    } catch {}
    try {
      localStorage.removeItem(EXTRA_STORAGE_KEY);
    } catch {}
  } else if (modeFilter === 'ania' || modeFilter === 'clone' || modeFilter === 'produto') {
    const allExtra = await loadExtraModesHistory();
    const toDelete = allExtra.filter((item) => item.mode === modeFilter);
    for (const item of toDelete) {
      try {
        await deleteIndexedDBItem(EXTRA_DB_NAME, EXTRA_STORE_NAME, item.id);
      } catch {}
    }
    writeExtraFallback(allExtra.filter((item) => item.mode !== modeFilter));
  }
}
