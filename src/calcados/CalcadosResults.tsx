import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Download,
  Eye,
  Footprints,
  Hash,
  History,
  Mic,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Square,
  Video,
  Wand2,
} from 'lucide-react';
import {
  CalcadosAuditColorStatus,
  CalcadosGeneratedImageItem,
  CalcadosResultState,
} from './types';
import {
  downloadCalcadosSingleImage,
  exportCalcadosZip,
} from './calcadosZipExporter';
import {
  generateCalcadosNextColorVariation,
  regenerateCalcadosImage,
  regenerateCalcadosNewScenario,
  saveCalcadosResult,
} from './calcadosPipeline';
import {
  resolveCalcadosHeadlineAndHashtags,
  resolveCalcadosMultipleDistinctHeadlines,
} from './calcadosBank';
import { detectClothingCategory, resolveCalcadosKlingPrompt } from './calcadosPrompts';
import { CALCADOS_SCENARIO_GALLERY_ITEMS } from './calcadosScenarioData';
import { AIProfile } from '../config/aiProfiles';

interface CalcadosResultsProps {
  result: CalcadosResultState;
  onUpdateResult: (updated: CalcadosResultState) => void;
  onBackToForm: () => void;
  onCreateNew: () => void;
  onContinueProduct: () => void;
  onOpenHistory?: () => void;
  onOpenPreviewModal: (url: string, title: string) => void;
  aiProfile?: AIProfile;
}

const BUY_BUTTON_CTAS = [
  'COMPRE AQUI • AGORA',
  'COMPRA AQUI !!',
  '>>> COMPRE AQUI <<<',
  '>> COMPRE AQUI ',
  'COMPRE AQUI AGORA',
  'COMPRE AQUI',
];

function getStatusClasses(status: CalcadosAuditColorStatus) {
  switch (status) {
    case 'green':
      return {
        box: 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300',
        cell: 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300',
        dot: 'bg-emerald-400',
        text: 'text-emerald-300',
      };
    case 'yellow':
      return {
        box: 'bg-amber-500/10 border-amber-500/40 text-amber-200',
        cell: 'bg-amber-950/60 border-amber-500/50 text-amber-200',
        dot: 'bg-amber-400',
        text: 'text-amber-300',
      };
    default:
      return {
        box: 'bg-rose-500/15 border-rose-500/50 text-rose-200',
        cell: 'bg-rose-950/70 border-rose-500/60 text-rose-200',
        dot: 'bg-rose-400',
        text: 'text-rose-300',
      };
  }
}

