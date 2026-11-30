import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Cpu,
  FileText,
  Footprints,
  Hand,
  History,
  Image as ImageIcon,
  Layers,
  Link2,
  Mic,
  Palette,
  Play,
  RefreshCw,
  Shirt,
  Smile,
  Smartphone,
  Sparkles,
  Square,
  Upload,
  UserCheck,
  Video,
  Wand2,
  X,
} from 'lucide-react';
import {
  CalcadosFormState,
  CalcadosPresentationMode,
} from './types';
import {
  CALCADOS_CLOTHING_OPTIONS,
  resolveAutoClothingOptionByShoeName,
} from './calcadosPrompts';
import {
  analyzeCalcadosProductInfo,
  extractGenderFromShoeInfo,
  extractMaterialFieldSuggestion,
  extractShoeNameFromProductInfo,
  extractTikTokProductCode,
  normalizeIdentifiedShoeName,
} from './calcadosProductInfo';
import {
  CALCADOS_SCENARIO_GALLERY_ITEMS,
  CalcadosScenarioItem,
} from './calcadosScenarioData';
import {
  CALCADOS_MASTER_PROMPTS_GALLERY,
  getCalcadosMasterPromptById,
} from './calcadosMasterPromptsData';
import {
  MAX_EXTRA_COLOR_PHOTOS,
  MAX_SAME_COLOR_PHOTOS,
  prewarmCalcadosScenarios,
} from './calcadosPipeline';
import { compressAndResizeImage } from '../ania/aniaLibrary';
import { ProgressBar } from '../components/ProgressBar';

interface CalcadosFormProps {
  form: CalcadosFormState;
  onChange: React.Dispatch<React.SetStateAction<CalcadosFormState>>;
  onSubmit: () => void;
  isProcessing: boolean;
  progressPercent: number;
  statusMessage: string;
  hasExistingResult?: boolean;
  onGoToResults?: () => void;
  onOpenHistory?: () => void;
}

const COMMON_MATERIAL_CHIPS = [
  'Couro Legítimo',
  'Couro Ecológico / Sintético',
  'Camurça / Suede',
  'Couro Nobuck',
  'Napa',
  'Lona / Canvas',
  'Mesh Respirável / Tela',
  'Nylon / Cordura / Ripstop Tático',
  'EVA / Borracha Injetada',
];