export const CalcadosResults: React.FC<CalcadosResultsProps> = ({
  result,
  onUpdateResult,
  onBackToForm,
  onCreateNew,
  onContinueProduct,
  onOpenHistory,
  onOpenPreviewModal,
  aiProfile = 'openai',
}) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isActionLoading, setIsActionLoading] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [correctionNote, setCorrectionNote] = useState('');
  const [isRecordingCorrection, setIsRecordingCorrection] = useState(false);

  const [copiedHeadline, setCopiedHeadline] = useState(false);
  const [copiedHashtags, setCopiedHashtags] = useState(false);
  const [copiedCta, setCopiedCta] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedKling, setCopiedKling] = useState(false);
  const [ctaIndex, setCtaIndex] = useState(0);
  const [remixSeed, setRemixSeed] = useState(1);
  const [isExportingZip, setIsExportingZip] = useState(false);

  useEffect(() => {
    setSelectedIndex(0);
    setActionError(null);
  }, [result.id]);

  const imagesList: CalcadosGeneratedImageItem[] =
    result.generatedImages && result.generatedImages.length > 0
      ? result.generatedImages
      : [
          {
            id: result.id,
            imageUrl: result.imageUrl,
            imageModel: result.imageModel,
            colorGroupIndex: 0,
            colorName: 'Cor Principal',
            headline: result.headline,
            audit: result.audit,
            selectedScenarioId: result.selectedScenarioId,
            selectedScenarioNumber: result.selectedScenarioNumber,
            scenarioName: result.scenarioName,
            timestamp: result.timestamp,
          },
        ];

  const activeItem = imagesList[selectedIndex] || imagesList[0];
  const activeAudit = activeItem.audit || result.audit;
  const auditClasses = getStatusClasses(activeAudit.status);
  const clothingInfo = detectClothingCategory(
    result.selectedClothingOption,
    result.customClothingText
  );
  const klingText = result.klingPrompt || resolveCalcadosKlingPrompt({
    productName: result.productName,
    presentationMode: result.presentationMode,
  });

  const activeHeadline =
    activeItem.headline ||
    result.headlines?.[selectedIndex] ||
    result.headline;

  const commitUpdatedResult = async (nextResult: CalcadosResultState) => {
    onUpdateResult(nextResult);
    try {
      await saveCalcadosResult(nextResult);
    } catch {}
  };

  const replaceActiveItem = async (newItem: CalcadosGeneratedImageItem) => {
    const updatedList = imagesList.map((it, idx) => (idx === selectedIndex ? newItem : it));
    await commitUpdatedResult({
      ...result,
      imageUrl: selectedIndex === 0 ? newItem.imageUrl : result.imageUrl,
      imageModel: newItem.imageModel,
      audit: selectedIndex === 0 ? newItem.audit : result.audit,
      selectedScenarioId: newItem.selectedScenarioId,
      selectedScenarioNumber: newItem.selectedScenarioNumber,
      scenarioName: newItem.scenarioName,
      generatedImages: updatedList,
    });
  };

  const handleRegenerateSameScenario = async (forceModel?: 'openai' | 'seedream_5_0_pro', extraCorrection?: string) => {
    setIsActionLoading(forceModel ? `model_${forceModel}` : 'regen_same');
    setActionError(null);
    try {
      const res = await regenerateCalcadosImage({
        result,
        baseImageItem: activeItem,
        correctionNote: extraCorrection ?? correctionNote.trim(),
        forceImageModel: forceModel,
        aiProfile,
      });
      await replaceActiveItem(res.newImageItem);
      setCorrectionNote('');
    } catch (err: any) {
      setActionError(err?.message || 'Erro ao gerar novamente.');
    } finally {
      setIsActionLoading(null);
    }
  };

  const handleSwitchScenario = async (targetScenarioId?: string) => {
    setIsActionLoading('new_scenario');
    setActionError(null);
    try {
      const res = await regenerateCalcadosNewScenario({
        result,
        baseImageItem: activeItem,
        targetScenarioId,
        aiProfile,
      });
      await replaceActiveItem(res.newImageItem);
    } catch (err: any) {
      setActionError(err?.message || 'Erro ao trocar cenário.');
    } finally {
      setIsActionLoading(null);
    }
  };

  const handleGenerateNextColor = async (keepSameScenario: boolean) => {
    setIsActionLoading(keepSameScenario ? 'color_same_sc' : 'color_new_sc');
    setActionError(null);
    try {
      const res = await generateCalcadosNextColorVariation({
        result,
        baseImageItem: activeItem,
        keepSameScenario,
        aiProfile,
      });
      const updatedList = [...imagesList, res.newImageItem];
      await commitUpdatedResult({
        ...result,
        generatedImages: updatedList,
        activeColorGroupIndex: res.activeColorGroupIndex,
      });
      setSelectedIndex(updatedList.length - 1);
    } catch (err: any) {
      setActionError(err?.message || 'Erro ao gerar nova cor.');
    } finally {
      setIsActionLoading(null);
    }
  };

  const handleRemixHeadlinesAndHashtags = async () => {
    const nextSeed = remixSeed + 1;
    setRemixSeed(nextSeed);
    const nextHeadlines = resolveCalcadosMultipleDistinctHeadlines(
      result.productName,
      result.influencer,
      result.productInfo,
      imagesList.length + 2
    );
    const rotated = nextHeadlines.map((_, idx) => nextHeadlines[(idx + nextSeed) % nextHeadlines.length]);
    const refreshed = resolveCalcadosHeadlineAndHashtags(
      result.productName,
      result.influencer,
      result.productInfo,
      nextSeed
    );
    const updatedImages = imagesList.map((it, idx) => ({
      ...it,
      headline: rotated[idx % rotated.length],
    }));
    await commitUpdatedResult({
      ...result,
      headline: rotated[0] || refreshed.headline,
      headlines: rotated,
      hashtags: refreshed.hashtags,
      generatedImages: updatedImages,
    });
  };

  const toggleVoiceCorrection = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return alert('Microfone indisponível neste navegador.');
    const rec = new SR();
    rec.lang = 'pt-BR';
    rec.onresult = (e: any) => {
      const txt = e?.results?.[0]?.[0]?.transcript?.trim();
      if (txt) setCorrectionNote((prev) => [prev, txt].filter(Boolean).join(' '));
    };
    rec.onend = () => setIsRecordingCorrection(false);
    setIsRecordingCorrection(true);
    rec.start();
  };

  const hasMultipleColorsAvailable =
    (result.colorGroups?.length || 0) > 1 || (result.extraColorPhotos?.length || 0) > 0;

  return (
    <div className="space-y-5 rounded-3xl bg-gradient-to-b from-emerald-950/30 via-zinc-950/85 to-zinc-950 p-3 sm:p-5 border border-emerald-600/30 shadow-2xl shadow-emerald-950/40">
      {/* Barra Superior */}
      <div className="rounded-2xl bg-zinc-900/95 border border-emerald-700/50 p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onBackToForm}
            className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Editar Formulário</span>
          </button>
          <button
            type="button"
            onClick={onContinueProduct}
            className="px-3 py-2 rounded-xl bg-emerald-900/60 hover:bg-emerald-800/80 border border-emerald-500/40 text-emerald-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Outro Cenário / Variação</span>
          </button>
          <button
            type="button"
            onClick={onCreateNew}
            className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Novo Calçado</span>
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onOpenHistory && (
            <button
              type="button"
              onClick={onOpenHistory}
              className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-emerald-800/60 text-emerald-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <History className="w-3.5 h-3.5 text-emerald-400" />
              <span>Histórico</span>
            </button>
          )}
          <button
            type="button"
            disabled={isExportingZip}
            onClick={async () => {
              setIsExportingZip(true);
              try {
                await exportCalcadosZip(result, BUY_BUTTON_CTAS[ctaIndex]);
              } finally {
                setIsExportingZip(false);
              }
            }}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-400 hover:to-green-500 text-white text-xs font-black flex items-center gap-1.5 shadow cursor-pointer disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isExportingZip ? 'Gerando ZIP...' : 'Baixar Pacote (.ZIP)'}</span>
          </button>
        </div>
      </div>

      {/* Resumo Técnico do Calçado */}
      <div className="rounded-2xl bg-zinc-900/90 border border-emerald-900/50 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <Footprints className="w-4 h-4 text-emerald-400" />
            <h2 className="text-base font-black text-white">{result.productName}</h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-600/30 border border-emerald-400/40 text-emerald-200">
              {result.influencer} · {result.bodyType === 'plus_size' ? 'Plus Size' : 'Normal'}
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-800 border border-emerald-700/40 text-emerald-300">
              {activeItem.imageModel === 'seedream_5_0_pro' ? 'SeaDream 5.0 Pro' : 'OpenAI'}
            </span>
          </div>
          <p className="text-xs text-zinc-400">
            <strong className="text-emerald-300">Material:</strong> {result.materialType || 'Padrão'}{' '}
            · <strong className="text-emerald-300">Roupa combinando:</strong> {clothingInfo.labelPt}
            {activeItem.scenarioName ? ` · Cenário: ${activeItem.scenarioName}` : ''}
          </p>
        </div>

        {result.productCode && (
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(result.productCode || '');
              setCopiedCode(true);
              setTimeout(() => setCopiedCode(false), 1500);
            }}
            className="px-3 py-1.5 rounded-xl bg-emerald-950/80 border border-emerald-500/40 text-emerald-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>Código: {result.productCode}</span>
          </button>
        )}
      </div>

      {actionError && (
        <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/50 text-rose-200 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Grid Principal: Imagem Gerada + Auditoria/Textos/Prompts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Coluna Esquerda: Imagem(ns) Gerada(s) */}
        <div className="lg:col-span-5 space-y-3">
          {imagesList.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {imagesList.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setSelectedIndex(idx)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold shrink-0 cursor-pointer transition-all ${
                    idx === selectedIndex
                      ? 'bg-emerald-600 border-emerald-400 text-white'
                      : 'bg-zinc-900 border-emerald-900/50 text-zinc-400 hover:text-white'
                  }`}
                >
                  {img.colorName || `Cor ${idx + 1}`}
                </button>
              ))}
            </div>
          )}

          <div className="rounded-2xl bg-zinc-950 border-2 border-emerald-600/50 overflow-hidden shadow-2xl relative group">
            <img
              src={activeItem.imageUrl}
              alt={result.productName}
              className="w-full aspect-[9/16] object-cover cursor-pointer"
              onClick={() => onOpenPreviewModal(activeItem.imageUrl, result.productName)}
            />
            {isActionLoading && (
              <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex flex-col items-center justify-center gap-2">
                <RefreshCw className="w-7 h-7 text-emerald-400 animate-spin" />
                <span className="text-xs font-bold text-emerald-200">Gerando nova imagem...</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onOpenPreviewModal(activeItem.imageUrl, result.productName)}
              className="py-2.5 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-emerald-800/50 text-zinc-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-emerald-400" />
              <span>Ampliar</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadCalcadosSingleImage(
                  activeItem.imageUrl,
                  result.productName,
                  activeItem.timestamp || result.timestamp,
                  activeItem.imageModel
                )
              }
              className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Baixar Imagem</span>
            </button>
            <button
              type="button"
              disabled={Boolean(isActionLoading)}
              onClick={() => handleRegenerateSameScenario()}
              className="py-2.5 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-emerald-700/60 text-emerald-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Regerar Cena</span>
            </button>
            <button
              type="button"
              disabled={Boolean(isActionLoading)}
              onClick={() => handleSwitchScenario()}
              className="py-2.5 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-emerald-700/60 text-emerald-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Trocar Cenário</span>
            </button>
          </div>

          {/* Botões de Seleção Direta do Cenário (1 a 5) */}
          <div className="p-3 rounded-xl bg-zinc-900/90 border border-emerald-900/50 space-y-2">
            <div className="text-[11px] font-extrabold text-emerald-300 uppercase">
              Trocar direto para Cenário específico:
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {CALCADOS_SCENARIO_GALLERY_ITEMS.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  disabled={Boolean(isActionLoading)}
                  onClick={() => handleSwitchScenario(sc.id)}
                  className={`py-1.5 rounded-lg border text-[11px] font-extrabold cursor-pointer transition-all ${
                    activeItem.selectedScenarioId === sc.id
                      ? 'bg-emerald-600 border-emerald-400 text-white'
                      : 'bg-zinc-950 border-emerald-900/50 text-zinc-300 hover:border-emerald-500'
                  }`}
                  title={sc.name}
                >
                  #{sc.number}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={Boolean(isActionLoading)}
            onClick={() =>
              handleRegenerateSameScenario(
                activeItem.imageModel === 'seedream_5_0_pro' ? 'openai' : 'seedream_5_0_pro'
              )
            }
            className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-900/80 to-green-900/80 hover:from-emerald-700 hover:to-green-700 border border-emerald-500/50 text-emerald-100 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>
              {activeItem.imageModel === 'seedream_5_0_pro'
                ? 'REFAZER COM OPENAI'
                : 'REFAZER COM SEEDREAM 5.0 PRO'}
            </span>
          </button>

          {hasMultipleColorsAvailable && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={Boolean(isActionLoading)}
                onClick={() => handleGenerateNextColor(false)}
                className="py-2.5 px-3 rounded-xl bg-emerald-950/70 hover:bg-emerald-900/80 border border-emerald-500/50 text-emerald-200 text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Palette className="w-3.5 h-3.5" />
                <span>Nova Cor + Novo Cenário</span>
              </button>
              <button
                type="button"
                disabled={Boolean(isActionLoading)}
                onClick={() => handleGenerateNextColor(true)}
                className="py-2.5 px-3 rounded-xl bg-emerald-950/70 hover:bg-emerald-900/80 border border-emerald-500/50 text-emerald-200 text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Palette className="w-3.5 h-3.5" />
                <span>Igual em Nova Cor</span>
              </button>
            </div>
          )}

          {/* Campo de Correção Manual */}
          <div className="p-3 rounded-xl bg-zinc-900/90 border border-emerald-900/50 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-zinc-300">
                Ajuste fino opcional para regerar esta foto:
              </span>
              <button
                type="button"
                onClick={toggleVoiceCorrection}
                className={`p-1.5 rounded-lg border cursor-pointer ${
                  isRecordingCorrection
                    ? 'bg-rose-600 border-rose-400 text-white animate-pulse'
                    : 'bg-zinc-950 border-emerald-800/60 text-emerald-300'
                }`}
              >
                {isRecordingCorrection ? <Square className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={correctionNote}
                onChange={(e) => setCorrectionNote(e.target.value)}
                placeholder="Ex: deixar o solado um pouco mais alto, trocar a cor do cadarço..."
                className="flex-1 px-2.5 py-2 rounded-lg bg-zinc-950 border border-emerald-800/60 text-xs text-white outline-none"
              />
              <button
                type="button"
                disabled={!correctionNote.trim() || Boolean(isActionLoading)}
                onClick={() => handleRegenerateSameScenario(undefined, correctionNote.trim())}
                className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                Aplicar
              </button>
            </div>
          </div>
        </div>

        {/* Coluna Direita: Auditoria, Headlines, Hashtags, CTA & Prompt Kling */}
        <div className="lg:col-span-7 space-y-4">
          {/* Painel Fiscal de Fidelidade */}
          <div className={`rounded-2xl border p-4 space-y-3 ${auditClasses.box}`}>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5" />
                <div>
                  <h3 className="text-xs sm:text-sm font-black uppercase">
                    Fiscal de Fidelidade do Calçado
                  </h3>
                  <p className="text-[11px] opacity-90">{activeAudit.label}</p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full bg-black/40 border border-current text-xs font-black">
                {activeAudit.score}%
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {activeAudit.criteria.map((c, idx) => {
                const cClasses = getStatusClasses(c.status);
                return (
                  <div key={idx} className={`p-2 rounded-xl border ${cClasses.cell}`}>
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="truncate">{c.name}</span>
                      <span>{c.score}%</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {activeAudit.issues && activeAudit.issues.length > 0 && (
              <div className="text-[11px] space-y-1 pt-1">
                {activeAudit.issues.map((iss, idx) => (
                  <div key={idx} className="flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{iss}</span>
                  </div>
                ))}
              </div>
            )}

            {activeAudit.correctionPrompt && activeAudit.score < 90 && (
              <button
                type="button"
                onClick={() => handleRegenerateSameScenario(undefined, activeAudit.correctionPrompt)}
                className="px-3 py-1.5 rounded-lg bg-amber-500 text-zinc-950 text-xs font-black cursor-pointer"
              >
                Corrigir Divergência Automaticamente
              </button>
            )}
          </div>

          {/* Headlines & Hashtags TikTok */}
          <div className="rounded-2xl bg-zinc-900/90 border border-emerald-800/60 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-xs font-black text-emerald-300 uppercase flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" />
                Headline & Hashtags Virais (TikTok Shop)
              </h3>
              <button
                type="button"
                onClick={handleRemixHeadlinesAndHashtags}
                className="px-2.5 py-1 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/40 text-emerald-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Refazer Headlines e Hashtags</span>
              </button>
            </div>

            <div className="p-3 rounded-xl bg-zinc-950/90 border border-emerald-900/50 flex items-center justify-between gap-2">
              <p className="text-xs sm:text-sm font-black text-white">{activeHeadline}</p>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(activeHeadline);
                  setCopiedHeadline(true);
                  setTimeout(() => setCopiedHeadline(false), 1500);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold shrink-0 flex items-center gap-1 cursor-pointer"
              >
                {copiedHeadline ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedHeadline ? 'Copiado' : 'Copiar'}</span>
              </button>
            </div>

            <div className="p-3 rounded-xl bg-zinc-950/90 border border-emerald-900/50 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Hash className="w-4 h-4 text-emerald-400 shrink-0" />
                <p className="text-xs font-bold text-emerald-200 truncate">{result.hashtags}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(result.hashtags);
                  setCopiedHashtags(true);
                  setTimeout(() => setCopiedHashtags(false), 1500);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-emerald-700 text-zinc-200 hover:text-white text-[11px] font-bold shrink-0 flex items-center gap-1 cursor-pointer"
              >
                {copiedHashtags ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedHashtags ? 'Copiado' : 'Copiar'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-bold text-zinc-400">CTA Compra:</span>
                {BUY_BUTTON_CTAS.map((cta, idx) => (
                  <button
                    key={cta}
                    type="button"
                    onClick={() => setCtaIndex(idx)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                      ctaIndex === idx
                        ? 'bg-emerald-600 border-emerald-400 text-white'
                        : 'bg-zinc-950 border-emerald-900/50 text-zinc-400'
                    }`}
                  >
                    {cta}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(BUY_BUTTON_CTAS[ctaIndex]);
                  setCopiedCta(true);
                  setTimeout(() => setCopiedCta(false), 1500);
                }}
                className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-emerald-700 text-zinc-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                {copiedCta ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>Copiar CTA</span>
              </button>
            </div>
          </div>

          {/* Prompt Kling 2.5 Turbo */}
          <div className="rounded-2xl bg-gradient-to-br from-emerald-950/90 via-zinc-900/95 to-zinc-950 border-2 border-emerald-500/60 p-4 space-y-3 shadow-xl">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Video className="w-4 h-4 text-emerald-400" />
                <div>
                  <h3 className="text-xs sm:text-sm font-black text-white uppercase">
                    Prompt de Vídeo POV — Kling 2.5 Turbo
                  </h3>
                  <p className="text-[10px] text-emerald-300/80">
                    PROMPT 11.94K • Preservação total de ângulo frontal/superior sem girar o calçado
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(klingText);
                  setCopiedKling(true);
                  setTimeout(() => setCopiedKling(false), 1800);
                }}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5 shadow cursor-pointer"
              >
                {copiedKling ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedKling ? 'Prompt Kling Copiado!' : 'Copiar prompt Kling'}</span>
              </button>
            </div>

            <pre className="p-3.5 rounded-xl bg-zinc-950/95 border border-emerald-900/60 text-xs text-zinc-200 whitespace-pre-wrap font-sans leading-relaxed max-h-96 overflow-y-auto">
              {klingText}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