export const CalcadosForm: React.FC<CalcadosFormProps> = ({
  form,
  onChange,
  onSubmit,
  isProcessing,
  progressPercent,
  statusMessage,
  hasExistingResult = false,
  onGoToResults,
  onOpenHistory,
}) => {
  const [isDraggingSame, setIsDraggingSame] = useState(false);
  const [isDraggingMulti, setIsDraggingMulti] = useState(false);
  const [isDetectingInfo, setIsDetectingInfo] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedMasterPreview, setCopiedMasterPreview] = useState(false);
  const [showMasterPromptText, setShowMasterPromptText] = useState(false);
  const [showScenarioModal, setShowScenarioModal] = useState<CalcadosScenarioItem | null>(null);
  const [showMastersSection, setShowMastersSection] = useState(true);

  const [activeMicField, setActiveMicField] = useState<'info' | 'clothing' | 'instructions' | null>(null);
  const recognitionRef = useRef<any>(null);

  const photosSectionRef = useRef<HTMLDivElement>(null);
  const linkSectionRef = useRef<HTMLDivElement>(null);
  const infoSectionRef = useRef<HTMLDivElement>(null);
  const nameSectionRef = useRef<HTMLDivElement>(null);
  const materialSectionRef = useRef<HTMLDivElement>(null);
  const clothingSectionRef = useRef<HTMLDivElement>(null);
  const influencerSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    prewarmCalcadosScenarios();
  }, []);

  // Cores exatas de Produtos 2.0 -> Calçados Masculinos (Emerald / Green Dark)
  const containerClass =
    'space-y-5 rounded-3xl bg-gradient-to-b from-emerald-950/30 via-zinc-950/80 to-zinc-950 p-3 sm:p-5 border border-emerald-600/30 shadow-2xl shadow-emerald-950/40';
  const normalCardClass =
    'rounded-2xl bg-zinc-900/90 border border-emerald-900/50 shadow-xl p-4 sm:p-5 transition-all';
  const pendingYellowClass =
    'rounded-2xl bg-amber-950/35 border-2 border-amber-400/90 shadow-lg shadow-amber-950/40 p-4 sm:p-5 transition-all';
  const approvedEmeraldClass =
    'rounded-2xl bg-gradient-to-br from-emerald-950/90 via-emerald-900/70 to-zinc-950/95 border-2 border-emerald-500 shadow-xl shadow-emerald-950/60 ring-2 ring-emerald-500/35 p-4 sm:p-5 transition-all';
  const activeBtnClass =
    'bg-emerald-600 border-emerald-400 text-white font-bold shadow shadow-emerald-950/60';
  const inactiveBtnClass =
    'bg-zinc-950/80 border-emerald-900/50 text-zinc-400 hover:text-white hover:border-emerald-500/50';

  const productInfoAnalysis = analyzeCalcadosProductInfo(
    form.productInfo,
    form.materialType,
    form.productName
  );

  const runSmartDetection = async (nextPhoto?: string, nextInfo?: string) => {
    const photo = nextPhoto ?? form.referencePhotos[0] ?? form.extraColorPhotos[0];
    const info = nextInfo ?? form.productInfo ?? '';
    if (!photo && !info.trim()) return;

    setIsDetectingInfo(true);
    let detectedName = extractShoeNameFromProductInfo(info);
    let detectedGender = extractGenderFromShoeInfo(info);
    const detectedMaterial = extractMaterialFieldSuggestion(info);

    if (photo) {
      try {
        const res = await fetch('/api/detect-dominant-color', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'identify_footwear',
            photoBase64: photo,
            productInfo: info,
          }),
        });
        const data = await res.json().catch(() => null);
        if (data?.success && data.garmentName) {
          detectedName = normalizeIdentifiedShoeName(data.garmentName) || detectedName;
        }
        if (data?.detectedGender === 'Homem' || data?.detectedGender === 'Mulher') {
          if (!detectedGender) detectedGender = data.detectedGender;
        }
      } catch {}
    }

    onChange((prev) => {
      const resolvedName = prev.isProductNameApproved
        ? prev.productName
        : detectedName || prev.productName;
      const resolvedGender = prev.isInfluencerApproved
        ? prev.influencer
        : detectedGender || prev.influencer;
      const resolvedMaterial = prev.isMaterialTypeApproved
        ? prev.materialType
        : detectedMaterial || prev.materialType;
      const resolvedClothing = prev.isClothingTypeApproved
        ? prev.selectedClothingOption
        : resolveAutoClothingOptionByShoeName(resolvedName, info, resolvedGender);

      return {
        ...prev,
        productName: resolvedName || '',
        influencer: resolvedGender || 'Homem',
        materialType: resolvedMaterial || '',
        selectedClothingOption: resolvedClothing,
      };
    });
    setIsDetectingInfo(false);
  };

  const handleUploadPhotos = async (
    files: FileList | null,
    target: 'same' | 'multi'
  ) => {
    if (!files || files.length === 0) return;
    const limit = target === 'same' ? MAX_SAME_COLOR_PHOTOS : MAX_EXTRA_COLOR_PHOTOS;
    const current = target === 'same' ? form.referencePhotos : form.extraColorPhotos;
    const remaining = Math.max(0, limit - current.length);
    const selected = Array.from(files).slice(0, remaining);

    const processed: string[] = [];
    for (const file of selected) {
      try {
        const dataUrl = await compressAndResizeImage(file, 1024, 0.9);
        if (dataUrl) processed.push(dataUrl);
      } catch {}
    }
    if (processed.length === 0) return;

    onChange((prev) => ({
      ...prev,
      referencePhotos:
        target === 'same' ? [...prev.referencePhotos, ...processed].slice(0, limit) : prev.referencePhotos,
      extraColorPhotos:
        target === 'multi' ? [...prev.extraColorPhotos, ...processed].slice(0, limit) : prev.extraColorPhotos,
    }));

    if (form.referencePhotos.length === 0 && form.extraColorPhotos.length === 0) {
      runSmartDetection(processed[0], form.productInfo);
    }
  };

  const handleProductLinkChange = (rawLink: string) => {
    const code = extractTikTokProductCode(rawLink);
    onChange((prev) => ({
      ...prev,
      productLink: rawLink,
      productCode: code || prev.productCode || '',
    }));
  };

  const handleProductInfoChange = (rawInfo: string) => {
    onChange((prev) => {
      const nextShoe = extractShoeNameFromProductInfo(rawInfo);
      const nextMat = extractMaterialFieldSuggestion(rawInfo);
      const nextGender = extractGenderFromShoeInfo(rawInfo);
      const nextClothing = resolveAutoClothingOptionByShoeName(
        nextShoe || prev.productName,
        rawInfo,
        nextGender || prev.influencer
      );
      return {
        ...prev,
        productInfo: rawInfo,
        productName: prev.isProductNameApproved ? prev.productName : nextShoe || prev.productName,
        materialType: prev.isMaterialTypeApproved ? prev.materialType : nextMat || prev.materialType,
        influencer: prev.isInfluencerApproved ? prev.influencer : nextGender || prev.influencer,
        selectedClothingOption: prev.isClothingTypeApproved
          ? prev.selectedClothingOption
          : nextClothing,
      };
    });
  };

  const toggleVoiceInput = (field: 'info' | 'clothing' | 'instructions') => {
    if (activeMicField === field) {
      try {
        recognitionRef.current?.stop();
      } catch {}
      setActiveMicField(null);
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Reconhecimento de voz não disponível neste navegador.');
      return;
    }

    try {
      recognitionRef.current?.stop();
    } catch {}

    const recognition = new SpeechRecognition();
    recognition.lang = 'pt-BR';
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event: any) => {
      const transcript = event?.results?.[0]?.[0]?.transcript?.trim();
      if (!transcript) return;
      onChange((prev) => {
        if (field === 'info') {
          const next = [prev.productInfo, transcript].filter(Boolean).join('\n');
          return { ...prev, productInfo: next };
        }
        if (field === 'clothing') {
          return {
            ...prev,
            selectedClothingOption: 'outro',
            customClothingText: [prev.customClothingText, transcript].filter(Boolean).join(' '),
          };
        }
        return {
          ...prev,
          additionalInstructions: [prev.additionalInstructions, transcript].filter(Boolean).join(' '),
        };
      });
    };
    recognition.onerror = () => setActiveMicField(null);
    recognition.onend = () => setActiveMicField(null);
    recognitionRef.current = recognition;
    setActiveMicField(field);
    recognition.start();
  };

  const hasPhotos = form.referencePhotos.length > 0 || form.extraColorPhotos.length > 0;
  const resolvedProductCode =
    (form.productCode || '').trim() || extractTikTokProductCode(form.productLink);
  const hasProductLinkOrCode = Boolean((form.productLink || '').trim() || resolvedProductCode);
  const hasProductInfo = Boolean((form.productInfo || '').trim().length >= 5);
  const isNameApproved = Boolean(form.isProductNameApproved && (form.productName || '').trim());
  const isMaterialApproved = Boolean(form.isMaterialTypeApproved && (form.materialType || '').trim());
  const hasValidClothing = Boolean(
    form.selectedClothingOption &&
      (form.selectedClothingOption !== 'outro' || (form.customClothingText || '').trim().length > 0)
  );
  const isClothingApproved = Boolean(form.isClothingTypeApproved && hasValidClothing);
  const isInfluencerApproved = Boolean(form.isInfluencerApproved && form.influencer);

  const pendingItems: Array<{ label: string; ref: React.RefObject<HTMLDivElement | null> }> = [];
  if (!hasPhotos) pendingItems.push({ label: 'Fotos do calçado', ref: photosSectionRef });
  if (!hasProductLinkOrCode) pendingItems.push({ label: 'Link ou Código do Produto', ref: linkSectionRef });
  if (!hasProductInfo) pendingItems.push({ label: 'Informações do Produto', ref: infoSectionRef });
  if (!isInfluencerApproved) pendingItems.push({ label: 'Aprovar Influenciador', ref: influencerSectionRef });
  if (!isNameApproved) pendingItems.push({ label: 'Aprovar Nome da Peça', ref: nameSectionRef });
  if (!isMaterialApproved) pendingItems.push({ label: 'Aprovar Tipo de Material', ref: materialSectionRef });
  if (!isClothingApproved) pendingItems.push({ label: 'Aprovar Tipo de Roupa', ref: clothingSectionRef });

  const canGenerate = pendingItems.length === 0 && !isProcessing;

  const handlePrimaryAction = () => {
    if (isProcessing) return;
    if (pendingItems.length > 0) {
      pendingItems[0].ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    onSubmit();
  };

  const activeMaster = getCalcadosMasterPromptById(form.selectedMasterId);

  return (
    <div className={containerClass}>
      {/* Cabeçalho Modo Calçados */}
      <div className="rounded-2xl bg-gradient-to-r from-emerald-950/90 via-emerald-900/60 to-zinc-900/95 border border-emerald-500/40 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-600/25 border border-emerald-400/50 flex items-center justify-center shadow-inner">
            <Footprints className="w-5 h-5 text-emerald-300" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base sm:text-lg font-black text-white tracking-tight">
                Modo Calçados
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 uppercase">
                POV + Troca 1:1
              </span>
            </div>
            <p className="text-xs text-emerald-200/80">
              Substitui o calçado na mão, caixa/balcão e pés do modelo mantendo o ambiente intacto.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {hasExistingResult && onGoToResults && (
            <button
              type="button"
              onClick={onGoToResults}
              className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5 shadow cursor-pointer"
            >
              <span>Ver Último Resultado</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          {onOpenHistory && (
            <button
              type="button"
              onClick={onOpenHistory}
              className="px-3 py-2 rounded-xl bg-zinc-900/90 hover:bg-zinc-800 border border-emerald-700/50 text-emerald-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <History className="w-3.5 h-3.5 text-emerald-400" />
              <span>Histórico</span>
            </button>
          )}
        </div>
      </div>

      {/* 1A & 1B: FOTOS DO CALÇADO */}
      <div
        ref={photosSectionRef}
        className={!hasPhotos ? pendingYellowClass : approvedEmeraldClass}
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-extrabold text-white uppercase tracking-wide">
              1. Fotos de Referência do Calçado
            </h2>
          </div>
          {isDetectingInfo && (
            <span className="text-[11px] font-bold text-emerald-300 flex items-center gap-1 animate-pulse">
              <RefreshCw className="w-3 h-3 animate-spin" />
              Identificando calçado...
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* 1A: Mesma Cor */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingSame(true);
            }}
            onDragLeave={() => setIsDraggingSame(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingSame(false);
              handleUploadPhotos(e.dataTransfer.files, 'same');
            }}
            className={`rounded-xl border-2 border-dashed p-4 transition-all ${
              isDraggingSame
                ? 'border-emerald-400 bg-emerald-950/50'
                : 'border-emerald-800/60 bg-zinc-950/60 hover:border-emerald-500/60'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-extrabold text-emerald-300">
                1A. Mesma Cor ({form.referencePhotos.length}/{MAX_SAME_COLOR_PHOTOS})
              </span>
              <label className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold cursor-pointer flex items-center gap-1">
                <Upload className="w-3 h-3" />
                <span>Adicionar</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => handleUploadPhotos(e.target.files, 'same')}
                />
              </label>
            </div>
            <p className="text-[11px] text-zinc-400 mb-3">
              Adicione fotos da frente, lateral e detalhes da mesma cor.
            </p>
            {form.referencePhotos.length > 0 && (
              <div className="grid grid-cols-4 gap-2">
                {form.referencePhotos.map((p, idx) => (
                  <div
                    key={idx}
                    className="relative aspect-[3/4] rounded-lg overflow-hidden border border-emerald-700/60 group"
                  >
                    <img src={p} alt={`Ref ${idx + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          referencePhotos: prev.referencePhotos.filter((_, i) => i !== idx),
                        }))
                      }
                      className="absolute top-1 right-1 p-1 rounded-md bg-black/75 text-rose-300 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 1B: Várias Cores */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingMulti(true);
            }}
            onDragLeave={() => setIsDraggingMulti(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingMulti(false);
              handleUploadPhotos(e.dataTransfer.files, 'multi');
            }}
            className={`rounded-xl border-2 border-dashed p-4 transition-all ${
              isDraggingMulti
                ? 'border-emerald-400 bg-emerald-950/50'
                : 'border-emerald-800/50 bg-zinc-950/60 hover:border-emerald-500/60'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-extrabold text-zinc-200 flex items-center gap-1">
                <Palette className="w-3.5 h-3.5 text-emerald-400" />
                1B. Várias Cores ({form.extraColorPhotos.length}/{MAX_EXTRA_COLOR_PHOTOS})
              </span>
              <label className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-emerald-700 text-zinc-200 hover:text-white text-[11px] font-bold cursor-pointer flex items-center gap-1">
                <Upload className="w-3 h-3" />
                <span>Cores</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => handleUploadPhotos(e.target.files, 'multi')}
                />
              </label>
            </div>
            <p className="text-[11px] text-zinc-400 mb-3">
              Cada foto adicionada aqui gera automaticamente uma nova variação de cor.
            </p>
            {form.extraColorPhotos.length > 0 && (
              <div className="grid grid-cols-4 gap-2 mb-3">
                {form.extraColorPhotos.map((p, idx) => (
                  <div
                    key={idx}
                    className="relative aspect-[3/4] rounded-lg overflow-hidden border border-emerald-700/60 group"
                  >
                    <img src={p} alt={`Cor ${idx + 2}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          extraColorPhotos: prev.extraColorPhotos.filter((_, i) => i !== idx),
                        }))
                      }
                      className="absolute top-1 right-1 p-1 rounded-md bg-black/75 text-rose-300 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {form.extraColorPhotos.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-emerald-900/50 text-[11px] text-zinc-300">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form.sameScenarioForAllColors)}
                    onChange={(e) =>
                      onChange((prev) => ({ ...prev, sameScenarioForAllColors: e.target.checked }))
                    }
                    className="accent-emerald-500"
                  />
                  <span>Manter MESMO cenário em todas as cores</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form.generateOneColorAtATime)}
                    onChange={(e) =>
                      onChange((prev) => ({ ...prev, generateOneColorAtATime: e.target.checked }))
                    }
                    className="accent-emerald-500"
                  />
                  <span>Gerar uma cor de cada vez</span>
                </label>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 1C: LINK DO PRODUTO & LINK DO VÍDEO */}
      <div
        ref={linkSectionRef}
        className={!hasProductLinkOrCode ? pendingYellowClass : approvedEmeraldClass}
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Link2 className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-extrabold text-white uppercase tracking-wide">
              1C. Link do Produto (TikTok Shop)
            </h2>
          </div>
          {resolvedProductCode && (
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(resolvedProductCode);
                setCopiedCode(true);
                setTimeout(() => setCopiedCode(false), 1500);
              }}
              className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              {copiedCode ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              <span>Código: {resolvedProductCode}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-zinc-300 mb-1">
              Link ou Código do Produto *
            </label>
            <input
              type="text"
              value={form.productLink || ''}
              onChange={(e) => handleProductLinkChange(e.target.value)}
              placeholder="Cole o link do TikTok Shop ou o código numérico..."
              className="w-full px-3 py-2.5 rounded-xl bg-zinc-950/90 border border-emerald-800/60 focus:border-emerald-400 text-xs text-white placeholder-zinc-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-zinc-300 mb-1">
              Link do Vídeo de Referência (Opcional)
            </label>
            <input
              type="text"
              value={form.productVideoUrl || ''}
              onChange={(e) => onChange((prev) => ({ ...prev, productVideoUrl: e.target.value }))}
              placeholder="Link opcional do vídeo original para consulta no ZIP"
              className="w-full px-3 py-2.5 rounded-xl bg-zinc-950/90 border border-emerald-800/50 focus:border-emerald-400 text-xs text-white placeholder-zinc-500 outline-none"
            />
          </div>
        </div>
      </div>

      {/* 1D: INFORMAÇÕES DO PRODUTO */}
      <div
        ref={infoSectionRef}
        className={!hasProductInfo ? pendingYellowClass : approvedEmeraldClass}
      >
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-extrabold text-white uppercase tracking-wide">
              1D. Informações do Produto *
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => runSmartDetection(undefined, form.productInfo)}
              disabled={isDetectingInfo || (!hasPhotos && !hasProductInfo)}
              className="px-2.5 py-1 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/40 text-emerald-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-40"
            >
              <Sparkles className="w-3 h-3" />
              <span>Reanalisar</span>
            </button>
            <button
              type="button"
              onClick={() => toggleVoiceInput('info')}
              className={`p-2 rounded-lg border text-xs cursor-pointer ${
                activeMicField === 'info'
                  ? 'bg-rose-600 border-rose-400 text-white animate-pulse'
                  : 'bg-zinc-950 border-emerald-800/60 text-emerald-300 hover:border-emerald-400'
              }`}
              title="Ditar informações do produto"
            >
              {activeMicField === 'info' ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
        <textarea
          rows={4}
          value={form.productInfo || ''}
          onChange={(e) => handleProductInfoChange(e.target.value)}
          placeholder="Cole aqui o título e as especificações do calçado (material, tipo de bota/tênis, solado, masculino/feminino...). O app identifica nome, material, gênero e roupa ideal automaticamente."
          className="w-full px-3 py-2.5 rounded-xl bg-zinc-950/90 border border-emerald-800/60 focus:border-emerald-400 text-xs text-white placeholder-zinc-500 outline-none resize-y"
        />
      </div>

      {/* GRID: 2. NOME DA PEÇA | 2B. TIPO DE MATERIAL | 3. INFLUENCIADOR | 4. CORPO */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 2. Nome do Calçado */}
        <div
          ref={nameSectionRef}
          className={!isNameApproved ? pendingYellowClass : approvedEmeraldClass}
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <Footprints className="w-4 h-4 text-emerald-400" />
              <h3 className="text-xs font-extrabold text-white uppercase">2. Nome da Peça (Calçado)</h3>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!(form.productName || '').trim()) return;
                onChange((prev) => ({
                  ...prev,
                  isProductNameApproved: true,
                  selectedClothingOption: prev.isClothingTypeApproved
                    ? prev.selectedClothingOption
                    : resolveAutoClothingOptionByShoeName(prev.productName, prev.productInfo, prev.influencer),
                }));
              }}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold border flex items-center gap-1 cursor-pointer transition-all ${
                isNameApproved
                  ? 'bg-emerald-600 border-emerald-400 text-white'
                  : 'bg-amber-500 hover:bg-amber-400 border-amber-300 text-zinc-950 animate-pulse'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{isNameApproved ? 'APROVADO ✓' : 'APROVAR'}</span>
            </button>
          </div>
          <input
            type="text"
            value={form.productName || ''}
            onChange={(e) => {
              const val = e.target.value;
              onChange((prev) => ({
                ...prev,
                productName: val,
                isProductNameApproved: false,
                selectedClothingOption: prev.isClothingTypeApproved
                  ? prev.selectedClothingOption
                  : resolveAutoClothingOptionByShoeName(val, prev.productInfo, prev.influencer),
              }));
            }}
            placeholder="Ex: Coturno Tático, Bota Country, Tênis Casual..."
            className="w-full px-3 py-2.5 rounded-xl bg-zinc-950/90 border border-emerald-800/60 focus:border-emerald-400 text-sm font-bold text-white outline-none"
          />
        </div>

        {/* 2B. Tipo de Material */}
        <div
          ref={materialSectionRef}
          className={!isMaterialApproved ? pendingYellowClass : approvedEmeraldClass}
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-400" />
              <h3 className="text-xs font-extrabold text-white uppercase">2B. Tipo de Material</h3>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!(form.materialType || '').trim()) return;
                onChange((prev) => ({ ...prev, isMaterialTypeApproved: true }));
              }}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold border flex items-center gap-1 cursor-pointer transition-all ${
                isMaterialApproved
                  ? 'bg-emerald-600 border-emerald-400 text-white'
                  : 'bg-amber-500 hover:bg-amber-400 border-amber-300 text-zinc-950 animate-pulse'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{isMaterialApproved ? 'APROVADO ✓' : 'APROVAR'}</span>
            </button>
          </div>
          <input
            type="text"
            value={form.materialType || ''}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                materialType: e.target.value,
                isMaterialTypeApproved: false,
              }))
            }
            placeholder="Ex: Couro Legítimo, Camurça, Mesh Respirável..."
            className="w-full px-3 py-2 rounded-xl bg-zinc-950/90 border border-emerald-800/60 focus:border-emerald-400 text-xs font-bold text-white outline-none mb-2"
          />
          <div className="flex flex-wrap gap-1.5">
            {COMMON_MATERIAL_CHIPS.map((mat) => (
              <button
                key={mat}
                type="button"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    materialType: mat,
                    isMaterialTypeApproved: true,
                  }))
                }
                className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                  form.materialType === mat ? activeBtnClass : inactiveBtnClass
                }`}
              >
                {mat}
              </button>
            ))}
          </div>
          {productInfoAnalysis.detectedMaterials.length > 0 && (
            <p className="mt-1.5 text-[10px] text-emerald-300/80">
              Detectado nas informações: {productInfoAnalysis.materialSummaryLabel}
            </p>
          )}
        </div>

        {/* 3. Influenciador / Modelo */}
        <div
          ref={influencerSectionRef}
          className={!isInfluencerApproved ? pendingYellowClass : approvedEmeraldClass}
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-emerald-400" />
              <h3 className="text-xs font-extrabold text-white uppercase">3. Influenciador / Modelo</h3>
            </div>
            <button
              type="button"
              onClick={() => onChange((prev) => ({ ...prev, isInfluencerApproved: true }))}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold border flex items-center gap-1 cursor-pointer transition-all ${
                isInfluencerApproved
                  ? 'bg-emerald-600 border-emerald-400 text-white'
                  : 'bg-amber-500 hover:bg-amber-400 border-amber-300 text-zinc-950 animate-pulse'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{isInfluencerApproved ? 'APROVADO ✓' : 'APROVAR'}</span>
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(['Mulher', 'Homem'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    influencer: g,
                    isInfluencerApproved: true,
                    selectedClothingOption: prev.isClothingTypeApproved
                      ? prev.selectedClothingOption
                      : resolveAutoClothingOptionByShoeName(prev.productName, prev.productInfo, g),
                  }))
                }
                className={`py-2.5 px-3 rounded-xl border text-xs transition-all cursor-pointer ${
                  form.influencer === g ? activeBtnClass : inactiveBtnClass
                }`}
              >
                {g === 'Mulher' ? '👩 Mulher' : '👨 Homem'}
              </button>
            ))}
          </div>
        </div>

        {/* 4. Tipo de Corpo */}
        <div className={normalCardClass}>
          <h3 className="text-xs font-extrabold text-white uppercase mb-2 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            4. Tipo de Corpo
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onChange((prev) => ({ ...prev, bodyType: 'normal' }))}
              className={`py-2.5 px-3 rounded-xl border text-xs transition-all cursor-pointer ${
                form.bodyType === 'normal' ? activeBtnClass : inactiveBtnClass
              }`}
            >
              Normal (Padrão)
            </button>
            <button
              type="button"
              onClick={() => onChange((prev) => ({ ...prev, bodyType: 'plus_size' }))}
              className={`py-2.5 px-3 rounded-xl border text-xs transition-all cursor-pointer ${
                form.bodyType === 'plus_size' ? activeBtnClass : inactiveBtnClass
              }`}
            >
              Plus Size
            </button>
          </div>
        </div>
      </div>

      {/* 2C: TIPO DE ROUPA (Selecionado automaticamente de acordo com o calçado) */}
      <div
        ref={clothingSectionRef}
        className={!isClothingApproved ? pendingYellowClass : approvedEmeraldClass}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div>
            <h3 className="text-sm font-extrabold text-white uppercase flex items-center gap-2">
              <Shirt className="w-4 h-4 text-emerald-400" />
              <span>Tipo de Roupa (Combinando com o Calçado)</span>
            </h3>
            <p className="text-[11px] text-emerald-200/80 mt-0.5">
              Após identificar o calçado, o app pré-seleciona automaticamente a roupa ideal. Toque em Aprovar para confirmar a sugestão ou clique diretamente nos botões abaixo ou em Outro para digitar.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!hasValidClothing) return;
              onChange((prev) => ({ ...prev, isClothingTypeApproved: true }));
            }}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold border flex items-center gap-1 cursor-pointer transition-all ${
              isClothingApproved
                ? 'bg-emerald-600 border-emerald-400 text-white'
                : 'bg-amber-500 hover:bg-amber-400 border-amber-300 text-zinc-950 animate-pulse'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{isClothingApproved ? 'APROVADO ✓' : 'APROVAR ROUPA'}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
          {CALCADOS_CLOTHING_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() =>
                onChange((prev) => ({
                  ...prev,
                  selectedClothingOption: opt.id,
                  isClothingTypeApproved: opt.id !== 'outro' ? true : Boolean(prev.customClothingText?.trim()),
                }))
              }
              className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                form.selectedClothingOption === opt.id ? activeBtnClass : inactiveBtnClass
              }`}
            >
              <div className="text-xs font-extrabold leading-tight">{opt.label}</div>
              <div className="text-[10px] opacity-80 mt-0.5 line-clamp-1">{opt.shortDesc}</div>
            </button>
          ))}
        </div>

        {form.selectedClothingOption === 'outro' && (
          <div className="mt-3 flex items-center gap-2">
            <input
              type="text"
              value={form.customClothingText || ''}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  customClothingText: e.target.value,
                  isClothingTypeApproved: Boolean(e.target.value.trim()),
                }))
              }
              placeholder="Digite qual calça, bermuda ou saia deve combinar com este calçado..."
              className="flex-1 px-3 py-2 rounded-xl bg-zinc-950 border border-emerald-500/60 text-xs text-white outline-none"
            />
            <button
              type="button"
              onClick={() => toggleVoiceInput('clothing')}
              className={`p-2 rounded-xl border cursor-pointer ${
                activeMicField === 'clothing'
                  ? 'bg-rose-600 border-rose-400 text-white animate-pulse'
                  : 'bg-zinc-950 border-emerald-800 text-emerald-300'
              }`}
            >
              {activeMicField === 'clothing' ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          </div>
        )}
      </div>

      {/* 5. INSTRUÇÕES ADICIONAIS | 6. GERADOR | 7. TAMANHO DO PROMPT */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className={`${normalCardClass} lg:col-span-1`}>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-extrabold text-white uppercase">5. Instruções Adicionais</h3>
            <button
              type="button"
              onClick={() => toggleVoiceInput('instructions')}
              className={`p-1.5 rounded-lg border cursor-pointer ${
                activeMicField === 'instructions'
                  ? 'bg-rose-600 border-rose-400 text-white animate-pulse'
                  : 'bg-zinc-950 border-emerald-800/60 text-emerald-300'
              }`}
            >
              {activeMicField === 'instructions' ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            </button>
          </div>
          <textarea
            rows={2}
            value={form.additionalInstructions || ''}
            onChange={(e) => onChange((prev) => ({ ...prev, additionalInstructions: e.target.value }))}
            placeholder="Ex: focar bastante na costura lateral da sola..."
            className="w-full px-3 py-2 rounded-xl bg-zinc-950/90 border border-emerald-800/60 text-xs text-white placeholder-zinc-500 outline-none resize-none"
          />
        </div>

        <div className={normalCardClass}>
          <h3 className="text-xs font-extrabold text-white uppercase mb-2 flex items-center gap-1.5">
            <Cpu className="w-4 h-4 text-emerald-400" />
            6. Gerador de Imagem
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onChange((prev) => ({ ...prev, imageModel: 'openai' }))}
              className={`py-2.5 px-2.5 rounded-xl border text-xs transition-all cursor-pointer ${
                form.imageModel === 'openai' ? activeBtnClass : inactiveBtnClass
              }`}
            >
              OpenAI (Padrão)
            </button>
            <button
              type="button"
              onClick={() => onChange((prev) => ({ ...prev, imageModel: 'seedream_5_0_pro' }))}
              className={`py-2.5 px-2.5 rounded-xl border text-xs transition-all cursor-pointer ${
                form.imageModel === 'seedream_5_0_pro' ? activeBtnClass : inactiveBtnClass
              }`}
            >
              SeaDream 5.0 Pro
            </button>
          </div>
        </div>

        <div className={normalCardClass}>
          <h3 className="text-xs font-extrabold text-white uppercase mb-2 flex items-center gap-1.5">
            <Video className="w-4 h-4 text-emerald-400" />
            7. Tamanho do Prompt
          </h3>
          <div className="grid grid-cols-3 gap-1.5">
            {[
              { id: 'unlimited', label: 'Sem Limite' },
              { id: 'max_5000', label: 'Até 5.000' },
              { id: 'max_2500', label: 'Até 2.500' },
            ].map((lim) => (
              <button
                key={lim.id}
                type="button"
                onClick={() => onChange((prev) => ({ ...prev, videoPromptLimit: lim.id as any }))}
                className={`py-2 px-1.5 rounded-xl border text-[11px] transition-all cursor-pointer ${
                  form.videoPromptLimit === lim.id ? activeBtnClass : inactiveBtnClass
                }`}
              >
                {lim.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* MODO DE APRESENTAÇÃO */}
      <div className={normalCardClass}>
        <h3 className="text-xs font-extrabold text-white uppercase mb-2.5 flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-emerald-400" />
          Modo de Apresentação & Estilo de Gravação
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {[
            { id: 'mirror_selfie' as CalcadosPresentationMode, label: 'Mirror Selfie (Padrão)', icon: Smartphone },
            { id: 'with_face' as CalcadosPresentationMode, label: 'Com Rosto (UGC)', icon: Smile },
            { id: 'pov' as CalcadosPresentationMode, label: 'Modo POV', icon: Hand },
          ].map((m) => {
            const Icon = m.icon;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onChange((prev) => ({ ...prev, presentationMode: m.id }))}
                className={`py-2.5 px-3 rounded-xl border text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  form.presentationMode === m.id ? activeBtnClass : inactiveBtnClass
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 8. TOQUE AQUI PARA ESCOLHER SEU CENÁRIO */}
      <div className={approvedEmeraldClass}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <h3 className="text-sm font-black text-white uppercase tracking-wide flex items-center gap-2">
              <Wand2 className="w-4 h-4 text-emerald-300" />
              8. TOQUE AQUI PARA ESCOLHER SEU CENÁRIO
            </h3>
            <p className="text-[11px] text-emerald-200/80">
              Escolha um ambiente ou deixe em Aleatório. O calçado será substituído na mão, na caixa/mesa e nos pés!
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <label className="px-2.5 py-1.5 rounded-xl bg-zinc-950/80 border border-emerald-700/60 text-xs font-bold text-emerald-200 flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(form.ultraRealism)}
                onChange={(e) => onChange((prev) => ({ ...prev, ultraRealism: e.target.checked }))}
                className="accent-emerald-500"
              />
              <span>Ultra Realismo</span>
            </label>

            <button
              type="button"
              onClick={() =>
                onChange((prev) => ({
                  ...prev,
                  selectedScenarioId: undefined,
                  selectedScenarioNumber: undefined,
                  selectedScenarioUrl: undefined,
                  selectedScenarioBase64: undefined,
                }))
              }
              className={`px-3 py-1.5 rounded-xl border text-xs font-extrabold cursor-pointer transition-all ${
                !form.selectedScenarioId && !form.selectedScenarioBase64
                  ? 'bg-emerald-600 border-emerald-400 text-white shadow'
                  : 'bg-zinc-950/80 border-emerald-800/60 text-emerald-300 hover:border-emerald-400'
              }`}
            >
              🎲 Aleatório (Galeria)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          {CALCADOS_SCENARIO_GALLERY_ITEMS.map((sc) => {
            const isSelected = form.selectedScenarioId === sc.id;
            return (
              <div
                key={sc.id}
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    selectedScenarioId: isSelected ? undefined : sc.id,
                    selectedScenarioNumber: isSelected ? undefined : sc.number,
                    selectedScenarioUrl: isSelected ? undefined : sc.url,
                    selectedScenarioBase64: undefined,
                  }))
                }
                className={`group relative rounded-xl overflow-hidden border-2 cursor-pointer transition-all ${
                  isSelected
                    ? 'border-emerald-400 ring-2 ring-emerald-400/50 scale-[1.02]'
                    : 'border-emerald-900/50 hover:border-emerald-500/70'
                }`}
              >
                <div className="aspect-[9/16] bg-zinc-950 relative">
                  <img
                    src={sc.thumbnailUrl}
                    alt={sc.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
                  <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded-md bg-black/75 border border-emerald-500/50 text-[10px] font-black text-emerald-300">
                    #{sc.number}
                  </span>
                  {sc.hasVisibleFeet && (
                    <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded-md bg-emerald-600/90 text-[9px] font-extrabold text-white">
                      + Pés
                    </span>
                  )}
                  {isSelected && (
                    <div className="absolute inset-0 bg-emerald-500/15 flex items-center justify-center">
                      <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-black shadow-lg">
                        SELECIONADO ✓
                      </span>
                    </div>
                  )}
                  <div className="absolute bottom-2 inset-x-2">
                    <p className="text-[11px] font-bold text-white leading-tight line-clamp-2">
                      {sc.name}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowScenarioModal(sc);
                  }}
                  className="w-full py-1 bg-zinc-950/90 hover:bg-emerald-950 text-[10px] text-emerald-300 font-bold border-t border-emerald-900/50 cursor-pointer"
                >
                  Ampliar Cenário
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* 9. PROMPT DE MOVIMENTO (GALERIA DE MESTRES) */}
      <div className={approvedEmeraldClass}>
        <div
          className="flex items-center justify-between gap-2 cursor-pointer"
          onClick={() => setShowMastersSection((s) => !s)}
        >
          <div>
            <h3 className="text-sm font-black text-white uppercase tracking-wide flex items-center gap-2">
              <Play className="w-4 h-4 text-emerald-300" />
              9. Prompt de Movimento (Galeria de Mestres)
            </h3>
            <p className="text-[11px] text-emerald-200/80">
              Prompt Kling enxuto usado na geração e no botão Copiar Prompt Kling.
            </p>
          </div>
          {showMastersSection ? (
            <ChevronUp className="w-4 h-4 text-emerald-300" />
          ) : (
            <ChevronDown className="w-4 h-4 text-emerald-300" />
          )}
        </div>

        {showMastersSection && (
          <div className="mt-3 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CALCADOS_MASTER_PROMPTS_GALLERY.map((master) => {
                const isSelected = (form.selectedMasterId || 'pov_calcado_11k') === master.id;
                return (
                  <button
                    key={master.id}
                    type="button"
                    onClick={() => onChange((prev) => ({ ...prev, selectedMasterId: master.id }))}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected ? activeBtnClass : inactiveBtnClass
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black">{master.shortName}</span>
                      <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-black/30 border border-emerald-400/40">
                        {master.badgeText}
                      </span>
                    </div>
                    <p className="text-[11px] opacity-85 mt-1">{master.targetCategory}</p>
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl bg-zinc-950/90 border border-emerald-800/60 p-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowMasterPromptText((v) => !v)}
                  className="text-xs font-bold text-emerald-300 hover:text-emerald-200 flex items-center gap-1 cursor-pointer"
                >
                  <span>{showMasterPromptText ? 'Ocultar' : 'Visualizar'} {activeMaster.shortName}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(activeMaster.fullKlingPrompt);
                    setCopiedMasterPreview(true);
                    setTimeout(() => setCopiedMasterPreview(false), 1600);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/40 text-[11px] font-bold text-emerald-200 flex items-center gap-1 cursor-pointer"
                >
                  {copiedMasterPreview ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedMasterPreview ? 'Copiado!' : 'Copiar Prompt Kling'}</span>
                </button>
              </div>
              {showMasterPromptText && (
                <pre className="mt-2 text-[11px] text-zinc-300 whitespace-pre-wrap font-sans max-h-56 overflow-y-auto">
                  {activeMaster.fullKlingPrompt}
                </pre>
              )}
            </div>
          </div>
        )}
      </div>

      {/* PROGRESSO & BOTÃO FINAL */}
      {isProcessing && (
        <div className="p-4 rounded-2xl bg-zinc-900/95 border border-emerald-500/50 space-y-2">
          <ProgressBar
            currentStep={
              progressPercent < 30
                ? 'extracting_frames'
                : progressPercent < 75
                ? 'generating_images'
                : progressPercent < 90
                ? 'checking_fidelity'
                : 'writing_prompts'
            }
            progressPercent={progressPercent}
            statusMessage={statusMessage || 'Processando calçado...'}
          />
          <p className="text-xs text-emerald-300 font-bold text-center">{statusMessage}</p>
        </div>
      )}

      {pendingItems.length > 0 && (
        <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-500/50 flex flex-wrap items-center gap-2 text-xs text-amber-200">
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="font-bold">Pendências restantes:</span>
          {pendingItems.map((p, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => p.ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
              className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-[11px] font-bold cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={handlePrimaryAction}
        disabled={isProcessing}
        className={`w-full py-4 rounded-2xl font-black text-sm sm:text-base tracking-wide shadow-2xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
          isProcessing
            ? 'bg-emerald-800/70 text-emerald-200 cursor-wait'
            : canGenerate
            ? 'bg-gradient-to-r from-emerald-500 via-green-600 to-emerald-600 hover:from-emerald-400 hover:to-green-500 text-white ring-2 ring-emerald-400/40'
            : 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-zinc-950'
        }`}
      >
        {isProcessing ? (
          <>
            <RefreshCw className="w-5 h-5 animate-spin" />
            <span>Gerando Vídeo...</span>
          </>
        ) : pendingItems.length > 0 ? (
          <>
            <AlertCircle className="w-5 h-5" />
            <span>RESOLVER PENDÊNCIAS ({pendingItems.length})</span>
          </>
        ) : (
          <>
            <Sparkles className="w-5 h-5" />
            <span>Gerar Vídeo</span>
          </>
        )}
      </button>

      {/* Modal Preview Cenário */}
      {showScenarioModal && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowScenarioModal(null)}
        >
          <div
            className="max-w-md w-full rounded-2xl bg-zinc-950 border border-emerald-500/50 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-3 border-b border-emerald-900/60 flex items-center justify-between">
              <span className="text-xs font-extrabold text-white">
                #{showScenarioModal.number} — {showScenarioModal.name}
              </span>
              <button
                type="button"
                onClick={() => setShowScenarioModal(null)}
                className="p-1.5 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={showScenarioModal.url}
              alt={showScenarioModal.name}
              className="w-full max-h-[65vh] object-contain bg-black"
            />
            <div className="p-3 space-y-2">
              <p className="text-xs text-zinc-300">{showScenarioModal.description}</p>
              <button
                type="button"
                onClick={() => {
                  onChange((prev) => ({
                    ...prev,
                    selectedScenarioId: showScenarioModal.id,
                    selectedScenarioNumber: showScenarioModal.number,
                    selectedScenarioUrl: showScenarioModal.url,
                  }));
                  setShowScenarioModal(null);
                }}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
              >
                Usar Este Cenário
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
