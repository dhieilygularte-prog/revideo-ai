import React, { useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  Upload,
  Image as ImageIcon,
  X,
  Trash2,
  Check,
  AlertCircle,
  History,
  ArrowRight,
  Layers,
  Cpu,
  Scissors,
  Mic,
  Square,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Play,
  Video,
  Smartphone,
  Hand,
  Smile,
  RefreshCw,
  Wand2,
  Palette,
  FileText,
  Link2,
} from 'lucide-react';
import {
  AnaMariaAgeGroup,
  AnaMariaBodyType,
  AnaMariaFormState,
  AnaMariaPresentationMode,
  AnaMariaShoeOption,
  AnaMariaSkinTone,
  AnaMariaThematicCategory,
  AnaMariaTheme,
} from './types';
import {
  AnaMariaThematicModelItem,
  THEMATIC_CATEGORY_OPTIONS,
  detectMaleThematicCategory,
  findMatchingThematicModel,
  getThematicCategoryLabel,
  getThematicGalleryItems,
  getThematicModelById,
} from './thematicGalleryData';
import { resolveAutoShoeOptionByProductName } from './anaMariaPrompts';
import {
  analyzeAnaMariaProductInfo,
  extractElastaneFromProductInfo,
  extractFabricFieldSuggestion,
  extractGarmentFromProductInfo,
  extractGenderFromProductInfo,
  extractPocketsFromProductInfo,
  extractTikTokProductCode,
  normalizeIdentifiedGarmentName,
} from './anaMariaProductInfo';
import { compressAndResizeImage } from '../ania/aniaLibrary';
import { ProgressBar } from '../components/ProgressBar';
import {
  SCENARIO_GALLERY_ITEMS,
  POV_SCENARIO_GALLERY_ITEMS,
  AnaMariaScenarioItem,
} from './scenarioGalleryData';
import {
  MASTER_PROMPTS_GALLERY,
  AnaMariaMasterPromptItem,
  getMasterPromptById,
  getDefaultMasterForMode,
  resolveMasterPromptByProductName,
} from './masterPromptsData';
import {
  MAX_EXTRA_COLOR_PHOTOS,
  MAX_SAME_COLOR_PHOTOS,
  preloadScenarioUrl,
  prewarmDefaultScenarios,
} from './anaMariaPipeline';
import {
  getModelGalleryForMode,
  AnaMariaModelItem,
} from './modelGalleryData';
import { UserCheck } from 'lucide-react';

interface AnaMariaFormProps {
  form: AnaMariaFormState;
  onChange: React.Dispatch<React.SetStateAction<AnaMariaFormState>>;
  onSubmit: () => void;
  isProcessing: boolean;
  progressPercent: number;
  statusMessage: string;
  hasExistingResult?: boolean;
  onGoToResults?: () => void;
  onOpenHistory?: () => void;
  onNavigateToProdutos2?: () => void;
  theme?: AnaMariaTheme;
}

export const AnaMariaForm: React.FC<AnaMariaFormProps> = ({
  form,
  onChange,
  onSubmit,
  isProcessing,
  progressPercent,
  statusMessage,
  hasExistingResult = false,
  onGoToResults,
  onOpenHistory,
  theme = 'ametista',
}) => {
  // Normaliza apenas valores legados removidos (ex.: Kling) para OpenAI (padrão),
  // permitindo ao usuário escolher livremente entre OpenAI e SeaDream 5.0 Pro em Homem, Mulher ou POV.
  useEffect(() => {
    const isUnsupportedModel =
      form.imageModel !== 'openai' && form.imageModel !== 'seedream_5_0_pro';
    if (isUnsupportedModel) {
      onChange((prev) => ({ ...prev, imageModel: 'openai' }));
    }
  }, [form.imageModel, onChange]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const extraFileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isDraggingExtra, setIsDraggingExtra] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isIdentifyingProduct, setIsIdentifyingProduct] = useState(false);
  const [autoIdentifiedBadge, setAutoIdentifiedBadge] = useState(false);
  const [autoIdentifiedFabricBadge, setAutoIdentifiedFabricBadge] = useState(false);
  const hasUserManuallyEditedNameRef = useRef<boolean>(false);
  const hasUserManuallyEditedFabricRef = useRef<boolean>(false);
  const hasUserManuallySelectedInfluencerRef = useRef<boolean>(false);
  const hasUserManuallySelectedPocketsRef = useRef<boolean>(false);
  const hasUserManuallySelectedElastaneRef = useRef<boolean>(false);
  const hasUserManuallySelectedImageModelRef = useRef<boolean>(false);
  const lastUploadedFileNameRef = useRef<string>('');

  const [isRecordingMic, setIsRecordingMic] = useState(false);
  const [isRecordingShoeMic, setIsRecordingShoeMic] = useState(false);
  const [approvalWarning, setApprovalWarning] = useState<string>('');
  const [isCheckingDivergence, setIsCheckingDivergence] = useState(false);
  const [scrollFocusField, setScrollFocusField] = useState<
    | 'photos'
    | 'productCode'
    | 'productInfo'
    | 'productName'
    | 'fabricType'
    | 'pockets'
    | 'elastane'
    | 'shoe'
    | 'thematic'
    | 'influencer'
    | 'divergence'
    | null
  >(null);
  const [scrollHighlightGenerate, setScrollHighlightGenerate] = useState(false);
  const photosSectionRef = useRef<HTMLDivElement>(null);
  const productCodeSectionRef = useRef<HTMLDivElement>(null);
  const productInfoSectionRef = useRef<HTMLDivElement>(null);
  const productInfoRef = useRef<string>(form.productInfo || '');
  const lastAutoIdentifySignatureRef = useRef<string>('');
  const lastDivergenceSignatureRef = useRef<string>('');
  const isGuidedResolveActiveRef = useRef<boolean>(false);
  const lastGuidedStepKeyRef = useRef<
    | 'photos'
    | 'productCode'
    | 'productInfo'
    | 'productName'
    | 'fabricType'
    | 'pockets'
    | 'elastane'
    | 'shoe'
    | 'thematic'
    | 'influencer'
    | 'divergence'
    | null
  >(null);
  const productNameSectionRef = useRef<HTMLDivElement>(null);
  const fabricTypeSectionRef = useRef<HTMLDivElement>(null);
  const pocketsSectionRef = useRef<HTMLDivElement>(null);
  const elastaneSectionRef = useRef<HTMLDivElement>(null);
  const shoeSectionRef = useRef<HTMLDivElement>(null);
  const thematicSectionRef = useRef<HTMLDivElement>(null);
  const influencerSectionRef = useRef<HTMLDivElement>(null);
  const actionButtonSectionRef = useRef<HTMLDivElement>(null);
  const generateButtonRef = useRef<HTMLButtonElement>(null);
  const productInfoDivergenceApproveBtnRef = useRef<HTMLButtonElement>(null);
  const productNameApproveBtnRef = useRef<HTMLButtonElement>(null);
  const productNameDivergenceApproveBtnRef = useRef<HTMLButtonElement>(null);
  const fabricApproveBtnRef = useRef<HTMLButtonElement>(null);
  const pocketsApproveBtnRef = useRef<HTMLButtonElement>(null);
  const elastaneApproveBtnRef = useRef<HTMLButtonElement>(null);
  const shoeApproveBtnRef = useRef<HTMLButtonElement>(null);
  const thematicApproveBtnRef = useRef<HTMLButtonElement>(null);
  const progressBarSectionRef = useRef<HTMLDivElement>(null);
  const [isThematicGalleryExpanded, setIsThematicGalleryExpanded] = useState(false);
  const [previewThematicModel, setPreviewThematicModel] = useState<AnaMariaThematicModelItem | null>(null);

  useEffect(() => {
    if (!isProcessing) return;
    window.requestAnimationFrame(() => {
      progressBarSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }, [isProcessing]);

  const scrollSmoothlyToCenter = (el: HTMLElement | null) => {
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const targetTop = Math.max(
      0,
      window.scrollY + rect.top - window.innerHeight / 2 + rect.height / 2
    );
    window.scrollTo({ top: targetTop, behavior: 'smooth' });
  };

  useEffect(() => {
    productInfoRef.current = form.productInfo || '';
  }, [form.productInfo]);

  useEffect(() => {
    if (!scrollFocusField) return;
    const t = window.setTimeout(() => setScrollFocusField(null), 2400);
    return () => window.clearTimeout(t);
  }, [scrollFocusField]);

  useEffect(() => {
    if (!scrollHighlightGenerate) return;
    const t = window.setTimeout(() => setScrollHighlightGenerate(false), 2400);
    return () => window.clearTimeout(t);
  }, [scrollHighlightGenerate]);

  // Identificação unificada (nome, tecido, gênero, bolsos, elastano e calçado): dispara SOMENTE após o usuário ter
  // adicionado pelo menos 1 foto E preenchido "Informações do Produto", evitando reprocessamento.
  useEffect(() => {
    const trimmed = (form.productInfo || '').trim();
    const firstAny = form.referencePhotos[0] || form.extraColorPhotos?.[0];
    if (!trimmed || trimmed.length < 2 || !firstAny) {
      return;
    }

    const secondAnyCandidate = form.referencePhotos[1] || form.extraColorPhotos?.[0];
    const secondAny = secondAnyCandidate && secondAnyCandidate !== firstAny ? secondAnyCandidate : '';
    const combinedSignature = `${firstAny.slice(0, 64)}:${firstAny.length}:${secondAny.length}|${trimmed}|${lastUploadedFileNameRef.current}`;
    if (lastAutoIdentifySignatureRef.current === combinedSignature) {
      return;
    }

    const timer = window.setTimeout(() => {
      // Preenche nome, tecido, gênero, elastano e pista de bolsos localmente antes da leitura visual da foto
      const rawTextGarment = extractGarmentFromProductInfo(trimmed);
      const textName = rawTextGarment ? normalizeIdentifiedGarmentName(rawTextGarment) : '';
      const textGender = extractGenderFromProductInfo(trimmed);
      const suggestedFabric = !hasUserManuallyEditedFabricRef.current
        ? extractFabricFieldSuggestion(trimmed)
        : '';
      const textElastane = extractElastaneFromProductInfo(trimmed);
      const textPockets = extractPocketsFromProductInfo(trimmed);

      if (suggestedFabric) {
        setAutoIdentifiedFabricBadge(true);
      }
      if (textName && !hasUserManuallyEditedNameRef.current) {
        setAutoIdentifiedBadge(true);
      }

      if (textName || textGender || suggestedFabric || textElastane !== null || textPockets !== null) {
        onChange((prev) => {
          const canFillName =
            Boolean(textName) &&
            !prev.isProductNameApproved &&
            !hasUserManuallyEditedNameRef.current &&
            prev.productName.trim().length === 0;
          const nextName = canFillName ? textName : prev.productName;

          const canFillFabric =
            Boolean(suggestedFabric) &&
            !prev.isFabricTypeApproved &&
            !hasUserManuallyEditedFabricRef.current &&
            (!prev.fabricType || prev.fabricType.trim().length === 0);

          const canFillElastane =
            textElastane !== null &&
            !prev.isElastaneApproved &&
            !hasUserManuallySelectedElastaneRef.current &&
            (prev.hasElastane === null || prev.hasElastane === undefined);

          const canFillPocketsFromText =
            textPockets !== null &&
            !prev.isPocketsApproved &&
            !hasUserManuallySelectedPocketsRef.current &&
            (prev.hasPockets === null || prev.hasPockets === undefined);

          let nextInfluencer = prev.influencer;
          let nextInfluencerPending = prev.isInfluencerPending;
          let nextInfluencerAuto = prev.isInfluencerAutoDetected;
          let genderChanged = false;
          if (!hasUserManuallySelectedInfluencerRef.current && textGender) {
            genderChanged = prev.influencer !== textGender;
            nextInfluencer = textGender;
            nextInfluencerPending = false;
            nextInfluencerAuto = true;
          }

          const modeNow = prev.presentationMode || 'mirror_selfie';
          const nextShoe =
            (canFillName || genderChanged) && nextName.trim().length > 0 && !prev.isShoeTypeApproved
              ? resolveAutoShoeOptionByProductName(
                  nextName,
                  prev.additionalInstructions,
                  undefined,
                  nextInfluencer
                )
              : prev.selectedShoeOption;

          const nextState: AnaMariaFormState = {
            ...prev,
            productName: nextName,
            isProductNameApproved: canFillName ? false : prev.isProductNameApproved,
            fabricType: canFillFabric ? suggestedFabric : prev.fabricType,
            isFabricTypeApproved: canFillFabric ? false : prev.isFabricTypeApproved,
            hasElastane: canFillElastane ? textElastane : prev.hasElastane,
            isElastaneAutoDetected: canFillElastane ? true : prev.isElastaneAutoDetected,
            isElastaneApproved: canFillElastane ? false : prev.isElastaneApproved,
            hasPockets: canFillPocketsFromText ? textPockets : prev.hasPockets,
            isPocketsAutoDetected: canFillPocketsFromText ? true : prev.isPocketsAutoDetected,
            isPocketsApproved: canFillPocketsFromText ? false : prev.isPocketsApproved,
            influencer: nextInfluencer,
            isInfluencerPending: nextInfluencerPending,
            isInfluencerAutoDetected: nextInfluencerAuto,
            imageModel: resolveAutoImageModel(prev, prev.presentationMode, nextInfluencer),
            selectedModelGalleryId: genderChanged ? undefined : prev.selectedModelGalleryId,
            selectedModelGalleryNumber: genderChanged ? undefined : prev.selectedModelGalleryNumber,
            selectedModelGalleryUrl: genderChanged ? undefined : prev.selectedModelGalleryUrl,
            selectedModelGalleryBase64: genderChanged ? undefined : prev.selectedModelGalleryBase64,
            selectedShoeOption: nextShoe,
            isShoeTypeApproved: canFillName ? false : prev.isShoeTypeApproved,
            selectedMasterId:
              canFillName && !prev.isManualMasterSelection && modeNow !== 'pov'
                ? resolveMasterPromptByProductName(nextName)
                : prev.selectedMasterId,
          };
          return syncMaleThematicState(nextState, {
            autoDetectCategory: canFillName || genderChanged || !prev.thematicCategory,
            resetApproval: genderChanged,
          });
        });
      }

      // Dispara leitura visual na foto para identificar bolsos (Com/Sem Bolsos) e eventual esticamento visual
      autoIdentifyGarmentFromPhoto(
        firstAny,
        false,
        lastUploadedFileNameRef.current,
        trimmed,
        secondAny || undefined
      );
    }, 450);
    return () => window.clearTimeout(timer);
  }, [form.productInfo, form.referencePhotos, form.extraColorPhotos]);

  useEffect(() => {
    const firstAny = form.referencePhotos[0] || form.extraColorPhotos?.[0] || '';
    const trimmedInfo = (form.productInfo || '').trim();
    const trimmedName = (form.productName || '').trim();

    // Só roda checagem de divergência quando o usuário já adicionou foto E informações do produto
    if (!firstAny || trimmedInfo.length < 2) {
      lastDivergenceSignatureRef.current = '';
      if (form.descriptionDivergenceWarning || form.descriptionDivergenceField) {
        onChange((prev) => ({
          ...prev,
          descriptionDivergenceWarning: undefined,
          descriptionDivergenceField: undefined,
          isDescriptionDivergenceApproved: false,
        }));
      }
      return;
    }

    if (isIdentifyingProduct) return;

    const signature = `${firstAny.slice(0, 64)}:${firstAny.length}|${trimmedName}|${trimmedInfo}`;
    if (lastDivergenceSignatureRef.current === signature) {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setIsCheckingDivergence(true);
      try {
        const res = await fetch('/api/anamaria-check-description-divergence', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            photoBase64: firstAny,
            productName: trimmedName,
            productInfo: trimmedInfo,
          }),
        });
        const data = await res.json();
        if (cancelled) return;
        lastDivergenceSignatureRef.current = signature;
        if (data?.success && data?.hasDivergence && data?.reason) {
          onChange((prev) => ({
            ...prev,
            descriptionDivergenceWarning: String(data.reason),
            descriptionDivergenceField:
              data.field === 'productName' || data.field === 'both'
                ? data.field
                : 'productInfo',
            isDescriptionDivergenceApproved: false,
          }));
        } else {
          onChange((prev) =>
            prev.descriptionDivergenceWarning || prev.descriptionDivergenceField
              ? {
                  ...prev,
                  descriptionDivergenceWarning: undefined,
                  descriptionDivergenceField: undefined,
                  isDescriptionDivergenceApproved: false,
                }
              : prev
          );
        }
      } catch {
        // Silencioso em caso de falha de rede
      } finally {
        if (!cancelled) setIsCheckingDivergence(false);
      }
    }, 700);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    form.referencePhotos,
    form.extraColorPhotos,
    form.productInfo,
    form.productName,
    isIdentifyingProduct,
    onChange,
  ]);
  const shoeRecognitionRef = useRef<any>(null);
  const shoeStreamRef = useRef<MediaStream | null>(null);
  const [isGalleryExpanded, setIsGalleryExpanded] = useState(false);
  const [isPromptsGalleryExpanded, setIsPromptsGalleryExpanded] = useState(false);
  const [isModelGalleryExpanded, setIsModelGalleryExpanded] = useState(false);

  const isAmetista = theme === 'ametista';
  const activeMode: AnaMariaPresentationMode = form.presentationMode || 'mirror_selfie';
  const activeMaster = getMasterPromptById(form.selectedMasterId);

  const ensureDefaultMaleModel = (state: AnaMariaFormState): AnaMariaFormState => {
    const mode: AnaMariaPresentationMode = state.presentationMode || 'mirror_selfie';
    if (
      state.influencer !== 'Homem' ||
      mode === 'pov' ||
      state.useThematicGallery ||
      state.generateModelViaPrompt
    ) {
      return state;
    }
    const maleGallery = getModelGalleryForMode(mode, 'Homem');
    if (maleGallery.length === 0) return state;
    const isAlreadyValidMale =
      Boolean(state.selectedModelGalleryId) &&
      !state.selectedModelGalleryId!.startsWith('thematic_') &&
      maleGallery.some((m) => m.id === state.selectedModelGalleryId);
    if (isAlreadyValidMale) return state;
    const firstMale = maleGallery[0];
    return {
      ...state,
      selectedModelGalleryId: firstMale.id,
      selectedModelGalleryNumber: firstMale.number,
      selectedModelGalleryUrl: firstMale.fullUrl,
      selectedModelGalleryBase64: undefined,
      modelScenarioSource: state.modelScenarioSource || 'model',
    };
  };

  const syncMaleThematicState = (
    prev: AnaMariaFormState,
    options?: {
      autoDetectCategory?: boolean;
      resetApproval?: boolean;
      preserveMultiSelection?: boolean;
      forcedCategory?: AnaMariaThematicCategory;
    }
  ): AnaMariaFormState => {
    if (prev.influencer !== 'Homem') {
      if (prev.selectedModelGalleryId && prev.selectedModelGalleryId.startsWith('thematic_')) {
        return {
          ...prev,
          selectedModelGalleryId: undefined,
          selectedModelGalleryNumber: undefined,
          selectedModelGalleryUrl: undefined,
          selectedModelGalleryBase64: undefined,
        };
      }
      return prev;
    }

    const mode: AnaMariaPresentationMode = prev.presentationMode || 'mirror_selfie';
    const nextCategory: AnaMariaThematicCategory =
      options?.forcedCategory ||
      (options?.autoDetectCategory || !prev.thematicCategory
        ? detectMaleThematicCategory(prev.productName, prev.productInfo)
        : prev.thematicCategory);

    const categoryChanged = nextCategory !== prev.thematicCategory;
    const isThematicCategoryApproved = options?.resetApproval
      ? false
      : categoryChanged && options?.autoDetectCategory
      ? false
      : Boolean(prev.isThematicCategoryApproved);

    const isUseThematic = Boolean(prev.useThematicGallery);
    if (mode === 'pov' || !isUseThematic) {
      const cleanedState: AnaMariaFormState = {
        ...prev,
        thematicCategory: nextCategory,
        isThematicCategoryApproved,
        useThematicGallery: false,
        ...(prev.selectedModelGalleryId && prev.selectedModelGalleryId.startsWith('thematic_')
          ? {
              selectedModelGalleryId: undefined,
              selectedModelGalleryNumber: undefined,
              selectedModelGalleryUrl: undefined,
              selectedModelGalleryBase64: undefined,
            }
          : {}),
      };
      return ensureDefaultMaleModel(cleanedState);
    }

    const { items } = getThematicGalleryItems(nextCategory, mode);
    const bodyType: AnaMariaBodyType = prev.bodyType || 'normal';
    const ageGroup: AnaMariaAgeGroup = prev.ageGroup || 'adulto';
    const skinTone: AnaMariaSkinTone = prev.skinTone || 'branco';

    let nextIds: string[] = [];
    let firstItem: AnaMariaThematicModelItem | undefined;

    if (
      options?.preserveMultiSelection &&
      prev.selectedThematicModelIds &&
      prev.selectedThematicModelIds.length > 0 &&
      !categoryChanged
    ) {
      const mapped = prev.selectedThematicModelIds
        .map((existingId) => {
          const parsedNum = getThematicModelById(existingId)?.number;
          if (!parsedNum) return undefined;
          return items.find((it) => it.number === parsedNum);
        })
        .filter((it): it is AnaMariaThematicModelItem => Boolean(it));

      const dedupIds: string[] = [];
      for (const m of mapped) {
        if (!dedupIds.includes(m.id)) dedupIds.push(m.id);
      }
      if (dedupIds.length > 0) {
        nextIds = dedupIds;
        firstItem = items.find((it) => it.id === dedupIds[0]) || items[0];
      }
    }

    if (nextIds.length === 0) {
      const matched = findMatchingThematicModel(items, bodyType, ageGroup, skinTone) || items[0];
      if (matched) {
        nextIds = [matched.id];
        firstItem = matched;
      }
    }

    return {
      ...prev,
      thematicCategory: nextCategory,
      isThematicCategoryApproved,
      useThematicGallery: true,
      selectedThematicModelIds: nextIds,
      modelScenarioSource: 'model',
      generateModelViaPrompt: false,
      selectedModelGalleryId: firstItem?.id,
      selectedModelGalleryNumber: firstItem?.number,
      selectedModelGalleryUrl: firstItem?.fullUrl,
      selectedModelGalleryBase64: undefined,
    };
  };

  const handleSelectBodyType = (bodyType: AnaMariaBodyType) => {
    onChange((prev) =>
      syncMaleThematicState({
        ...prev,
        bodyType,
      })
    );
  };

  const handleSelectAgeGroup = (ageGroup: AnaMariaAgeGroup) => {
    onChange((prev) =>
      syncMaleThematicState({
        ...prev,
        ageGroup,
      })
    );
  };

  const handleSelectSkinTone = (skinTone: AnaMariaSkinTone) => {
    onChange((prev) =>
      syncMaleThematicState({
        ...prev,
        skinTone,
      })
    );
  };

  const handleSelectThematicCategory = (category: AnaMariaThematicCategory) => {
    onChange((prev) =>
      syncMaleThematicState(
        {
          ...prev,
          useThematicGallery: true,
          isThematicCategoryApproved: true,
        },
        { forcedCategory: category }
      )
    );
  };

  const handleToggleThematicModel = (item: AnaMariaThematicModelItem) => {
    onChange((prev) => {
      const currentIds = prev.selectedThematicModelIds || [];
      const exists = currentIds.includes(item.id);
      let nextIds: string[];
      if (exists) {
        nextIds = currentIds.length > 1 ? currentIds.filter((id) => id !== item.id) : currentIds;
      } else {
        nextIds = [...currentIds, item.id];
      }

      const category = prev.thematicCategory || item.category;
      const mode: AnaMariaPresentationMode = prev.presentationMode || 'mirror_selfie';
      const { items } = getThematicGalleryItems(category, mode);
      const validNextIds = nextIds.filter((id) => items.some((it) => it.id === id));
      const finalIds = validNextIds.length > 0 ? validNextIds : [item.id];
      const primaryItem = items.find((it) => it.id === finalIds[0]) || item;

      // Se apenas 1 modelo ficar selecionado na galeria, sincroniza os chips do topo com ele
      const demographicSync =
        finalIds.length === 1
          ? {
              bodyType: primaryItem.bodyType,
              ageGroup: primaryItem.ageGroup,
              skinTone: primaryItem.skinTone,
            }
          : {};

      return {
        ...prev,
        ...demographicSync,
        thematicCategory: category,
        useThematicGallery: true,
        isThematicCategoryApproved: true,
        selectedThematicModelIds: finalIds,
        modelScenarioSource: 'model',
        generateModelViaPrompt: false,
        selectedModelGalleryId: primaryItem.id,
        selectedModelGalleryNumber: primaryItem.number,
        selectedModelGalleryUrl: primaryItem.fullUrl,
        selectedModelGalleryBase64: undefined,
      };
    });
  };

  const handleSelectAllThematicModels = () => {
    onChange((prev) => {
      const mode: AnaMariaPresentationMode = prev.presentationMode || 'mirror_selfie';
      const category =
        prev.thematicCategory || detectMaleThematicCategory(prev.productName, prev.productInfo);
      const { items } = getThematicGalleryItems(category, mode);
      if (items.length === 0) return prev;
      const first = items[0];
      return {
        ...prev,
        thematicCategory: category,
        useThematicGallery: true,
        isThematicCategoryApproved: true,
        selectedThematicModelIds: items.map((it) => it.id),
        modelScenarioSource: 'model',
        generateModelViaPrompt: false,
        selectedModelGalleryId: first.id,
        selectedModelGalleryNumber: first.number,
        selectedModelGalleryUrl: first.fullUrl,
        selectedModelGalleryBase64: undefined,
      };
    });
  };

  const handleResetThematicAutoMatch = () => {
    onChange((prev) =>
      syncMaleThematicState({
        ...prev,
        useThematicGallery: true,
        isThematicCategoryApproved: true,
      })
    );
  };

  const handleToggleUseThematicGallery = (enabled: boolean) => {
    if (enabled) {
      setIsThematicGalleryExpanded(true);
    }
    onChange((prev) =>
      syncMaleThematicState({
        ...prev,
        useThematicGallery: enabled,
        isThematicCategoryApproved: enabled,
      })
    );
  };
  const currentModelGallery = getModelGalleryForMode(activeMode, form.influencer);

  const selectedModelItem =
    !form.generateModelViaPrompt && (form.selectedModelGalleryId || form.selectedModelGalleryNumber)
      ? currentModelGallery.find(
          (m) => m.id === form.selectedModelGalleryId || m.number === form.selectedModelGalleryNumber
        )
      : undefined;

  const handleSelectModel = (item: AnaMariaModelItem) => {
    onChange((prev) => ({
      ...prev,
      selectedModelGalleryId: item.id,
      selectedModelGalleryNumber: item.number,
      selectedModelGalleryUrl: item.fullUrl,
      generateModelViaPrompt: false,
      modelScenarioSource: prev.modelScenarioSource || 'model',
    }));
  };

  const handleClearModel = () => {
    onChange((prev) => ({
      ...prev,
      selectedModelGalleryId: undefined,
      selectedModelGalleryNumber: undefined,
      selectedModelGalleryUrl: undefined,
      selectedModelGalleryBase64: undefined,
      generateModelViaPrompt: false,
    }));
  };

  const handleToggleGenerateViaPrompt = () => {
    onChange((prev) => ({
      ...prev,
      selectedModelGalleryId: undefined,
      selectedModelGalleryNumber: undefined,
      selectedModelGalleryUrl: undefined,
      selectedModelGalleryBase64: undefined,
      generateModelViaPrompt: !prev.generateModelViaPrompt,
    }));
  };
  const [playingVideoId, setPlayingVideoId] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const isPovMode = activeMode === 'pov';
  const activeScenarioList = isPovMode ? POV_SCENARIO_GALLERY_ITEMS : SCENARIO_GALLERY_ITEMS;

  // Pré-aquece o cache do cenário selecionado (e do cenário randômico sorteado) em segundo plano para geração instantânea
  useEffect(() => {
    prewarmDefaultScenarios();
    if (form.selectedScenarioUrl) {
      preloadScenarioUrl(form.selectedScenarioUrl);
    }
  }, [form.selectedScenarioUrl, isPovMode]);

  // Filtra os prompts de movimento pela aba ativa (Mirror Selfie | POV | Com Rosto)
  const filteredMasterPrompts = MASTER_PROMPTS_GALLERY.filter((item) =>
    item.categories.includes(activeMode)
  );

  const stopMicrophone = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    if (streamRef.current) {
      try {
        streamRef.current.getTracks().forEach((t) => t.stop());
      } catch {}
      streamRef.current = null;
    }
    setIsRecordingMic(false);
  };

  const toggleMic = async () => {
    if (isRecordingMic) {
      stopMicrophone();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (SpeechRecognition) {
        const rec = new SpeechRecognition();
        recognitionRef.current = rec;
        rec.lang = 'pt-BR';
        rec.continuous = true;
        rec.interimResults = false;

        rec.onresult = (event: any) => {
          let transcript = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            if (event.results[i].isFinal) {
              transcript += event.results[i][0].transcript + ' ';
            }
          }
          if (transcript.trim()) {
            onChange((prev) => ({
              ...prev,
              additionalInstructions: prev.additionalInstructions
                ? `${prev.additionalInstructions.trim()} ${transcript.trim()}`
                : transcript.trim(),
            }));
          }
        };

        rec.onerror = () => stopMicrophone();
        rec.onend = () => setIsRecordingMic(false);

        rec.start();
        setIsRecordingMic(true);
      }
    } catch {
      stopMicrophone();
    }
  };

  const stopShoeMicrophone = () => {
    if (shoeRecognitionRef.current) {
      try {
        shoeRecognitionRef.current.stop();
      } catch {}
      shoeRecognitionRef.current = null;
    }
    if (shoeStreamRef.current) {
      try {
        shoeStreamRef.current.getTracks().forEach((t) => t.stop());
      } catch {}
      shoeStreamRef.current = null;
    }
    setIsRecordingShoeMic(false);
  };

  const toggleShoeMic = async () => {
    if (isRecordingShoeMic) {
      stopShoeMicrophone();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      shoeStreamRef.current = stream;

      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (SpeechRecognition) {
        const rec = new SpeechRecognition();
        shoeRecognitionRef.current = rec;
        rec.lang = 'pt-BR';
        rec.continuous = true;
        rec.interimResults = false;

        rec.onresult = (event: any) => {
          let transcript = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            if (event.results[i].isFinal) {
              transcript += event.results[i][0].transcript + ' ';
            }
          }
          if (transcript.trim()) {
            setApprovalWarning('');
            onChange((prev) => {
              const nextText = prev.customShoeText
                ? `${prev.customShoeText.trim()} ${transcript.trim()}`
                : transcript.trim();
              return {
                ...prev,
                selectedShoeOption: 'outro',
                customShoeText: nextText,
                isShoeTypeApproved: Boolean(nextText.trim().length > 0),
              };
            });
          }
        };

        rec.onerror = () => stopShoeMicrophone();
        rec.onend = () => setIsRecordingShoeMic(false);

        rec.start();
        setIsRecordingShoeMic(true);
      }
    } catch {
      stopShoeMicrophone();
    }
  };

  // Heurística local instantânea para extração do nome da peça caso ocorra falha de rede ou IA
  const extractGarmentFromFileName = (rawName?: string): string | null => {
    if (!rawName || typeof rawName !== 'string') return null;
    const s = rawName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[_\-]+/g, ' ');

    if ((s.includes('macacao') || s.includes('macaquinho')) && (s.includes('assimetrico') || s.includes('short') || s.includes('bermuda') || s.includes('blusa') || s.includes('cropped') || s.includes('top'))) {
      return 'Conjunto';
    }
    if (s.includes('conjunto')) {
      if (s.includes('fitness') || s.includes('academia') || s.includes('treino')) return 'Conjunto de Academia';
      return 'Conjunto';
    }
    if (s.includes('academia') || s.includes('fitness') || s.includes('treino')) {
      return 'Roupa de Academia';
    }
    if (s.includes('macaquinho')) return 'Macaquinho';
    if (s.includes('macacao')) {
      return 'Macacão';
    }
    if (s.includes('vestido')) {
      return 'Vestido';
    }
    if (s.includes('baby doll') || s.includes('babydoll') || s.includes('camisola')) return 'Camisola Baby Doll';
    if (s.includes('bermuda') || s.includes('shorts') || s.includes('short')) {
      if (s.includes('jeans')) return 'Short Jeans';
      return 'Bermuda';
    }
    if (s.includes('calca') || s.includes('pantalona')) {
      if ((s.includes('tatica') || s.includes('tatico')) && s.includes('cargo')) return 'Calça Tática Cargo';
      if (s.includes('tatica') || s.includes('tatico')) return 'Calça Tática';
      if (s.includes('cargo')) return 'Calça Cargo';
      if (s.includes('jogger')) return 'Calça Jogger';
      if (s.includes('pantalona') || s.includes('wide') || s.includes('folgada') || s.includes('larga')) return 'Calça Pantalona';
      if (s.includes('jeans')) return 'Calça Jeans';
      if (s.includes('social') || s.includes('alfaiataria')) return 'Calça Social';
      return 'Calça Social';
    }
    if (s.includes('saia')) {
      if (s.includes('couro')) return 'Saia Couro';
      return 'Saia';
    }
    if (s.includes('biquini') || s.includes('maio')) return 'Biquíni Cortininha';
    if (s.includes('body')) return 'Body Poliamida';
    if (s.includes('cinta')) return 'Cinta Modeladora';
    if (s.includes('camiseta') || s.includes('t-shirt') || s.includes('tshirt')) return 'Camiseta Oversized';
    if (s.includes('cropped') || s.includes('blusa') || s.includes('camisa')) return 'Blusa Feminina';
    return null;
  };

  /**
   * Identifica automaticamente o nome da peça (ex: Calça Pantalona, Saia Couro, Vestido, Conjunto)
   * assim que o usuário adiciona a primeira foto, preenchendo também o Tipo de Calçado automaticamente
   * e aguardando o clique do usuário em APROVAR.
   */
  const autoIdentifyGarmentFromPhoto = async (
    photoBase64: string,
    force = false,
    fileName?: string,
    productInfoOverride?: string,
    supplementaryPhotoBase64?: string
  ) => {
    if (!photoBase64) return;
    const targetFileName = fileName || lastUploadedFileNameRef.current || '';
    const effectiveProductInfo = (
      productInfoOverride !== undefined ? productInfoOverride : productInfoRef.current || ''
    ).trim();
    if (!force && !effectiveProductInfo) return;
    const secLen = supplementaryPhotoBase64 ? supplementaryPhotoBase64.length : 0;
    const signature = `${photoBase64.slice(0, 64)}:${photoBase64.length}:${secLen}|${effectiveProductInfo}|${targetFileName}`;
    if (!force && lastAutoIdentifySignatureRef.current === signature) {
      return;
    }
    lastAutoIdentifySignatureRef.current = signature;

    const textDetectedGender = extractGenderFromProductInfo(effectiveProductInfo);
    const textDetectedElastane = extractElastaneFromProductInfo(effectiveProductInfo);
    const textDetectedPockets = extractPocketsFromProductInfo(effectiveProductInfo);
    const hasExplicitNoElastaneNegation =
      /\b(?:sem\s+elastano|n[aã]o\s+(?:tem|possui|cont[eé]m)\s+elastano|0\s*%\s*(?:de\s+)?elastano|n[aã]o\s+estica|sem\s+elasticidade|sem\s+lycra|sem\s+stretch)\b/i.test(
        effectiveProductInfo
      );

    const applyIdentifiedAttributes = (
      resolvedName: string | null,
      resolvedGender: 'Homem' | 'Mulher' | null,
      resolvedPockets: boolean | null,
      resolvedElastane: boolean | null
    ) => {
      onChange((prev) => {
        const isSameNameAsCurrent =
          Boolean(resolvedName) &&
          prev.productName.trim().toLowerCase() === (resolvedName || '').trim().toLowerCase();
        const shouldUpdateName =
          Boolean(resolvedName) &&
          (force ||
            (!prev.isProductNameApproved &&
              !hasUserManuallyEditedNameRef.current &&
              !isSameNameAsCurrent));
        const nextName = shouldUpdateName && resolvedName ? resolvedName : prev.productName;

        let nextInfluencer = prev.influencer;
        let nextInfluencerPending = prev.isInfluencerPending;
        let nextInfluencerAuto = prev.isInfluencerAutoDetected;
        let genderChanged = false;

        if (!hasUserManuallySelectedInfluencerRef.current) {
          if (resolvedGender) {
            genderChanged = prev.influencer !== resolvedGender;
            nextInfluencer = resolvedGender;
            nextInfluencerPending = false;
            nextInfluencerAuto = true;
          } else {
            // Nem descrição nem foto deixaram o gênero claro -> aguarda seleção manual do usuário
            nextInfluencerPending = true;
            nextInfluencerAuto = false;
          }
        }

        const canUpdatePockets =
          resolvedPockets !== null &&
          (force || (!hasUserManuallySelectedPocketsRef.current && !prev.isPocketsApproved));
        const canUpdateElastane =
          resolvedElastane !== null &&
          (force || (!hasUserManuallySelectedElastaneRef.current && !prev.isElastaneApproved));

        const modeNow = prev.presentationMode || 'mirror_selfie';
        const nextShoe =
          nextName.trim().length > 0 && (shouldUpdateName || genderChanged || !prev.isShoeTypeApproved)
            ? resolveAutoShoeOptionByProductName(
                nextName,
                prev.additionalInstructions,
                undefined,
                nextInfluencer
              )
            : prev.selectedShoeOption;

        const nextState: AnaMariaFormState = {
          ...prev,
          productName: nextName,
          isProductNameApproved: shouldUpdateName ? false : prev.isProductNameApproved,
          influencer: nextInfluencer,
          isInfluencerPending: nextInfluencerPending,
          isInfluencerAutoDetected: nextInfluencerAuto,
          hasPockets: canUpdatePockets ? resolvedPockets : prev.hasPockets,
          isPocketsAutoDetected: canUpdatePockets ? true : prev.isPocketsAutoDetected,
          isPocketsApproved: canUpdatePockets ? false : prev.isPocketsApproved,
          hasElastane: canUpdateElastane ? resolvedElastane : prev.hasElastane,
          isElastaneAutoDetected: canUpdateElastane ? true : prev.isElastaneAutoDetected,
          isElastaneApproved: canUpdateElastane ? false : prev.isElastaneApproved,
          imageModel: resolveAutoImageModel(prev, prev.presentationMode, nextInfluencer),
          selectedModelGalleryId: genderChanged ? undefined : prev.selectedModelGalleryId,
          selectedModelGalleryNumber: genderChanged ? undefined : prev.selectedModelGalleryNumber,
          selectedModelGalleryUrl: genderChanged ? undefined : prev.selectedModelGalleryUrl,
          selectedModelGalleryBase64: genderChanged ? undefined : prev.selectedModelGalleryBase64,
          selectedShoeOption: nextShoe,
          isShoeTypeApproved: shouldUpdateName ? false : prev.isShoeTypeApproved,
          selectedMasterId:
            shouldUpdateName && !prev.isManualMasterSelection && modeNow !== 'pov'
              ? resolveMasterPromptByProductName(nextName)
              : prev.selectedMasterId,
        };
        return syncMaleThematicState(nextState, {
          autoDetectCategory: shouldUpdateName || genderChanged || !prev.thematicCategory,
          resetApproval: genderChanged,
        });
      });
      if (resolvedName) {
        setAutoIdentifiedBadge(true);
      }
    };

    setIsIdentifyingProduct(true);
    try {
      const res = await fetch('/api/detect-dominant-color', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          photoBase64,
          supplementaryPhotoBase64:
            supplementaryPhotoBase64 && supplementaryPhotoBase64 !== photoBase64
              ? supplementaryPhotoBase64
              : undefined,
          mode: 'identify_garment',
          fileName: targetFileName,
          productInfo: effectiveProductInfo,
        }),
      });
      const data = await res.json();
      const rawVisionName = data?.success && data?.garmentName ? String(data.garmentName).trim() : null;
      const visionName = rawVisionName ? normalizeIdentifiedGarmentName(rawVisionName) : null;
      const rawTextName = effectiveProductInfo ? extractGarmentFromProductInfo(effectiveProductInfo) : null;
      const textName = rawTextName ? normalizeIdentifiedGarmentName(rawTextName) : null;

      let resolvedName: string | null = null;
      if (force) {
        resolvedName = visionName || textName;
      } else if (textName) {
        const isGenericSingleWordBase = /^(?:Calça|Vestido|Saia)$/i.test(textName);
        if (
          isGenericSingleWordBase &&
          visionName &&
          visionName.toLowerCase().startsWith(`${textName.toLowerCase()} `)
        ) {
          resolvedName = visionName;
        } else {
          resolvedName = textName;
        }
      } else {
        resolvedName = visionName;
      }

      if (!resolvedName && targetFileName) {
        const rawFileGarment = extractGarmentFromFileName(targetFileName);
        resolvedName = rawFileGarment ? normalizeIdentifiedGarmentName(rawFileGarment) : null;
      }

      const serverGender: 'Homem' | 'Mulher' | null =
        data?.detectedGender === 'Homem' || data?.detectedGender === 'Mulher'
          ? data.detectedGender
          : null;
      // Prioridade 1: descrição do produto; Prioridade 2: foto de referência; caso contrário null (pendente)
      const resolvedGender =
        textDetectedGender ||
        serverGender ||
        (resolvedName ? extractGenderFromProductInfo(resolvedName) : null);

      const serverPockets: boolean | null =
        data?.hasPockets === true || data?.hasPockets === false ? data.hasPockets : null;
      const resolvedPockets = serverPockets !== null ? serverPockets : textDetectedPockets;

      const visualStretch = data?.visualStretch === true;
      const resolvedElastane =
        textDetectedElastane !== null
          ? visualStretch && !hasExplicitNoElastaneNegation
            ? true
            : textDetectedElastane
          : visualStretch
          ? true
          : null;

      applyIdentifiedAttributes(resolvedName, resolvedGender, resolvedPockets, resolvedElastane);
    } catch (err) {
      console.warn('Falha silenciosa ao identificar peça via IA, tentando fallback local:', err);
      const rawFallbackLocal =
        (effectiveProductInfo ? extractGarmentFromProductInfo(effectiveProductInfo) : null) ||
        extractGarmentFromFileName(targetFileName);
      const fallbackLocal = rawFallbackLocal ? normalizeIdentifiedGarmentName(rawFallbackLocal) : null;
      const fallbackGender =
        textDetectedGender ||
        (fallbackLocal ? extractGenderFromProductInfo(fallbackLocal) : null);
      applyIdentifiedAttributes(fallbackLocal, fallbackGender, textDetectedPockets, textDetectedElastane);
    } finally {
      setIsIdentifyingProduct(false);
    }
  };

  const processProductFiles = async (files: FileList | File[], targetField: 'same' | 'extra') => {
    const validFiles = Array.from(files).filter((file) => file.type.startsWith('image/'));
    if (validFiles.length === 0) return;

    const maxPhotos =
      targetField === 'extra' ? MAX_EXTRA_COLOR_PHOTOS : MAX_SAME_COLOR_PHOTOS;
    const currentFieldPhotos =
      targetField === 'same' ? form.referencePhotos : form.extraColorPhotos || [];
    const remainingSlots = maxPhotos - currentFieldPhotos.length;
    if (remainingSlots <= 0) return;

    const filesToProcess = validFiles.slice(0, remainingSlots);
    const totalExisting = form.referencePhotos.length + (form.extraColorPhotos?.length || 0);
    const wasEmptyBefore = totalExisting === 0;
    if (filesToProcess[0]) {
      lastUploadedFileNameRef.current = filesToProcess[0].name || '';
    }
    setIsUploading(true);

    try {
      const b64Promises = filesToProcess.map((file) => compressAndResizeImage(file, 1080, 0.88));
      const newPhotos = await Promise.all(b64Promises);

      onChange((prev) =>
        targetField === 'same'
          ? {
              ...prev,
              referencePhotos: [...prev.referencePhotos, ...newPhotos].slice(
                0,
                MAX_SAME_COLOR_PHOTOS
              ),
            }
          : {
              ...prev,
              extraColorPhotos: [...(prev.extraColorPhotos || []), ...newPhotos].slice(
                0,
                MAX_EXTRA_COLOR_PHOTOS
              ),
            }
      );

      // Não dispara identificação IA isolada ao subir apenas a foto: o useEffect unificado
      // aguarda o usuário ter adicionado foto(s) E preenchido "Informações do Produto", evitando reprocessamento.
      void wasEmptyBefore;
    } catch (err) {
      console.error('Erro ao processar imagens:', err);
    } finally {
      setIsUploading(false);
    }
  };

  const handleFiles = (files: FileList | File[]) => processProductFiles(files, 'same');
  const handleExtraColorFiles = (files: FileList | File[]) => processProductFiles(files, 'extra');

  const handleRemovePhoto = (index: number) => {
    onChange((prev) => {
      const nextPhotos = prev.referencePhotos.filter((_, i) => i !== index);
      const allCleared = nextPhotos.length === 0 && (prev.extraColorPhotos?.length || 0) === 0;
      if (allCleared) {
        hasUserManuallyEditedNameRef.current = false;
        setAutoIdentifiedBadge(false);
      }
      return {
        ...prev,
        referencePhotos: nextPhotos,
        isDescriptionDivergenceApproved: false,
        ...(allCleared
          ? {
              productName: '',
              isProductNameApproved: false,
              selectedShoeOption: undefined,
              customShoeText: '',
              isShoeTypeApproved: false,
              descriptionDivergenceWarning: undefined,
              descriptionDivergenceField: undefined,
            }
          : {}),
      };
    });
  };

  const handleRemoveExtraColorPhoto = (index: number) => {
    onChange((prev) => {
      const nextExtra = (prev.extraColorPhotos || []).filter((_, i) => i !== index);
      const allCleared = nextExtra.length === 0 && prev.referencePhotos.length === 0;
      if (allCleared) {
        hasUserManuallyEditedNameRef.current = false;
        setAutoIdentifiedBadge(false);
      }
      return {
        ...prev,
        extraColorPhotos: nextExtra,
        isDescriptionDivergenceApproved: false,
        ...(allCleared
          ? {
              productName: '',
              isProductNameApproved: false,
              selectedShoeOption: undefined,
              customShoeText: '',
              isShoeTypeApproved: false,
              descriptionDivergenceWarning: undefined,
              descriptionDivergenceField: undefined,
            }
          : {}),
      };
    });
  };

  const handleClearAllPhotos = () => {
    hasUserManuallyEditedNameRef.current = false;
    hasUserManuallySelectedInfluencerRef.current = false;
    hasUserManuallySelectedPocketsRef.current = false;
    hasUserManuallySelectedElastaneRef.current = false;
    lastAutoIdentifySignatureRef.current = '';
    setAutoIdentifiedBadge(false);
    setApprovalWarning('');
    onChange((prev) => {
      const modeNow = prev.presentationMode || 'mirror_selfie';
      const clearedState: AnaMariaFormState = {
        ...prev,
        referencePhotos: [],
        extraColorPhotos: [],
        productName: '',
        isProductNameApproved: false,
        isInfluencerPending: false,
        isInfluencerAutoDetected: false,
        hasPockets: null,
        isPocketsAutoDetected: false,
        isPocketsApproved: false,
        hasElastane: null,
        isElastaneAutoDetected: false,
        isElastaneApproved: false,
        selectedShoeOption: undefined,
        customShoeText: '',
        isShoeTypeApproved: false,
        descriptionDivergenceWarning: undefined,
        descriptionDivergenceField: undefined,
        isDescriptionDivergenceApproved: false,
        thematicCategory: undefined,
        isThematicCategoryApproved: false,
        selectedThematicModelIds: undefined,
        useThematicGallery: false,
        ...(prev.selectedModelGalleryId && prev.selectedModelGalleryId.startsWith('thematic_')
          ? {
              selectedModelGalleryId: undefined,
              selectedModelGalleryNumber: undefined,
              selectedModelGalleryUrl: undefined,
              selectedModelGalleryBase64: undefined,
            }
          : {}),
        selectedMasterId:
          !prev.isManualMasterSelection && modeNow !== 'pov'
            ? resolveMasterPromptByProductName('')
            : prev.selectedMasterId,
      };
      return ensureDefaultMaleModel(clearedState);
    });
  };

  /**
   * Seleção automática do gerador de imagem:
   * - OpenAI é o padrão inicial em todos os modos (inclusive Homem e POV, com fallback automático para SeaDream 5.0 Pro caso dê erro).
   * - Se o usuário já escolheu manualmente um gerador (OpenAI ou SeaDream 5.0 Pro), a preferência manual é preservada mesmo ao trocar para Homem ou POV.
   */
  const resolveAutoImageModel = (
    prev: AnaMariaFormState,
    nextMode: AnaMariaPresentationMode | undefined,
    nextInfluencer: AnaMariaFormState['influencer']
  ): AnaMariaFormState['imageModel'] => {
    if (hasUserManuallySelectedImageModelRef.current) {
      return prev.imageModel || 'openai';
    }
    const enteredOpenAiDefaultCase =
      (nextMode === 'pov' && prev.presentationMode !== 'pov') ||
      (nextInfluencer === 'Homem' && prev.influencer !== 'Homem');
    if (enteredOpenAiDefaultCase) return 'openai';
    return prev.imageModel || 'openai';
  };

  const handleSelectInfluencer = (nextInfluencer: AnaMariaFormState['influencer']) => {
    hasUserManuallySelectedInfluencerRef.current = true;
    setApprovalWarning('');
    if (form.isInfluencerPending) {
      if (typeof document !== 'undefined') {
        (document.activeElement as HTMLElement | null)?.blur?.();
      }
      if (isPhotosReady && isProductCodeReady && isProductInfoFilled) {
        isGuidedResolveActiveRef.current = true;
      }
      lastGuidedStepKeyRef.current = null;
    }
    onChange((prev) => {
      const influencerChanged = prev.influencer !== nextInfluencer;
      const nextShoeOption =
        prev.productName.trim().length > 0 && !prev.isShoeTypeApproved
          ? resolveAutoShoeOptionByProductName(
              prev.productName,
              prev.additionalInstructions,
              undefined,
              nextInfluencer
            )
          : prev.selectedShoeOption;
      const nextState: AnaMariaFormState = {
        ...prev,
        influencer: nextInfluencer,
        isInfluencerPending: false,
        isInfluencerAutoDetected: false,
        imageModel: resolveAutoImageModel(prev, prev.presentationMode, nextInfluencer),
        selectedShoeOption: nextShoeOption,
        // Ao trocar Mulher <-> Homem, limpa modelo da galeria anterior para não misturar galeria feminina com masculina
        selectedModelGalleryId: influencerChanged ? undefined : prev.selectedModelGalleryId,
        selectedModelGalleryNumber: influencerChanged ? undefined : prev.selectedModelGalleryNumber,
        selectedModelGalleryUrl: influencerChanged ? undefined : prev.selectedModelGalleryUrl,
        selectedModelGalleryBase64: influencerChanged ? undefined : prev.selectedModelGalleryBase64,
      };
      return syncMaleThematicState(nextState, {
        autoDetectCategory: true,
        resetApproval: influencerChanged && nextInfluencer === 'Homem',
      });
    });
  };

  const handleSelectPresentationMode = (newMode: AnaMariaPresentationMode) => {
    if (newMode === 'pov') {
      POV_SCENARIO_GALLERY_ITEMS.forEach((s) => preloadScenarioUrl(s.fullUrl));
    }
    onChange((prev) => {
      const prevMode = prev.presentationMode || 'mirror_selfie';
      const currentMaster = getMasterPromptById(prev.selectedMasterId);
      const isMasterCompatible = currentMaster.categories.includes(newMode);

      const nextMaster =
        prev.isManualMasterSelection && isMasterCompatible
          ? currentMaster
          : getDefaultMasterForMode(newMode, prev.productName);

      const nextIsManual =
        isMasterCompatible ? Boolean(prev.isManualMasterSelection) : false;

      const wasPov = prevMode === 'pov';
      const willBePov = newMode === 'pov';
      const shouldResetScenario = wasPov !== willBePov;
      const modeChanged = prevMode !== newMode;

      // Ao trocar de modo de apresentação (ex.: Sem Rosto -> Com Rosto UGC),
      // desmarca qualquer modelo da galeria anterior para que o app sorteie
      // randomicamente uma modelo da nova galeria (ou adapte os modelos temáticos masculinos).
      const nextState: AnaMariaFormState = {
        ...prev,
        presentationMode: newMode,
        imageModel: resolveAutoImageModel(prev, newMode, prev.influencer),
        selectedMasterId: nextMaster.id,
        isManualMasterSelection: nextIsManual,
        selectedScenarioId: shouldResetScenario ? undefined : prev.selectedScenarioId,
        selectedScenarioIds: shouldResetScenario ? [] : prev.selectedScenarioIds,
        selectedScenarioNumber: shouldResetScenario ? undefined : prev.selectedScenarioNumber,
        selectedScenarioUrl: shouldResetScenario ? undefined : prev.selectedScenarioUrl,
        selectedScenarioBase64: shouldResetScenario ? undefined : prev.selectedScenarioBase64,
        selectedModelGalleryId: modeChanged ? undefined : prev.selectedModelGalleryId,
        selectedModelGalleryNumber: modeChanged ? undefined : prev.selectedModelGalleryNumber,
        selectedModelGalleryUrl: modeChanged ? undefined : prev.selectedModelGalleryUrl,
        selectedModelGalleryBase64: modeChanged ? undefined : prev.selectedModelGalleryBase64,
      };
      return nextState.influencer === 'Homem'
        ? syncMaleThematicState(nextState, { preserveMultiSelection: true })
        : nextState;
    });
  };

  const handleToggleScenario = (item: AnaMariaScenarioItem) => {
    preloadScenarioUrl(item.fullUrl);
    onChange((prev) => {
      const currentIds =
        prev.selectedScenarioIds && prev.selectedScenarioIds.length > 0
          ? prev.selectedScenarioIds
          : prev.selectedScenarioId
          ? [prev.selectedScenarioId]
          : [];
      const exists = currentIds.includes(item.id);
      const nextIds = exists
        ? currentIds.filter((id) => id !== item.id)
        : [...currentIds, item.id];

      if (nextIds.length === 0) {
        return {
          ...prev,
          selectedScenarioIds: [],
          selectedScenarioId: undefined,
          selectedScenarioNumber: undefined,
          selectedScenarioUrl: undefined,
          selectedScenarioBase64: undefined,
          modelScenarioSource:
            prev.selectedModelGalleryId || prev.selectedModelGalleryNumber
              ? 'model'
              : prev.modelScenarioSource,
        };
      }

      const pool =
        (prev.presentationMode || 'mirror_selfie') === 'pov'
          ? POV_SCENARIO_GALLERY_ITEMS
          : SCENARIO_GALLERY_ITEMS;
      const firstSelected = pool.find((s) => s.id === nextIds[0]) || item;

      return {
        ...prev,
        selectedScenarioIds: nextIds,
        selectedScenarioId: firstSelected.id,
        selectedScenarioNumber: firstSelected.number,
        selectedScenarioUrl: firstSelected.fullUrl,
        selectedScenarioBase64: undefined,
        modelScenarioSource: 'gallery', // Ao selecionar 1+ cenários no Item 8, a chave do Item 10 vai para 'gallery'
      };
    });
  };

  const handleClearScenario = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    onChange((prev) => ({
      ...prev,
      selectedScenarioIds: [],
      selectedScenarioId: undefined,
      selectedScenarioNumber: undefined,
      selectedScenarioUrl: undefined,
      selectedScenarioBase64: undefined,
      modelScenarioSource:
        prev.selectedModelGalleryId || prev.selectedModelGalleryNumber
          ? 'model'
          : prev.modelScenarioSource,
    }));
  };

  const handleSelectMasterPrompt = (item: AnaMariaMasterPromptItem) => {
    if (item.primaryCategory === 'pov' || item.isPov) {
      POV_SCENARIO_GALLERY_ITEMS.forEach((s) => preloadScenarioUrl(s.fullUrl));
    }
    onChange((prev) => {
      const currentMode = prev.presentationMode || 'mirror_selfie';
      const nextMode: AnaMariaPresentationMode = item.isPov
        ? 'pov'
        : currentMode === 'pov'
        ? 'mirror_selfie'
        : currentMode;
      const wasPov = currentMode === 'pov';
      const willBePov = nextMode === 'pov';
      const shouldResetScenario = wasPov !== willBePov;

      return {
        ...prev,
        presentationMode: nextMode,
        imageModel: resolveAutoImageModel(prev, nextMode, prev.influencer),
        selectedMasterId: item.id,
        isManualMasterSelection: true,
        selectedScenarioId: shouldResetScenario ? undefined : prev.selectedScenarioId,
        selectedScenarioIds: shouldResetScenario ? [] : prev.selectedScenarioIds,
        selectedScenarioNumber: shouldResetScenario ? undefined : prev.selectedScenarioNumber,
        selectedScenarioUrl: shouldResetScenario ? undefined : prev.selectedScenarioUrl,
        selectedScenarioBase64: shouldResetScenario ? undefined : prev.selectedScenarioBase64,
      };
    });
  };

  const extraColorPhotos = form.extraColorPhotos || [];
  const totalProductPhotos = form.referencePhotos.length + extraColorPhotos.length;

  const productInfoAnalysis = analyzeAnaMariaProductInfo(form.productInfo, form.fabricType);
  const divWarningText = (form.descriptionDivergenceWarning || '').trim();
  const hasActiveDivergence = Boolean(divWarningText.length > 0);
  const divField = form.descriptionDivergenceField || 'productInfo';
  const isDivergenceResolved = !hasActiveDivergence || Boolean(form.isDescriptionDivergenceApproved);
  const hasInfoDivergencePending =
    hasActiveDivergence &&
    !form.isDescriptionDivergenceApproved &&
    (divField === 'productInfo' || divField === 'both');
  const hasNameDivergencePending =
    hasActiveDivergence &&
    !form.isDescriptionDivergenceApproved &&
    (divField === 'productName' || divField === 'both');

  const isPhotosReady = totalProductPhotos > 0;
  const extractedProductCode = (
    form.productCode || extractTikTokProductCode(form.productLink)
  ).trim();
  const isProductCodeReady = Boolean(extractedProductCode.length > 0);
  const isProductInfoFilled = Boolean(form.productInfo && form.productInfo.trim().length > 0);
  const isProductInfoReady = isProductInfoFilled && !hasInfoDivergencePending;
  const isNameReady = Boolean(
    form.productName.trim().length > 0 && form.isProductNameApproved && !hasNameDivergencePending
  );
  const isFabricReady = Boolean(
    form.fabricType && form.fabricType.trim().length > 0 && form.isFabricTypeApproved
  );
  const isPocketsReady = Boolean(
    (form.hasPockets === true || form.hasPockets === false) && form.isPocketsApproved
  );
  const isElastaneReady = Boolean(
    (form.hasElastane === true || form.hasElastane === false) && form.isElastaneApproved
  );
  const isShoeReady = Boolean(
    form.selectedShoeOption &&
      form.isShoeTypeApproved &&
      (form.selectedShoeOption !== 'outro' ||
        Boolean(form.customShoeText && form.customShoeText.trim().length > 0))
  );
  const isInfluencerReady = !form.isInfluencerPending;
  const isThematicActive =
    form.influencer === 'Homem' && activeMode !== 'pov' && Boolean(form.useThematicGallery);
  const isThematicReady = true;
  const selectedScenarioIdsList =
    form.selectedScenarioIds && form.selectedScenarioIds.length > 0
      ? form.selectedScenarioIds.filter((id) => activeScenarioList.some((s) => s.id === id))
      : form.selectedScenarioId && activeScenarioList.some((s) => s.id === form.selectedScenarioId)
      ? [form.selectedScenarioId]
      : [];

  const activeThematicCategory: AnaMariaThematicCategory =
    form.thematicCategory || detectMaleThematicCategory(form.productName, form.productInfo);
  const { items: activeThematicItems, usingFallbackSemRosto: thematicUsingFallbackSemRosto } =
    getThematicGalleryItems(activeThematicCategory, activeMode);
  const effectiveSelectedThematicIds = (() => {
    const valid = (form.selectedThematicModelIds || []).filter((id) =>
      activeThematicItems.some((it) => it.id === id)
    );
    if (valid.length > 0) return valid;
    const matched =
      findMatchingThematicModel(
        activeThematicItems,
        form.bodyType || 'normal',
        form.ageGroup || 'adulto',
        form.skinTone || 'branco'
      ) || activeThematicItems[0];
    return matched ? [matched.id] : [];
  })();

  const hasPendingApprovals =
    !isPhotosReady ||
    !isProductCodeReady ||
    !isProductInfoReady ||
    !isInfluencerReady ||
    !isNameReady ||
    !isFabricReady ||
    !isPocketsReady ||
    !isElastaneReady ||
    !isShoeReady ||
    !isThematicReady ||
    !isDivergenceResolved;

  const canSubmit =
    !hasPendingApprovals &&
    !isProcessing &&
    !isUploading &&
    !isRecordingMic &&
    !isRecordingShoeMic;

  const getTopmostPendingStep = () => {
    if (!isPhotosReady) {
      return {
        key: 'photos' as const,
        warning:
          'Por favor, anexe ao menos 1 foto do produto no Item 1 acima antes de gerar o vídeo.',
        getTargetElement: () => photosSectionRef.current as HTMLElement | null,
      };
    }
    if (!isProductCodeReady) {
      return {
        key: 'productCode' as const,
        warning:
          'Cole o Link do Produto (com /view/product/...) no campo obrigatório "Link do Produto" para extrair o Código do Produto!',
        getTargetElement: () => productCodeSectionRef.current as HTMLElement | null,
      };
    }
    if (!isProductInfoReady) {
      return {
        key: 'productInfo' as const,
        warning: !isProductInfoFilled
          ? 'Preencha o campo obrigatório "Informações do Produto" (tecido ou texto do produto) para liberar o botão Gerar Vídeo!'
          : `Divergência destacada em amarelo em "Informações do Produto": ${divWarningText} — Edite o texto ou toque em APROVAR.`,
        getTargetElement: () =>
          (productInfoDivergenceApproveBtnRef.current ||
            productInfoSectionRef.current) as HTMLElement | null,
      };
    }
    if (!isInfluencerReady) {
      return {
        key: 'influencer' as const,
        warning:
          'Não foi possível identificar automaticamente se a peça é masculina ou feminina. Selecione Mulher ou Homem no Item 3 (Influenciador / Modelo)!',
        getTargetElement: () => influencerSectionRef.current as HTMLElement | null,
      };
    }
    if (!isNameReady) {
      return {
        key: 'productName' as const,
        warning: hasNameDivergencePending
          ? `Divergência destacada em amarelo em "Nome da Peça": ${divWarningText} — Edite o nome ou toque em APROVAR.`
          : 'Você precisa tocar no botão APROVAR (ou preencher/editar ativamente) o Nome da Peça para liberar o botão Gerar Vídeo!',
        getTargetElement: () =>
          (productNameApproveBtnRef.current ||
            productNameDivergenceApproveBtnRef.current ||
            productNameSectionRef.current) as HTMLElement | null,
      };
    }
    if (!isFabricReady) {
      return {
        key: 'fabricType' as const,
        warning:
          form.fabricType && form.fabricType.trim().length > 0
            ? 'Você precisa tocar no botão APROVAR (ou editar ativamente) o Tipo de Tecido para liberar o botão Gerar Vídeo!'
            : 'Preencha e aprove o campo "Tipo de Tecido" para liberar o botão Gerar Vídeo!',
        getTargetElement: () =>
          (fabricApproveBtnRef.current || fabricTypeSectionRef.current) as HTMLElement | null,
      };
    }
    if (!isPocketsReady) {
      return {
        key: 'pockets' as const,
        warning:
          form.hasPockets === true || form.hasPockets === false
            ? 'Toque no botão APROVAR em "Bolsos da Peça" (ou escolha Com Bolsos / Sem Bolsos) para liberar o botão Gerar Vídeo!'
            : 'Selecione "Com Bolsos" ou "Sem Bolsos" para confirmar a peça e liberar o botão Gerar Vídeo!',
        getTargetElement: () =>
          (pocketsApproveBtnRef.current || pocketsSectionRef.current) as HTMLElement | null,
      };
    }
    if (!isElastaneReady) {
      return {
        key: 'elastane' as const,
        warning:
          form.hasElastane === true || form.hasElastane === false
            ? 'Toque no botão APROVAR em "Elastano" (ou escolha Com Elastano / Sem Elastano) para liberar o botão Gerar Vídeo!'
            : 'Selecione "Com Elastano" ou "Sem Elastano" para confirmar se a peça estica e liberar o botão Gerar Vídeo!',
        getTargetElement: () =>
          (elastaneApproveBtnRef.current || elastaneSectionRef.current) as HTMLElement | null,
      };
    }
    if (!isShoeReady) {
      return {
        key: 'shoe' as const,
        warning:
          form.selectedShoeOption === 'outro'
            ? 'Digite ou dite o tipo de calçado no campo "Outro" (ou escolha um dos botões de calçado) para liberar o botão Gerar Vídeo!'
            : 'Você precisa tocar no botão APROVAR no Tipo de Calçado (ou escolher um dos botões de calçado) para liberar o botão Gerar Vídeo!',
        getTargetElement: () =>
          (shoeApproveBtnRef.current || shoeSectionRef.current) as HTMLElement | null,
      };
    }
    if (!isThematicReady) {
      return {
        key: 'thematic' as const,
        warning:
          'Confirme o Cenário Temático Masculino (toque em APROVAR ou escolha a categoria e modelos desejados)!',
        getTargetElement: () =>
          (thematicApproveBtnRef.current || thematicSectionRef.current) as HTMLElement | null,
      };
    }
    if (!isDivergenceResolved) {
      return {
        key: 'divergence' as const,
        warning: `Divergência destacada em amarelo: ${divWarningText} — Edite o texto ou toque em APROVAR.`,
        getTargetElement: () =>
          (productInfoDivergenceApproveBtnRef.current ||
            productNameDivergenceApproveBtnRef.current ||
            productInfoSectionRef.current) as HTMLElement | null,
      };
    }
    return null;
  };

  /**
   * Garante que qualquer clique em um botão APROVAR (seja após tocar em RESOLVER PENDÊNCIAS
   * ou diretamente nos cartões de aprovação) remova o foco de inputs/textareas anteriores e
   * dispare a rolagem guiada para a próxima pendência e, ao final, 1 única vez para GERAR VÍDEO.
   */
  const prepareGuidedAdvanceOnApprove = () => {
    if (typeof document !== 'undefined') {
      (document.activeElement as HTMLElement | null)?.blur?.();
    }
    if (isPhotosReady && isProductCodeReady && isProductInfoFilled) {
      isGuidedResolveActiveRef.current = true;
    }
    lastGuidedStepKeyRef.current = null;
    setApprovalWarning('');
  };

  useEffect(() => {
    if (isProcessing) {
      isGuidedResolveActiveRef.current = false;
      lastGuidedStepKeyRef.current = null;
      return;
    }
    if (!isGuidedResolveActiveRef.current) return;

    const activeTag =
      typeof document !== 'undefined' ? document.activeElement?.tagName : '';
    const isTypingInTextField = activeTag === 'INPUT' || activeTag === 'TEXTAREA';

    if (hasPendingApprovals) {
      const nextStep = getTopmostPendingStep();
      if (!nextStep) return;

      // Não interrompe a digitação enquanto o usuário está preenchendo um campo de texto ainda pendente
      if (
        isTypingInTextField &&
        (nextStep.key === 'productCode' ||
          (nextStep.key === 'productInfo' && !isProductInfoFilled) ||
          (nextStep.key === 'productName' && form.productName.trim().length === 0) ||
          (nextStep.key === 'fabricType' && !(form.fabricType && form.fabricType.trim().length > 0)) ||
          (nextStep.key === 'shoe' && form.selectedShoeOption === 'outro'))
      ) {
        return;
      }

      if (nextStep.key !== lastGuidedStepKeyRef.current) {
        lastGuidedStepKeyRef.current = nextStep.key;
        setScrollFocusField(nextStep.key);
        setApprovalWarning('');
        if (nextStep.key === 'thematic') {
          setIsThematicGalleryExpanded(true);
        }
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            window.setTimeout(() => {
              scrollSmoothlyToCenter(nextStep.getTargetElement());
            }, 50);
          });
        });
      }
      return;
    }

    if (!canSubmit) return;

    // Consome o fluxo guiado 1 única vez e rola até o botão GERAR VÍDEO (nunca entra em loop se editar algo depois)
    isGuidedResolveActiveRef.current = false;
    lastGuidedStepKeyRef.current = null;
    setScrollFocusField(null);
    setApprovalWarning('');
    setScrollHighlightGenerate(true);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        window.setTimeout(() => {
          const targetEl = generateButtonRef.current || actionButtonSectionRef.current;
          if (targetEl) {
            scrollSmoothlyToCenter(targetEl);
          }
        }, 60);
      });
    });
  }, [
    isPhotosReady,
    isProductCodeReady,
    isProductInfoReady,
    isProductInfoFilled,
    isInfluencerReady,
    isNameReady,
    isFabricReady,
    isPocketsReady,
    isElastaneReady,
    isShoeReady,
    isThematicReady,
    isDivergenceResolved,
    hasPendingApprovals,
    canSubmit,
    isProcessing,
  ]);
  const isInstructionsFilled = Boolean(
    form.additionalInstructions && form.additionalInstructions.trim().length > 0
  );

  // ─── PALETA DE CORES POR TEMA (FOGO vs AMETISTA) ───
  // Botões pré-selecionados (Itens 3, 4, 6, 7 e Modo de Apresentação) ficam discretos (fundo escuro com borda sutil)
  // para não ofuscar o visual, reservando o destaque vibrante para os Itens 8 e 9.
  const sectionCardClass = isAmetista
    ? 'rounded-2xl border border-purple-500/35 bg-[#140d21]/95 backdrop-blur-sm shadow-[0_4px_24px_rgba(124,58,237,0.12)]'
    : 'rounded-2xl border border-orange-500/25 bg-[#111113]/95 backdrop-blur-sm shadow-xl';

  // Destaque azul idêntico ao copiar prompt quando o usuário aprova ou seleciona ativamente Nome da Peça / Tipo de Calçado
  const copiedBlueSectionClass =
    'rounded-2xl border border-sky-400/75 bg-[#0c223b]/95 backdrop-blur-sm shadow-[0_0_25px_rgba(56,189,248,0.2)] transition-all duration-300';

  // Destaque em amarelo quando há divergência entre foto e descrição ou aprovação pendente no campo
  const divergenceYellowSectionClass =
    'rounded-2xl border-2 border-amber-400/90 bg-amber-950/35 backdrop-blur-sm shadow-[0_0_26px_rgba(251,191,36,0.28)] transition-all duration-300';

  const pendingYellowSectionClass =
    'rounded-2xl border-2 border-amber-400/65 bg-amber-950/20 backdrop-blur-sm shadow-[0_0_18px_rgba(251,191,36,0.16)] transition-all duration-300';

  const activeOptionButtonClass = isAmetista
    ? 'bg-[#221538] border-purple-400/60 text-white shadow-sm ring-1 ring-purple-400/25 font-bold'
    : 'bg-zinc-800/95 border-orange-500/50 text-white shadow-sm ring-1 ring-orange-500/20 font-bold';

  const inactiveOptionButtonClass = isAmetista
    ? 'bg-[#0e0817]/90 border-purple-500/20 text-zinc-400 hover:text-zinc-200 hover:border-purple-400/40'
    : 'bg-zinc-900/80 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700';

  const checkIconColorClass = isAmetista ? 'text-[#d4ff59]' : 'text-orange-400';
  const sectionIconColorClass = isAmetista ? 'text-[#d4ff59]' : 'text-orange-400';

  return (
    <div className="space-y-5 max-w-5xl mx-auto pb-12 animate-fade-in">
      {/* ─── TOPO COMPACTO COM BOTÃO DE HISTÓRICO NO CANTO ─── */}
      {onOpenHistory && (
        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onOpenHistory}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-sm ${
              isAmetista
                ? 'bg-[#170f26] hover:bg-[#221638] border border-purple-500/35 hover:border-purple-400 text-purple-200 hover:text-white'
                : 'bg-zinc-900/95 hover:bg-zinc-800 border border-zinc-700/80 hover:border-orange-500/45 text-zinc-300 hover:text-white'
            }`}
          >
            <History className={`w-4 h-4 ${sectionIconColorClass}`} />
            <span>Histórico de Gerações</span>
          </button>
        </div>
      )}

      {/* ─── BOTÃO DE AVANÇAR PARA A PÁGINA DE RESULTADOS ─── */}
      {hasExistingResult && onGoToResults && (
        <div
          className={`flex items-center justify-between p-3.5 sm:p-4 rounded-2xl shadow-lg animate-fade-in border ${
            isAmetista
              ? 'bg-[#1e1233]/90 border-purple-400/45'
              : 'bg-amber-500/10 border-amber-500/40'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Sparkles className={`w-4 h-4 shrink-0 ${isAmetista ? 'text-[#d4ff59]' : 'text-amber-400'}`} />
            <span className={`text-xs font-bold ${isAmetista ? 'text-purple-100' : 'text-amber-200'}`}>
              Você já possui uma imagem gerada neste modo.
            </span>
          </div>
          <button
            type="button"
            onClick={onGoToResults}
            className={`px-4 py-2 rounded-xl text-zinc-950 text-xs font-black flex items-center gap-2 transition-all cursor-pointer shadow-md ${
              isAmetista
                ? 'bg-[#d4ff59] hover:bg-[#e2ff85] shadow-lime-950/40'
                : 'bg-amber-400 hover:bg-amber-300 shadow-amber-950/40'
            }`}
          >
            <span>Avançar para a página com a imagem gerada</span>
            <ArrowRight className="w-4 h-4 text-zinc-950 stroke-[3]" />
          </button>
        </div>
      )}

      {/* ─── CARD 1: FOTOS DE REFERÊNCIA DO PRODUTO (ATÉ 10 FOTOS) ─── */}
      <div
        ref={photosSectionRef}
        className={`${sectionCardClass} ${
          scrollFocusField === 'photos' ? 'ring-2 ring-amber-300 ring-offset-2 ring-offset-zinc-950' : ''
        } p-5 sm:p-6 space-y-4`}
      >
        <div className={`flex flex-wrap items-center justify-between gap-2 border-b pb-3 ${isAmetista ? 'border-purple-500/20' : 'border-zinc-800/80'}`}>
          <div className="flex items-center gap-2.5">
            <ImageIcon className={`w-5 h-5 ${sectionIconColorClass}`} />
            <div>
              <h2 className="text-sm font-bold text-white uppercase tracking-wide">
                1. Fotos de Referência da Peça
              </h2>
              <p className="text-[11px] text-zinc-400">
                Use o campo <strong className="text-zinc-200">1A</strong> para ângulos da <strong className="text-zinc-200">mesma cor</strong> (1 imagem) ou o campo <strong className="text-sky-300">1B</strong> para gerar <strong className="text-sky-300">várias cores</strong> do produto.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                totalProductPhotos > 0
                  ? isAmetista
                    ? 'bg-purple-500/20 text-[#d4ff59] border-purple-400/40'
                    : 'bg-orange-500/20 text-amber-300 border-orange-500/40'
                  : 'bg-zinc-900 text-zinc-400 border-zinc-800'
              }`}
            >
              {totalProductPhotos} foto{totalProductPhotos === 1 ? '' : 's'}
            </span>
            {totalProductPhotos > 0 && (
              <button
                type="button"
                onClick={handleClearAllPhotos}
                className="px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 flex items-center gap-1 transition-all cursor-pointer"
              >
                <Trash2 className="w-3 h-3 text-rose-400" />
                <span>Limpar</span>
              </button>
            )}
          </div>
        </div>

        {/* Inputs ocultos para os 2 campos */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files) handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <input
          ref={extraFileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files) handleExtraColorFiles(e.target.files);
            e.target.value = '';
          }}
        />

        {/* Grid de 2 Campos Explícitos: Campo 1 (Mesma Cor / Ângulos) + Campo 2 (Cores Diferentes) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* CAMPO 1: MESMA COR / MÚLTIPLOS ÂNGULOS */}
          <div className="space-y-3 p-3.5 rounded-xl border border-zinc-800/80 bg-[#0b0713]/60">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-extrabold text-white uppercase tracking-wide">
                  1A. Mesma Cor (Vários Ângulos / Detalhes)
                </p>
                <p className="text-[11px] text-zinc-400">
                  Para várias fotos da <strong className="text-zinc-200">mesma cor</strong> (frente, costas, detalhes). Gera 1 imagem única (não habilita &quot;Gerar em nova cor&quot;).
                </p>
              </div>
              <span className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-[11px] font-bold text-zinc-300 shrink-0">
                {form.referencePhotos.length}/{MAX_SAME_COLOR_PHOTOS}
              </span>
            </div>

            {form.referencePhotos.length < MAX_SAME_COLOR_PHOTOS && (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  if (e.dataTransfer.files) handleFiles(e.dataTransfer.files);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-all ${
                  isDragging
                    ? isAmetista
                      ? 'border-[#d4ff59] bg-purple-500/15'
                      : 'border-amber-400 bg-orange-500/10'
                    : isAmetista
                    ? 'border-purple-500/30 hover:border-purple-400/60 hover:bg-[#1b112c]/60 bg-[#0e0817]/50'
                    : 'border-zinc-800 hover:border-orange-500/50 hover:bg-zinc-900/60 bg-zinc-900/30'
                }`}
              >
                <div className="flex flex-col items-center gap-1.5">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
                      isAmetista
                        ? 'bg-purple-500/15 border-purple-400/40 text-[#d4ff59]'
                        : 'bg-orange-500/15 border-orange-500/40 text-orange-400'
                    }`}
                  >
                    <Upload className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-bold text-zinc-200">
                    Adicionar fotos na mesma cor (ângulos)
                  </p>
                  <p className="text-[11px] text-zinc-500">PNG, JPG ou WEBP</p>
                </div>
              </div>
            )}

            {form.referencePhotos.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 pt-1">
                {form.referencePhotos.map((photo, index) => (
                  <div
                    key={index}
                    className={`relative group rounded-xl overflow-hidden border bg-zinc-900 aspect-[9/16] max-h-40 flex items-center justify-center ${
                      isAmetista ? 'border-purple-400/40' : 'border-orange-500/40'
                    }`}
                  >
                    <img
                      src={photo}
                      alt={`Ângulo ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-1.5">
                      <div className="flex justify-between items-center">
                        <span className="px-1.5 py-0.5 rounded bg-zinc-900/90 text-white text-[10px] font-bold">
                          #{index + 1}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemovePhoto(index);
                          }}
                          className="w-5 h-5 rounded-full bg-rose-600/90 hover:bg-rose-500 text-white flex items-center justify-center transition-all cursor-pointer"
                          title="Remover foto"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                      {index === 0 && (
                        <span
                          className={`px-1 py-0.5 rounded text-zinc-950 text-[9px] font-black uppercase text-center ${
                            isAmetista ? 'bg-[#d4ff59]' : 'bg-orange-500'
                          }`}
                        >
                          Principal
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* CAMPO 2: CORES DIFERENTES (PARA "GERAR EM NOVA COR") */}
          <div className="space-y-3 p-3.5 rounded-xl border border-sky-500/30 bg-sky-950/15">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-extrabold text-sky-300 uppercase tracking-wide flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-sky-400" />
                  <span>1B. Várias Cores do Produto</span>
                </p>
                <p className="text-[11px] text-zinc-400">
                  Anexe aqui as fotos das <strong className="text-sky-200">várias cores</strong> do produto que deseja gerar (cada foto aqui = 1 cor).
                </p>
              </div>
              <span className="px-2 py-0.5 rounded bg-sky-950/60 border border-sky-500/35 text-[11px] font-bold text-sky-200 shrink-0">
                {extraColorPhotos.length}/{MAX_EXTRA_COLOR_PHOTOS}
              </span>
            </div>

            {extraColorPhotos.length < MAX_EXTRA_COLOR_PHOTOS && (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingExtra(true);
                }}
                onDragLeave={() => setIsDraggingExtra(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingExtra(false);
                  if (e.dataTransfer.files) handleExtraColorFiles(e.dataTransfer.files);
                }}
                onClick={() => extraFileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-all ${
                  isDraggingExtra
                    ? 'border-sky-400 bg-sky-500/15'
                    : 'border-sky-500/35 hover:border-sky-400/70 hover:bg-sky-950/35 bg-[#09121e]/50'
                }`}
              >
                <div className="flex flex-col items-center gap-1.5">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center border bg-sky-500/15 border-sky-400/40 text-sky-300">
                    <Palette className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-bold text-sky-100">
                    Adicionar fotos em outras cores da peça
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    Ex.: preto, rosa, verde, branco (pode usar só este campo se quiser)
                  </p>
                </div>
              </div>
            )}

            {extraColorPhotos.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 pt-1">
                {extraColorPhotos.map((photo, index) => {
                  const colorNum = form.referencePhotos.length > 0 ? index + 2 : index + 1;
                  return (
                    <div
                      key={index}
                      className="relative group rounded-xl overflow-hidden border border-sky-400/45 bg-zinc-900 aspect-[9/16] max-h-40 flex items-center justify-center"
                    >
                      <img
                        src={photo}
                        alt={`Cor ${colorNum}`}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-sky-600/95 text-white text-[9px] font-black uppercase shadow">
                        Cor {colorNum}
                      </span>
                      <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex justify-end p-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveExtraColorPhoto(index);
                          }}
                          className="w-5 h-5 rounded-full bg-rose-600/90 hover:bg-rose-500 text-white flex items-center justify-center transition-all cursor-pointer"
                          title="Remover cor"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* OPÇÕES DE GERAÇÃO EM VÁRIAS CORES (APARECE AUTOMATICAMENTE AO ANEXAR EM 1B) */}
        {extraColorPhotos.length > 0 && (
          <div className="p-4 rounded-xl border border-sky-500/40 bg-gradient-to-br from-sky-950/35 to-[#0b1322]/90 space-y-3 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-500/20 pb-2">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-sky-400" />
                <span className="text-xs font-black text-sky-200 uppercase tracking-wide">
                  Configurações das Várias Cores ({(form.referencePhotos.length > 0 ? 1 : 0) + extraColorPhotos.length} cor{((form.referencePhotos.length > 0 ? 1 : 0) + extraColorPhotos.length) === 1 ? '' : 'es'})
                </span>
              </div>
              <span className="text-[10px] text-sky-300/80 font-semibold">
                Padrão: Não nas 3 opções (gera todas as cores de uma vez com modelos e cenários variados)
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                {
                  key: 'sameModelForAllColors' as const,
                  label: 'Gerar todas as cores com a mesma modelo',
                  yesHint: 'Sim: mesma modelo em todas as cores',
                  noHint: 'Não: cada cor em uma modelo diferente',
                },
                {
                  key: 'sameScenarioForAllColors' as const,
                  label: 'Gerar todas as cores com o mesmo cenário',
                  yesHint: 'Sim: todas as cores no mesmo cenário',
                  noHint: 'Não: novo cenário da galeria a cada cor',
                },
                {
                  key: 'generateOneColorAtATime' as const,
                  label: 'Gerar em uma cor por vez',
                  yesHint: 'Sim: gera a 1ª cor e aguarda os botões',
                  noHint: 'Não: gera todas as cores de uma vez',
                },
              ].map((opt) => {
                const isYes = Boolean(form[opt.key]);
                return (
                  <div
                    key={opt.key}
                    className="p-3 rounded-xl border border-sky-500/25 bg-[#090f1c]/90 flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <p className="text-xs font-bold text-white leading-snug">{opt.label}:</p>
                      <p className="text-[10px] text-zinc-400 mt-0.5">
                        {isYes ? opt.yesHint : opt.noHint}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onChange((prev) => ({ ...prev, [opt.key]: true }))}
                        className={`py-1.5 px-3 rounded-lg text-xs font-black border transition-all cursor-pointer ${
                          isYes
                            ? 'bg-sky-600 border-sky-400 text-white shadow-sm'
                            : 'bg-zinc-900/80 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                        }`}
                      >
                        Sim
                      </button>
                      <button
                        type="button"
                        onClick={() => onChange((prev) => ({ ...prev, [opt.key]: false }))}
                        className={`py-1.5 px-3 rounded-lg text-xs font-black border transition-all cursor-pointer ${
                          !isYes
                            ? 'bg-sky-600 border-sky-400 text-white shadow-sm'
                            : 'bg-zinc-900/80 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                        }`}
                      >
                        Não
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* ─── MODO ECLÉTICO (SIM POR PADRÃO) LOGO APÓS CONFIGURAÇÕES DAS VÁRIAS CORES ─── */}
            <div className="pt-2 border-t border-sky-500/20">
              {(() => {
                const isEclecticYes = form.eclecticMode !== false;
                return (
                  <div className="p-3.5 rounded-xl border border-sky-400/35 bg-[#090f1c]/95 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-black text-sky-300 uppercase tracking-wider">
                        MODO ECLÉTICO:
                      </p>
                      <p className="text-[11px] text-zinc-300 mt-0.5 leading-relaxed">
                        {isEclecticYes
                          ? 'Sim (Padrão): prioriza de forma randômica as modelos 13, 01, 27, 25, 22, 18, 10, 15, 14 e 12 conforme a quantidade de cores adicionadas (1 de cada cor).'
                          : 'Não: funciona da forma normal sem priorizar a lista eclética.'}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-2 shrink-0 min-w-[180px]">
                      <button
                        type="button"
                        onClick={() => onChange((prev) => ({ ...prev, eclecticMode: true }))}
                        className={`py-2 px-4 rounded-lg text-xs font-black border transition-all cursor-pointer ${
                          isEclecticYes
                            ? 'bg-sky-600 border-sky-400 text-white shadow-sm'
                            : 'bg-zinc-900/80 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                        }`}
                      >
                        Sim
                      </button>
                      <button
                        type="button"
                        onClick={() => onChange((prev) => ({ ...prev, eclecticMode: false }))}
                        className={`py-2 px-4 rounded-lg text-xs font-black border transition-all cursor-pointer ${
                          !isEclecticYes
                            ? 'bg-sky-600 border-sky-400 text-white shadow-sm'
                            : 'bg-zinc-900/80 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                        }`}
                      >
                        Não
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {totalProductPhotos === 0 && (
          <div
            className={`p-3 rounded-xl text-xs flex items-center gap-2 border ${
              isAmetista
                ? 'bg-purple-500/10 border-purple-500/30 text-purple-200'
                : 'bg-orange-500/10 border-orange-500/30 text-amber-200'
            }`}
          >
            <AlertCircle className={`w-4 h-4 shrink-0 ${sectionIconColorClass}`} />
            <span>Por favor, anexe ao menos 1 foto da peça para prosseguir com a geração.</span>
          </div>
        )}
      </div>

      {/* ─── CARD: LINK DO PRODUTO (OBRIGATÓRIO) + LINK DO VÍDEO DO PRODUTO (OPCIONAL) ─── */}
      <div
        ref={productCodeSectionRef}
        className={`${
          isProductCodeReady ? copiedBlueSectionClass : sectionCardClass
        } ${
          scrollFocusField === 'productCode' ? 'ring-2 ring-amber-300 ring-offset-2 ring-offset-zinc-950' : ''
        } p-5 sm:p-6 space-y-4`}
      >
        {/* Campo 1: Link do Produto (Obrigatório) */}
        <div className="space-y-2.5">
          <div
            className={`flex flex-wrap items-center justify-between gap-2 border-b pb-2.5 ${
              isProductCodeReady
                ? 'border-sky-400/30'
                : isAmetista
                ? 'border-purple-500/20'
                : 'border-zinc-800/80'
            }`}
          >
            <div className="flex items-center gap-2">
              <Link2
                className={`w-4 h-4 ${
                  isProductCodeReady ? 'text-sky-300' : sectionIconColorClass
                }`}
              />
              <h2 className="text-sm font-bold text-white uppercase tracking-wide">
                Link do Produto
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-rose-500/20 text-rose-300 border border-rose-500/40">
                Obrigatório
              </span>
            </div>

            <div className="flex items-center gap-2">
              {isProductCodeReady && (
                <span className="px-3 py-1 rounded-xl bg-sky-500/25 border border-sky-300/60 text-sky-200 font-black text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-sky-300" />
                  <span>Código: {extractedProductCode}</span>
                </span>
              )}
              {(form.productLink || form.productCode) && (
                <button
                  type="button"
                  onClick={() => {
                    setApprovalWarning('');
                    onChange((prev) => ({
                      ...prev,
                      productLink: '',
                      productCode: '',
                    }));
                  }}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-700/80 transition-colors cursor-pointer"
                  title="Limpar Link do Produto"
                >
                  Limpar
                </button>
              )}
            </div>
          </div>

          <p className="text-xs text-zinc-400 leading-relaxed">
            Cole aqui o link de compartilhamento do produto no TikTok Shop. O app extrai automaticamente apenas o <strong className="text-zinc-200">Código do Produto</strong> (o mesmo código vale para todas as cores).
          </p>

          <input
            type="text"
            value={form.productLink || ''}
            onChange={(e) => {
              const raw = e.target.value;
              const code = extractTikTokProductCode(raw);
              setApprovalWarning('');
              if (code && (isGuidedResolveActiveRef.current || (isPhotosReady && isProductInfoFilled))) {
                const inputEl = e.currentTarget;
                isGuidedResolveActiveRef.current = true;
                lastGuidedStepKeyRef.current = null;
                window.setTimeout(() => {
                  inputEl?.blur?.();
                }, 80);
              }
              onChange((prev) => ({
                ...prev,
                productLink: raw,
                productCode: code,
              }));
            }}
            placeholder="https://www.tiktok.com/view/product/1738033535848712115?_d=..."
            className={`w-full px-4 py-2.5 rounded-xl text-white placeholder-zinc-500 text-sm focus:outline-none transition-colors ${
              isProductCodeReady
                ? 'bg-[#081729]/90 border border-sky-400/60 focus:border-sky-300'
                : isAmetista
                ? 'bg-[#0e0817]/90 border border-purple-400/30 focus:border-[#d4ff59]'
                : 'bg-zinc-900/90 border border-zinc-700/80 focus:border-orange-500'
            }`}
          />

          {form.productLink && form.productLink.trim().length > 0 && !isProductCodeReady && (
            <p className="text-xs text-amber-300 font-semibold flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Não encontramos o código após /view/product/ nesse link. Cole o link completo do produto ou o código numérico.</span>
            </p>
          )}
        </div>

        {/* Campo 2: Link do Vídeo do Produto (Opcional) */}
        <div
          className={`space-y-2.5 pt-3 border-t ${
            isAmetista ? 'border-purple-500/20' : 'border-zinc-800/80'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Video className={`w-4 h-4 ${sectionIconColorClass}`} />
              <h3 className="text-xs sm:text-sm font-bold text-white uppercase tracking-wide">
                Link do Vídeo do Produto
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-zinc-800 text-zinc-300 border border-zinc-700">
                Opcional
              </span>
            </div>

            {form.productVideoUrl && form.productVideoUrl.trim().length > 0 && (
              <button
                type="button"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    productVideoUrl: '',
                  }))
                }
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-700/80 transition-colors cursor-pointer"
                title="Limpar Link do Vídeo"
              >
                Limpar
              </button>
            )}
          </div>

          <input
            type="url"
            value={form.productVideoUrl || ''}
            onChange={(e) => {
              const val = e.target.value;
              onChange((prev) => ({
                ...prev,
                productVideoUrl: val,
              }));
            }}
            placeholder="https://www.tiktok.com/@usuario/video/7699747241585626389"
            className={`w-full px-4 py-2.5 rounded-xl text-white placeholder-zinc-500 text-sm focus:outline-none transition-colors ${
              isAmetista
                ? 'bg-[#0e0817]/90 border border-purple-400/30 focus:border-[#d4ff59]'
                : 'bg-zinc-900/90 border border-zinc-700/80 focus:border-orange-500'
            }`}
          />
        </div>
      </div>

      {/* ─── CARD: INFORMAÇÕES DO PRODUTO (OBRIGATÓRIO — TECIDO OU DESCRIÇÃO COMPLETA) ─── */}
      <div
        ref={productInfoSectionRef}
        className={`${
          hasInfoDivergencePending
            ? divergenceYellowSectionClass
            : isProductInfoReady
            ? copiedBlueSectionClass
            : sectionCardClass
        } ${
          scrollFocusField === 'productInfo' ? 'ring-2 ring-amber-300 ring-offset-2 ring-offset-zinc-950' : ''
        } p-5 sm:p-6 space-y-3`}
      >
        <div
          className={`flex flex-wrap items-center justify-between gap-2 border-b pb-2.5 ${
            hasInfoDivergencePending
              ? 'border-amber-400/50'
              : isProductInfoReady
              ? 'border-sky-400/30'
              : isAmetista
              ? 'border-purple-500/20'
              : 'border-zinc-800/80'
          }`}
        >
          <div className="flex items-center gap-2">
            <FileText
              className={`w-4 h-4 ${
                hasInfoDivergencePending
                  ? 'text-amber-300'
                  : isProductInfoReady
                  ? 'text-sky-300'
                  : sectionIconColorClass
              }`}
            />
            <h2 className="text-sm font-bold text-white uppercase tracking-wide">
              Informações do Produto
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-rose-500/20 text-rose-300 border border-rose-500/40">
              Obrigatório
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isCheckingDivergence && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-zinc-800 text-zinc-300 border border-zinc-700 flex items-center gap-1.5">
                <RefreshCw className="w-3 h-3 animate-spin text-amber-300" />
                <span>Conferindo foto vs descrição...</span>
              </span>
            )}
            {hasInfoDivergencePending && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-400/20 text-amber-200 border border-amber-400/60 flex items-center gap-1 animate-pulse">
                <AlertCircle className="w-3.5 h-3.5 text-amber-300" />
                <span>Divergência detectada — Clique em APROVAR</span>
              </span>
            )}
            {(productInfoAnalysis.detectedFabrics.length > 0 || Boolean(form.fabricType?.trim())) && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                <span>Tecido: {form.fabricType?.trim() || productInfoAnalysis.fabricSummaryLabel}</span>
              </span>
            )}
            {isProductInfoFilled && (
              <button
                type="button"
                onClick={() => {
                  hasUserManuallyEditedFabricRef.current = false;
                  hasUserManuallySelectedElastaneRef.current = false;
                  hasUserManuallySelectedPocketsRef.current = false;
                  lastAutoIdentifySignatureRef.current = '';
                  setAutoIdentifiedFabricBadge(false);
                  onChange((prev) => ({
                    ...prev,
                    productInfo: '',
                    fabricType: '',
                    isFabricTypeApproved: false,
                    hasPockets: null,
                    isPocketsAutoDetected: false,
                    isPocketsApproved: false,
                    hasElastane: null,
                    isElastaneAutoDetected: false,
                    isElastaneApproved: false,
                    isDescriptionDivergenceApproved: false,
                    descriptionDivergenceWarning:
                      prev.descriptionDivergenceField === 'productInfo'
                        ? undefined
                        : prev.descriptionDivergenceWarning,
                    descriptionDivergenceField:
                      prev.descriptionDivergenceField === 'productInfo'
                        ? undefined
                        : prev.descriptionDivergenceField,
                  }));
                }}
                className="px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-zinc-800/90 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 flex items-center gap-1 cursor-pointer transition-colors"
                title="Limpar Informações do Produto"
              >
                <X className="w-3 h-3" />
                <span>Limpar</span>
              </button>
            )}
          </div>
        </div>

        <p className="text-xs text-zinc-300/90 leading-relaxed">
          Digite apenas o tecido da peça (ex: Duna) ou cole a descrição do produto.
        </p>

        <textarea
          rows={3}
          value={form.productInfo || ''}
          onPaste={(e) => {
            const pasted = e.clipboardData?.getData('text') || '';
            if (pasted.trim().length >= 3 && (isGuidedResolveActiveRef.current || (isPhotosReady && isProductCodeReady))) {
              const textareaEl = e.currentTarget;
              isGuidedResolveActiveRef.current = true;
              lastGuidedStepKeyRef.current = null;
              window.setTimeout(() => {
                textareaEl?.blur?.();
              }, 80);
            }
          }}
          onChange={(e) => {
            const val = e.target.value;
            setApprovalWarning('');
            onChange((prev) => {
              const hasPhotosNow =
                prev.referencePhotos.length > 0 || (prev.extraColorPhotos?.length || 0) > 0;
              // Para evitar reprocessamento, só executa extrações automáticas após o usuário já ter adicionado foto(s)
              if (!hasPhotosNow) {
                return {
                  ...prev,
                  productInfo: val,
                  isDescriptionDivergenceApproved: false,
                };
              }

              const suggestedFabric =
                !hasUserManuallyEditedFabricRef.current && val.trim()
                  ? extractFabricFieldSuggestion(val)
                  : undefined;
              if (!hasUserManuallyEditedFabricRef.current) {
                setAutoIdentifiedFabricBadge(Boolean(suggestedFabric));
              }

              const rawSuggestedGarment = val.trim() ? extractGarmentFromProductInfo(val) : null;
              const suggestedName = rawSuggestedGarment
                ? normalizeIdentifiedGarmentName(rawSuggestedGarment)
                : '';

              const textGender = val.trim() ? extractGenderFromProductInfo(val) : null;
              let nextInfluencer = prev.influencer;
              let nextInfluencerPending = prev.isInfluencerPending;
              let nextInfluencerAuto = prev.isInfluencerAutoDetected;
              let genderChanged = false;
              if (!hasUserManuallySelectedInfluencerRef.current && textGender) {
                genderChanged = prev.influencer !== textGender;
                nextInfluencer = textGender;
                nextInfluencerPending = false;
                nextInfluencerAuto = true;
              }

              const shouldAutoFillName =
                Boolean(suggestedName) &&
                (!hasUserManuallyEditedNameRef.current || prev.productName.trim().length === 0);
              const modeNow = prev.presentationMode || 'mirror_selfie';
              const nextName = shouldAutoFillName ? suggestedName : prev.productName;
              const nextShoe =
                (shouldAutoFillName || genderChanged) && nextName.trim().length > 0 && !prev.isShoeTypeApproved
                  ? resolveAutoShoeOptionByProductName(
                      nextName,
                      prev.additionalInstructions,
                      undefined,
                      nextInfluencer
                    )
                  : prev.selectedShoeOption;
              const nextMaster =
                shouldAutoFillName && !prev.isManualMasterSelection && modeNow !== 'pov'
                  ? resolveMasterPromptByProductName(suggestedName)
                  : prev.selectedMasterId;

              if (shouldAutoFillName) {
                setAutoIdentifiedBadge(true);
              }

              const textElastane = val.trim() ? extractElastaneFromProductInfo(val) : null;
              const textPockets = val.trim() ? extractPocketsFromProductInfo(val) : null;

              return {
                ...prev,
                productInfo: val,
                productName: nextName,
                isProductNameApproved: shouldAutoFillName ? false : prev.isProductNameApproved,
                influencer: nextInfluencer,
                isInfluencerPending: nextInfluencerPending,
                isInfluencerAutoDetected: nextInfluencerAuto,
                imageModel: resolveAutoImageModel(prev, prev.presentationMode, nextInfluencer),
                selectedModelGalleryId: genderChanged ? undefined : prev.selectedModelGalleryId,
                selectedModelGalleryNumber: genderChanged ? undefined : prev.selectedModelGalleryNumber,
                selectedModelGalleryUrl: genderChanged ? undefined : prev.selectedModelGalleryUrl,
                selectedModelGalleryBase64: genderChanged ? undefined : prev.selectedModelGalleryBase64,
                selectedShoeOption: nextShoe,
                isShoeTypeApproved: shouldAutoFillName ? false : prev.isShoeTypeApproved,
                selectedMasterId: nextMaster,
                fabricType:
                  !hasUserManuallyEditedFabricRef.current
                    ? suggestedFabric || ''
                    : prev.fabricType,
                isFabricTypeApproved: !hasUserManuallyEditedFabricRef.current
                  ? false
                  : prev.isFabricTypeApproved,
                hasElastane: !hasUserManuallySelectedElastaneRef.current
                  ? textElastane
                  : prev.hasElastane,
                isElastaneAutoDetected: !hasUserManuallySelectedElastaneRef.current
                  ? textElastane !== null
                  : prev.isElastaneAutoDetected,
                isElastaneApproved: !hasUserManuallySelectedElastaneRef.current
                  ? false
                  : prev.isElastaneApproved,
                hasPockets:
                  !hasUserManuallySelectedPocketsRef.current && textPockets !== null
                    ? textPockets
                    : prev.hasPockets,
                isPocketsAutoDetected:
                  !hasUserManuallySelectedPocketsRef.current && textPockets !== null
                    ? true
                    : prev.isPocketsAutoDetected,
                isPocketsApproved: !hasUserManuallySelectedPocketsRef.current
                  ? false
                  : prev.isPocketsApproved,
                isDescriptionDivergenceApproved: false,
              };
            });
          }}
          placeholder="Ex: Viscolinho&#10;Ou cole aqui todas as informações do produto (tecido, composição, modelagem, forro, botões, detalhes...)"
          className={`w-full rounded-xl px-4 py-3 text-sm text-white placeholder-zinc-500 border outline-none transition-all resize-y min-h-[84px] ${
            hasInfoDivergencePending
              ? 'bg-amber-950/35 border-amber-400/90 focus:border-amber-300'
              : isProductInfoReady
              ? 'bg-sky-950/35 border-sky-400/50 focus:border-sky-300'
              : isAmetista
              ? 'bg-[#0f091a]/90 border-amber-400/50 focus:border-purple-400'
              : 'bg-zinc-950/90 border-amber-500/50 focus:border-orange-400'
          }`}
        />

        {hasInfoDivergencePending && (
          <div className="p-3.5 rounded-xl bg-amber-500/20 border border-amber-400/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs text-amber-100 font-semibold leading-relaxed">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-300 mt-0.5" />
              <div>
                <span className="font-black text-amber-300 uppercase tracking-wide block">
                  Divergência entre foto e descrição — Aprovação necessária:
                </span>
                <span>
                  {divWarningText} (O app sempre respeitará o comprimento real da foto de referência — edite o texto ou toque em APROVAR para confirmar.)
                </span>
              </div>
            </div>
            <button
              ref={productInfoDivergenceApproveBtnRef}
              type="button"
              onClick={() => {
                prepareGuidedAdvanceOnApprove();
                onChange((prev) => ({
                  ...prev,
                  isDescriptionDivergenceApproved: true,
                }));
              }}
              className="shrink-0 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-lg transition-all cursor-pointer animate-pulse"
            >
              <Check className="w-4 h-4 stroke-[3]" />
              <span>APROVAR</span>
            </button>
          </div>
        )}

        {hasActiveDivergence && form.isDescriptionDivergenceApproved && (divField === 'productInfo' || divField === 'both') && (
          <div className="flex items-center gap-2 text-xs text-emerald-300 font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
            <span>Divergência conferida e aprovada pelo usuário: {divWarningText}</span>
          </div>
        )}

        {!isProductInfoFilled ? (
          <div className="flex items-center gap-2 text-xs text-amber-300 font-semibold">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-400" />
            <span>
              Campo obrigatório: informe o tecido ou cole a descrição da peça para liberar a geração.
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-sky-200/90 font-medium">
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>
              {productInfoAnalysis.detectedFabrics.length > 0
                ? `Textura de tecido priorizada na geração: ${productInfoAnalysis.fabricSummaryLabel}${
                    productInfoAnalysis.constructionNotes.length > 0
                      ? ` • ${productInfoAnalysis.constructionNotes.slice(0, 2).join(', ')}`
                      : ''
                  }.`
                : 'Informações registradas e ativas para identificação da peça e fidelidade do tecido na geração.'}
            </span>
          </div>
        )}
      </div>

      {/* ─── CARD 3 & 4: INFLUENCIADOR & TIPO DE CORPO (MOVIDO PARA LOGO ABAIXO DE INFORMAÇÕES DO PRODUTO) ─── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Influenciador */}
        <div
          ref={influencerSectionRef}
          className={`${
            form.isInfluencerPending
              ? pendingYellowSectionClass
              : form.isInfluencerAutoDetected
              ? copiedBlueSectionClass
              : sectionCardClass
          } ${
            scrollFocusField === 'influencer' ? 'ring-2 ring-amber-300 ring-offset-2 ring-offset-zinc-950' : ''
          } p-5 space-y-3`}
        >
          <div className={`border-b pb-2 flex flex-wrap items-center justify-between gap-2 ${form.isInfluencerPending ? 'border-amber-400/40' : isAmetista ? 'border-purple-500/20' : 'border-zinc-800/80'}`}>
            <div>
              <h3 className="text-xs font-bold text-white uppercase tracking-wide">
                3. Influenciador / Modelo
              </h3>
              <p className="text-[11px] text-zinc-400">
                {form.isInfluencerPending
                  ? 'Não foi possível identificar automaticamente pela descrição ou foto — selecione Mulher ou Homem'
                  : 'Identificado automaticamente pela descrição/foto; você pode trocar manualmente quando quiser'}
              </p>
            </div>
            {form.isInfluencerPending && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-400/20 text-amber-200 border border-amber-400/60 animate-pulse">
                Selecione o gênero
              </span>
            )}
            {!form.isInfluencerPending && form.isInfluencerAutoDetected && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/20 text-sky-200 border border-sky-400/40">
                Auto: {form.influencer} ✓
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleSelectInfluencer('Mulher')}
              className={`p-3 rounded-xl border text-center transition-all cursor-pointer text-xs flex items-center justify-center gap-2 ${
                !form.isInfluencerPending && form.influencer === 'Mulher'
                  ? activeOptionButtonClass
                  : inactiveOptionButtonClass
              }`}
            >
              {!form.isInfluencerPending && form.influencer === 'Mulher' && (
                <Check className={`w-3.5 h-3.5 stroke-[3] ${checkIconColorClass}`} />
              )}
              <span>Mulher</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectInfluencer('Homem')}
              className={`p-3 rounded-xl border text-center transition-all cursor-pointer text-xs flex items-center justify-center gap-2 ${
                !form.isInfluencerPending && form.influencer === 'Homem'
                  ? activeOptionButtonClass
                  : inactiveOptionButtonClass
              }`}
            >
              {!form.isInfluencerPending && form.influencer === 'Homem' && (
                <Check className={`w-3.5 h-3.5 stroke-[3] ${checkIconColorClass}`} />
              )}
              <span>Homem</span>
            </button>
          </div>
        </div>

        {/* Tipo de Corpo */}
        <div className={`${sectionCardClass} p-5 space-y-3`}>
          <div className={`border-b pb-2 ${isAmetista ? 'border-purple-500/20' : 'border-zinc-800/80'}`}>
            <h3 className="text-xs font-bold text-white uppercase tracking-wide">
              4. Tipo de Corpo
            </h3>
            <p className="text-[11px] text-zinc-400">
              Normal usa o corpo da Mestra; Plus Size ativa o Módulo Universal Plus Size
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleSelectBodyType('normal')}
              className={`p-3 rounded-xl border text-center transition-all cursor-pointer text-xs flex items-center justify-center gap-2 ${
                form.bodyType === 'normal' ? activeOptionButtonClass : inactiveOptionButtonClass
              }`}
            >
              {form.bodyType === 'normal' && (
                <Check className={`w-3.5 h-3.5 stroke-[3] ${checkIconColorClass}`} />
              )}
              <span>Normal (Padrão)</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectBodyType('plus_size')}
              className={`p-3 rounded-xl border text-center transition-all cursor-pointer text-xs flex items-center justify-center gap-2 ${
                form.bodyType === 'plus_size' ? activeOptionButtonClass : inactiveOptionButtonClass
              }`}
            >
              {form.bodyType === 'plus_size' && (
                <Check className={`w-3.5 h-3.5 stroke-[3] ${checkIconColorClass}`} />
              )}
              <span>Plus Size</span>
            </button>
          </div>
          {form.bodyType === 'plus_size' && (
            <p className="text-[10px] sm:text-[11px] text-zinc-400 mt-2 pl-0.5 leading-snug">
              <span className={`font-bold ${isAmetista ? 'text-[#d4ff59]' : 'text-orange-400'}`}>✓ Plus Size Real (Fidelidade Máxima):</span>{' '}
              {form.influencer === 'Homem'
                ? 'Sobrescrita corporal masculina ativada — biotipo robusto autêntico (tórax amplo, barriga real e proporções de homem gordo), preservando a identidade do modelo.'
                : 'Sobrescrita corporal ativada — corpo volumoso autêntico, coxas muito grossas com celulite natural visível, seios fartos e proporções reais da referência. Preserva 100% dos acessórios, cabelo e movimentos da Mestra.'}
            </p>
          )}
        </div>
      </div>

      {/* ─── CARD 5A & 5B: IDADE & TOM DE PELE ─── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Idade */}
        <div className={`${sectionCardClass} p-5 space-y-3`}>
          <div className={`border-b pb-2 flex flex-wrap items-center justify-between gap-2 ${isAmetista ? 'border-purple-500/20' : 'border-zinc-800/80'}`}>
            <div>
              <h3 className="text-xs font-bold text-white uppercase tracking-wide">
                5A. Idade
              </h3>
              <p className="text-[11px] text-zinc-400">
                Adulto (padrão) ou melhor idade (idoso/idosa) — pré-seleciona o modelo automaticamente
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleSelectAgeGroup('adulto')}
              className={`p-3 rounded-xl border text-center transition-all cursor-pointer text-xs flex items-center justify-center gap-2 ${
                (form.ageGroup || 'adulto') === 'adulto'
                  ? activeOptionButtonClass
                  : inactiveOptionButtonClass
              }`}
            >
              {(form.ageGroup || 'adulto') === 'adulto' && (
                <Check className={`w-3.5 h-3.5 stroke-[3] ${checkIconColorClass}`} />
              )}
              <span>Adulto (Padrão)</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectAgeGroup('idoso')}
              className={`p-3 rounded-xl border text-center transition-all cursor-pointer text-xs flex items-center justify-center gap-2 ${
                form.ageGroup === 'idoso'
                  ? activeOptionButtonClass
                  : inactiveOptionButtonClass
              }`}
            >
              {form.ageGroup === 'idoso' && (
                <Check className={`w-3.5 h-3.5 stroke-[3] ${checkIconColorClass}`} />
              )}
              <span>
                {form.influencer === 'Homem' ? 'Idoso (Melhor Idade)' : 'Idosa (Melhor Idade)'}
              </span>
            </button>
          </div>
        </div>

        {/* Tom de Pele */}
        <div className={`${sectionCardClass} p-5 space-y-3`}>
          <div className={`border-b pb-2 flex flex-wrap items-center justify-between gap-2 ${isAmetista ? 'border-purple-500/20' : 'border-zinc-800/80'}`}>
            <div>
              <h3 className="text-xs font-bold text-white uppercase tracking-wide">
                5B. Tom de Pele
              </h3>
              <p className="text-[11px] text-zinc-400">
                Selecione o tom de pele do modelo; combina automaticamente com Idade e Corpo
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleSelectSkinTone('branco')}
              className={`p-3 rounded-xl border text-center transition-all cursor-pointer text-xs flex items-center justify-center gap-2 ${
                (form.skinTone || 'branco') === 'branco'
                  ? activeOptionButtonClass
                  : inactiveOptionButtonClass
              }`}
            >
              {(form.skinTone || 'branco') === 'branco' && (
                <Check className={`w-3.5 h-3.5 stroke-[3] ${checkIconColorClass}`} />
              )}
              <span>Branco (Padrão)</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectSkinTone('preto')}
              className={`p-3 rounded-xl border text-center transition-all cursor-pointer text-xs flex items-center justify-center gap-2 ${
                form.skinTone === 'preto'
                  ? activeOptionButtonClass
                  : inactiveOptionButtonClass
              }`}
            >
              {form.skinTone === 'preto' && (
                <Check className={`w-3.5 h-3.5 stroke-[3] ${checkIconColorClass}`} />
              )}
              <span>Preto</span>
            </button>
          </div>
        </div>
      </div>

      {/* ─── CARD 2: NOME DA PEÇA / PRODUTO (IDENTIFICAÇÃO AUTOMÁTICA + APROVAÇÃO OBRIGATÓRIA) ─── */}
      <div
        ref={productNameSectionRef}
        className={`${
          hasNameDivergencePending
            ? divergenceYellowSectionClass
            : isNameReady
            ? copiedBlueSectionClass
            : form.productName.trim().length > 0 && !form.isProductNameApproved
            ? pendingYellowSectionClass
            : sectionCardClass
        } ${
          scrollFocusField === 'productName' ? 'ring-2 ring-amber-300 ring-offset-2 ring-offset-zinc-950' : ''
        } p-5 sm:p-6 space-y-3`}
      >
        <div
          className={`flex flex-wrap items-center justify-between gap-2 border-b pb-2.5 ${
            hasNameDivergencePending
              ? 'border-amber-400/50'
              : isNameReady
              ? 'border-sky-400/30'
              : isAmetista
              ? 'border-purple-500/20'
              : 'border-zinc-800/80'
          }`}
        >
          <div className="flex items-center gap-2">
            <Layers
              className={`w-4 h-4 ${
                hasNameDivergencePending
                  ? 'text-amber-300'
                  : isNameReady
                  ? 'text-sky-300'
                  : sectionIconColorClass
              }`}
            />
            <h2 className="text-sm font-bold text-white uppercase tracking-wide">
              2. Nome da Peça
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {totalProductPhotos > 0 && (
              <button
                type="button"
                disabled={isIdentifyingProduct}
                onClick={() => {
                  const firstAny = form.referencePhotos[0] || extraColorPhotos[0];
                  const secondCand = form.referencePhotos[1] || extraColorPhotos[0];
                  const secondAny = secondCand && secondCand !== firstAny ? secondCand : undefined;
                  if (firstAny) {
                    hasUserManuallyEditedNameRef.current = false;
                    hasUserManuallySelectedPocketsRef.current = false;
                    autoIdentifyGarmentFromPhoto(
                      firstAny,
                      true,
                      lastUploadedFileNameRef.current,
                      form.productInfo,
                      secondAny
                    );
                  }
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isAmetista
                    ? 'bg-purple-500/20 hover:bg-purple-500/30 text-purple-200 border border-purple-400/30'
                    : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700'
                }`}
                title="Identificar automaticamente o nome da peça a partir da foto"
              >
                <Wand2 className="w-3 h-3 text-amber-300" />
                <span>Identificar da foto</span>
              </button>
            )}

            {isIdentifyingProduct ? (
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold flex items-center gap-1.5 animate-pulse ${
                  isAmetista
                    ? 'bg-purple-500/20 text-[#d4ff59] border border-purple-400/40'
                    : 'bg-orange-500/20 text-amber-300 border border-orange-500/40'
                }`}
              >
                <RefreshCw className="w-3 h-3 animate-spin" />
                <span>Identificando peça pela foto...</span>
              </span>
            ) : autoIdentifiedBadge && form.productName.trim() && !form.isProductNameApproved ? (
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 ${
                  isAmetista
                    ? 'bg-[#1a1128] text-[#d4ff59] border border-[#d4ff59]/40'
                    : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                <span>Identificado automaticamente — Clique em APROVAR</span>
              </span>
            ) : null}

            {isNameReady && (
              <span className="px-3 py-1 rounded-xl bg-sky-500/25 border border-sky-300/60 text-sky-200 font-black text-xs uppercase tracking-wider flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-sky-300" />
                <span>APROVADO ✓</span>
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={form.productName}
            onChange={(e) => {
              const val = e.target.value;
              setApprovalWarning('');
              if (!val.trim()) {
                hasUserManuallyEditedNameRef.current = false;
                setAutoIdentifiedBadge(false);
              } else {
                hasUserManuallyEditedNameRef.current = true;
                setAutoIdentifiedBadge(false);
              }
              onChange((prev) => {
                const modeNow = prev.presentationMode || 'mirror_selfie';
                const hasText = Boolean(val.trim().length > 0);
                const autoShoe = hasText
                  ? resolveAutoShoeOptionByProductName(
                      val,
                      prev.additionalInstructions,
                      undefined,
                      prev.influencer
                    )
                  : undefined;
                const nextState: AnaMariaFormState = {
                  ...prev,
                  productName: val,
                  isProductNameApproved: hasText,
                  isDescriptionDivergenceApproved: false,
                  selectedShoeOption: prev.isShoeTypeApproved
                    ? prev.selectedShoeOption
                    : autoShoe,
                  selectedMasterId:
                    !prev.isManualMasterSelection && modeNow !== 'pov'
                      ? resolveMasterPromptByProductName(val)
                      : prev.selectedMasterId,
                };
                return syncMaleThematicState(nextState, {
                  autoDetectCategory: true,
                });
              });
            }}
            placeholder="Ex: Calça Pantalona, Saia Couro, Calça Jeans, Conjunto de Academia, Vestido, Conjunto..."
            className={`w-full px-4 py-2.5 rounded-xl text-white placeholder-zinc-500 text-sm focus:outline-none transition-colors ${
              hasNameDivergencePending
                ? 'bg-amber-950/35 border border-amber-400/90 focus:border-amber-300'
                : isNameReady
                ? 'bg-[#081729]/90 border border-sky-400/60 focus:border-sky-300'
                : isAmetista
                ? 'bg-[#0e0817]/90 border border-purple-400/30 focus:border-[#d4ff59]'
                : 'bg-zinc-900/90 border border-zinc-700/80 focus:border-orange-500'
            }`}
          />
          {form.productName.trim().length > 0 && !form.isProductNameApproved && (
            <button
              ref={productNameApproveBtnRef}
              type="button"
              onClick={() => {
                prepareGuidedAdvanceOnApprove();
                onChange((prev) => ({
                  ...prev,
                  isProductNameApproved: true,
                  selectedShoeOption:
                    prev.selectedShoeOption ||
                    resolveAutoShoeOptionByProductName(
                      prev.productName,
                      prev.additionalInstructions,
                      undefined,
                      prev.influencer
                    ),
                }));
              }}
              className="shrink-0 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/50 transition-all cursor-pointer animate-pulse"
            >
              <Check className="w-4 h-4 stroke-[3]" />
              <span>APROVAR</span>
            </button>
          )}
        </div>

        {hasNameDivergencePending && (
          <div className="p-3.5 rounded-xl bg-amber-500/20 border border-amber-400/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs text-amber-100 font-semibold leading-relaxed">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-300 mt-0.5" />
              <div>
                <span className="font-black text-amber-300 uppercase tracking-wide block">
                  Divergência entre foto e Nome da Peça — Aprovação necessária:
                </span>
                <span>
                  {divWarningText} (Edite o nome acima para alinhar com a foto ou toque em APROVAR para confirmar.)
                </span>
              </div>
            </div>
            <button
              ref={productNameDivergenceApproveBtnRef}
              type="button"
              onClick={() => {
                prepareGuidedAdvanceOnApprove();
                onChange((prev) => ({
                  ...prev,
                  isProductNameApproved: true,
                  isDescriptionDivergenceApproved: true,
                  selectedShoeOption:
                    prev.selectedShoeOption ||
                    resolveAutoShoeOptionByProductName(
                      prev.productName,
                      prev.additionalInstructions,
                      undefined,
                      prev.influencer
                    ),
                }));
              }}
              className="shrink-0 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-lg transition-all cursor-pointer animate-pulse"
            >
              <Check className="w-4 h-4 stroke-[3]" />
              <span>APROVAR</span>
            </button>
          </div>
        )}

        {hasActiveDivergence && form.isDescriptionDivergenceApproved && (divField === 'productName' || divField === 'both') && (
          <div className="flex items-center gap-2 text-xs text-emerald-300 font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
            <span>Divergência conferida e aprovada pelo usuário: {divWarningText}</span>
          </div>
        )}
      </div>

      {/* ─── NOVO ITEM LOGO APÓS NOME DA PEÇA: TIPO DE TECIDO (AUTO-PREENCHIDO + EDITÁVEL + APROVAÇÃO OBRIGATÓRIA) ─── */}
      <div
        ref={fabricTypeSectionRef}
        className={`${
          isFabricReady
            ? copiedBlueSectionClass
            : form.fabricType?.trim() && !form.isFabricTypeApproved
            ? pendingYellowSectionClass
            : sectionCardClass
        } ${
          scrollFocusField === 'fabricType' ? 'ring-2 ring-amber-300 ring-offset-2 ring-offset-zinc-950' : ''
        } p-5 sm:p-6 space-y-3`}
      >
        <div
          className={`flex flex-wrap items-center justify-between gap-2 border-b pb-2.5 ${
            isFabricReady
              ? 'border-sky-400/30'
              : isAmetista
              ? 'border-purple-500/20'
              : 'border-zinc-800/80'
          }`}
        >
          <div className="flex items-center gap-2">
            <Scissors className={`w-4 h-4 ${isFabricReady ? 'text-sky-300' : sectionIconColorClass}`} />
            <h2 className="text-sm font-bold text-white uppercase tracking-wide">
              Tipo de Tecido
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isProductInfoReady && (
              <button
                type="button"
                onClick={() => {
                  setApprovalWarning('');
                  hasUserManuallyEditedFabricRef.current = false;
                  const detected = extractFabricFieldSuggestion(form.productInfo);
                  setAutoIdentifiedFabricBadge(Boolean(detected));
                  onChange((prev) => ({
                    ...prev,
                    fabricType: detected,
                    isFabricTypeApproved: false,
                  }));
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isAmetista
                    ? 'bg-purple-500/20 hover:bg-purple-500/30 text-purple-200 border border-purple-400/30'
                    : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700'
                }`}
                title="Reidentificar o tipo de tecido a partir do campo Informações do Produto"
              >
                <Wand2 className="w-3 h-3 text-amber-300" />
                <span>Identificar do texto</span>
              </button>
            )}

            {form.fabricType?.trim() && !form.isFabricTypeApproved && (
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 ${
                  isAmetista
                    ? 'bg-[#1a1128] text-[#d4ff59] border border-[#d4ff59]/40'
                    : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                <span>
                  {autoIdentifiedFabricBadge
                    ? 'Identificado automaticamente — Clique em APROVAR'
                    : 'Preenchido — Clique em APROVAR'}
                </span>
              </span>
            )}

            {isFabricReady && (
              <span className="px-3 py-1 rounded-xl bg-sky-500/25 border border-sky-300/60 text-sky-200 font-black text-xs uppercase tracking-wider flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-sky-300" />
                <span>APROVADO ✓</span>
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={form.fabricType || ''}
            onChange={(e) => {
              const val = e.target.value;
              setApprovalWarning('');
              if (!val.trim()) {
                hasUserManuallyEditedFabricRef.current = false;
                setAutoIdentifiedFabricBadge(false);
              } else {
                hasUserManuallyEditedFabricRef.current = true;
                setAutoIdentifiedFabricBadge(false);
              }
              onChange((prev) => ({
                ...prev,
                fabricType: val,
                isFabricTypeApproved: Boolean(val.trim().length > 0),
              }));
            }}
            placeholder="Ex: Viscolinho, Tecido Duna, Alfaiataria, Malha Canelada, Crepe, Laise..."
            className={`w-full px-4 py-2.5 rounded-xl text-white placeholder-zinc-500 text-sm focus:outline-none transition-colors ${
              isFabricReady
                ? 'bg-[#081729]/90 border border-sky-400/60 focus:border-sky-300'
                : isAmetista
                ? 'bg-[#0e0817]/90 border border-purple-400/30 focus:border-[#d4ff59]'
                : 'bg-zinc-900/90 border border-zinc-700/80 focus:border-orange-500'
            }`}
          />

          {form.fabricType?.trim() && !form.isFabricTypeApproved && (
            <button
              ref={fabricApproveBtnRef}
              type="button"
              onClick={() => {
                prepareGuidedAdvanceOnApprove();
                onChange((prev) => ({
                  ...prev,
                  isFabricTypeApproved: true,
                }));
              }}
              className="shrink-0 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/50 transition-all cursor-pointer animate-pulse"
            >
              <Check className="w-4 h-4 stroke-[3]" />
              <span>APROVAR</span>
            </button>
          )}
        </div>

        {isProductInfoReady && !form.fabricType?.trim() && (
          <div className="flex items-center gap-2 text-xs text-amber-300 font-semibold">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-400" />
            <span>
              Não identificamos o tecido automaticamente na descrição colada — digite o tipo de
              tecido acima para confirmar e liberar a geração.
            </span>
          </div>
        )}
      </div>

      {/* ─── NOVOS SELETORES LOGO ABAIXO DE TIPO DE TECIDO: BOLSOS & ELASTANO (APROVAÇÃO OBRIGATÓRIA) ─── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Seletor 1: Bolsos da Peça */}
        {(() => {
          const hasPocketsValue = form.hasPockets === true || form.hasPockets === false;
          const isPocketsPendingApproval = hasPocketsValue && !form.isPocketsApproved;
          const isPocketsWaitingManual =
            isPhotosReady && isProductInfoFilled && !hasPocketsValue;
          return (
            <div
              ref={pocketsSectionRef}
              className={`${
                isPocketsReady
                  ? copiedBlueSectionClass
                  : isPocketsPendingApproval || isPocketsWaitingManual
                  ? pendingYellowSectionClass
                  : sectionCardClass
              } ${
                scrollFocusField === 'pockets'
                  ? 'ring-2 ring-amber-300 ring-offset-2 ring-offset-zinc-950'
                  : ''
              } p-5 space-y-3`}
            >
              <div
                className={`border-b pb-2 flex flex-wrap items-center justify-between gap-2 ${
                  isPocketsReady
                    ? 'border-sky-400/30'
                    : isPocketsPendingApproval || isPocketsWaitingManual
                    ? 'border-amber-400/40'
                    : isAmetista
                    ? 'border-purple-500/20'
                    : 'border-zinc-800/80'
                }`}
              >
                <div>
                  <h3 className="text-xs font-bold text-white uppercase tracking-wide">
                    Bolsos da Peça
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    Identificado pela foto; confirme ou selecione abaixo
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {isIdentifyingProduct && !hasPocketsValue && (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-zinc-800 text-zinc-200 border border-zinc-700 flex items-center gap-1">
                      <RefreshCw className="w-3 h-3 animate-spin text-amber-300" />
                      <span>Analisando foto...</span>
                    </span>
                  )}
                  {isPocketsPendingApproval && (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />
                      <span>Auto (foto) — Clique em APROVAR</span>
                    </span>
                  )}
                  {isPocketsWaitingManual && !isIdentifyingProduct && (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-400/20 text-amber-200 border border-amber-400/60 animate-pulse">
                      Selecione uma opção
                    </span>
                  )}
                  {isPocketsReady && (
                    <span className="px-3 py-1 rounded-xl bg-sky-500/25 border border-sky-300/60 text-sky-200 font-black text-xs uppercase tracking-wider flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-sky-300" />
                      <span>APROVADO ✓</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    hasUserManuallySelectedPocketsRef.current = true;
                    if (!form.isPocketsApproved) {
                      prepareGuidedAdvanceOnApprove();
                    } else {
                      setApprovalWarning('');
                    }
                    onChange((prev) => ({
                      ...prev,
                      hasPockets: true,
                      isPocketsAutoDetected: false,
                      isPocketsApproved: true,
                    }));
                  }}
                  className={`p-3 rounded-xl border text-center transition-all cursor-pointer text-xs flex items-center justify-center gap-2 ${
                    form.hasPockets === true
                      ? isPocketsReady
                        ? 'bg-sky-600/35 border-sky-300 text-white ring-1 ring-sky-300/50 font-bold shadow-md'
                        : activeOptionButtonClass
                      : inactiveOptionButtonClass
                  }`}
                >
                  {form.hasPockets === true && (
                    <Check
                      className={`w-3.5 h-3.5 stroke-[3] ${
                        isPocketsReady ? 'text-sky-300' : checkIconColorClass
                      }`}
                    />
                  )}
                  <span>Com Bolsos</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    hasUserManuallySelectedPocketsRef.current = true;
                    if (!form.isPocketsApproved) {
                      prepareGuidedAdvanceOnApprove();
                    } else {
                      setApprovalWarning('');
                    }
                    onChange((prev) => ({
                      ...prev,
                      hasPockets: false,
                      isPocketsAutoDetected: false,
                      isPocketsApproved: true,
                    }));
                  }}
                  className={`p-3 rounded-xl border text-center transition-all cursor-pointer text-xs flex items-center justify-center gap-2 ${
                    form.hasPockets === false
                      ? isPocketsReady
                        ? 'bg-sky-600/35 border-sky-300 text-white ring-1 ring-sky-300/50 font-bold shadow-md'
                        : activeOptionButtonClass
                      : inactiveOptionButtonClass
                  }`}
                >
                  {form.hasPockets === false && (
                    <Check
                      className={`w-3.5 h-3.5 stroke-[3] ${
                        isPocketsReady ? 'text-sky-300' : checkIconColorClass
                      }`}
                    />
                  )}
                  <span>Sem Bolsos</span>
                </button>
              </div>

              {isPocketsPendingApproval && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-amber-300 font-semibold">
                    Pré-marcado pela foto. Confirme ou escolha outro botão acima:
                  </span>
                  <button
                    ref={pocketsApproveBtnRef}
                    type="button"
                    onClick={() => {
                      hasUserManuallySelectedPocketsRef.current = true;
                      prepareGuidedAdvanceOnApprove();
                      onChange((prev) => ({
                        ...prev,
                        isPocketsApproved: true,
                      }));
                    }}
                    className="shrink-0 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-lg shadow-emerald-950/50 transition-all cursor-pointer animate-pulse"
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span>APROVAR BOLSOS</span>
                  </button>
                </div>
              )}
            </div>
          );
        })()}

        {/* Seletor 2: Elastano / Elasticidade */}
        {(() => {
          const hasElastaneValue = form.hasElastane === true || form.hasElastane === false;
          const isElastanePendingApproval = hasElastaneValue && !form.isElastaneApproved;
          const isElastaneWaitingManual =
            isPhotosReady && isProductInfoFilled && !hasElastaneValue;
          return (
            <div
              ref={elastaneSectionRef}
              className={`${
                isElastaneReady
                  ? copiedBlueSectionClass
                  : isElastanePendingApproval || isElastaneWaitingManual
                  ? pendingYellowSectionClass
                  : sectionCardClass
              } ${
                scrollFocusField === 'elastane'
                  ? 'ring-2 ring-amber-300 ring-offset-2 ring-offset-zinc-950'
                  : ''
              } p-5 space-y-3`}
            >
              <div
                className={`border-b pb-2 flex flex-wrap items-center justify-between gap-2 ${
                  isElastaneReady
                    ? 'border-sky-400/30'
                    : isElastanePendingApproval || isElastaneWaitingManual
                    ? 'border-amber-400/40'
                    : isAmetista
                    ? 'border-purple-500/20'
                    : 'border-zinc-800/80'
                }`}
              >
                <div>
                  <h3 className="text-xs font-bold text-white uppercase tracking-wide">
                    Elastano (Estica)
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    Identificado em Informações do Produto / foto; confirme ou selecione abaixo
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {isElastanePendingApproval && (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />
                      <span>Auto (texto/foto) — Clique em APROVAR</span>
                    </span>
                  )}
                  {isElastaneWaitingManual && !isIdentifyingProduct && (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-400/20 text-amber-200 border border-amber-400/60 animate-pulse">
                      Selecione uma opção
                    </span>
                  )}
                  {isElastaneReady && (
                    <span className="px-3 py-1 rounded-xl bg-sky-500/25 border border-sky-300/60 text-sky-200 font-black text-xs uppercase tracking-wider flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-sky-300" />
                      <span>APROVADO ✓</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    hasUserManuallySelectedElastaneRef.current = true;
                    if (!form.isElastaneApproved) {
                      prepareGuidedAdvanceOnApprove();
                    } else {
                      setApprovalWarning('');
                    }
                    onChange((prev) => ({
                      ...prev,
                      hasElastane: true,
                      isElastaneAutoDetected: false,
                      isElastaneApproved: true,
                    }));
                  }}
                  className={`p-3 rounded-xl border text-center transition-all cursor-pointer text-xs flex items-center justify-center gap-2 ${
                    form.hasElastane === true
                      ? isElastaneReady
                        ? 'bg-sky-600/35 border-sky-300 text-white ring-1 ring-sky-300/50 font-bold shadow-md'
                        : activeOptionButtonClass
                      : inactiveOptionButtonClass
                  }`}
                >
                  {form.hasElastane === true && (
                    <Check
                      className={`w-3.5 h-3.5 stroke-[3] ${
                        isElastaneReady ? 'text-sky-300' : checkIconColorClass
                      }`}
                    />
                  )}
                  <span>Com Elastano</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    hasUserManuallySelectedElastaneRef.current = true;
                    if (!form.isElastaneApproved) {
                      prepareGuidedAdvanceOnApprove();
                    } else {
                      setApprovalWarning('');
                    }
                    onChange((prev) => ({
                      ...prev,
                      hasElastane: false,
                      isElastaneAutoDetected: false,
                      isElastaneApproved: true,
                    }));
                  }}
                  className={`p-3 rounded-xl border text-center transition-all cursor-pointer text-xs flex items-center justify-center gap-2 ${
                    form.hasElastane === false
                      ? isElastaneReady
                        ? 'bg-sky-600/35 border-sky-300 text-white ring-1 ring-sky-300/50 font-bold shadow-md'
                        : activeOptionButtonClass
                      : inactiveOptionButtonClass
                  }`}
                >
                  {form.hasElastane === false && (
                    <Check
                      className={`w-3.5 h-3.5 stroke-[3] ${
                        isElastaneReady ? 'text-sky-300' : checkIconColorClass
                      }`}
                    />
                  )}
                  <span>Sem Elastano</span>
                </button>
              </div>

              {isElastanePendingApproval && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-amber-300 font-semibold">
                    Pré-marcado automaticamente. Confirme ou escolha outro botão acima:
                  </span>
                  <button
                    ref={elastaneApproveBtnRef}
                    type="button"
                    onClick={() => {
                      hasUserManuallySelectedElastaneRef.current = true;
                      prepareGuidedAdvanceOnApprove();
                      onChange((prev) => ({
                        ...prev,
                        isElastaneApproved: true,
                      }));
                    }}
                    className="shrink-0 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-lg shadow-emerald-950/50 transition-all cursor-pointer animate-pulse"
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span>APROVAR ELASTANO</span>
                  </button>
                </div>
              )}
            </div>
          );
        })()}
      </div>

      {/* ─── NOVO ITEM LOGO APÓS BOLSOS E ELASTANO: TIPO DE CALÇADO (AUTO-SELECIONADO + APROVAÇÃO OBRIGATÓRIA) ─── */}
      <div
        ref={shoeSectionRef}
        className={`${
          isShoeReady
            ? copiedBlueSectionClass
            : form.selectedShoeOption && !form.isShoeTypeApproved
            ? pendingYellowSectionClass
            : sectionCardClass
        } ${
          scrollFocusField === 'shoe' ? 'ring-2 ring-amber-300 ring-offset-2 ring-offset-zinc-950' : ''
        } p-5 sm:p-6 space-y-3.5`}
      >
        <div className={`flex flex-wrap items-center justify-between gap-2 border-b pb-2.5 ${isShoeReady ? 'border-sky-400/30' : isAmetista ? 'border-purple-500/20' : 'border-zinc-800/80'}`}>
          <div className="flex items-center gap-2">
            <Sparkles className={`w-4 h-4 ${isShoeReady ? 'text-sky-300' : sectionIconColorClass}`} />
            <h2 className="text-sm font-bold text-white uppercase tracking-wide">
              Tipo de Calçado (Selecionado Automaticamente de Acordo com a Peça)
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {isShoeReady && (
              <span className="px-3 py-1 rounded-xl bg-sky-500/25 border border-sky-300/60 text-sky-200 font-black text-xs uppercase tracking-wider flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-sky-300" />
                <span>APROVADO ✓</span>
              </span>
            )}
          </div>
        </div>

        <p className="text-xs text-zinc-300 leading-relaxed">
          Após identificar o nome da peça, o app pré-seleciona automaticamente o calçado ideal. Toque em <strong>APROVAR</strong> para confirmar a sugestão automática ou clique diretamente em um dos botões abaixo (ou em <strong>Outro</strong> para digitar/ditar).
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {(
            [
              {
                id: 'sandalia_salto' as AnaMariaShoeOption,
                label: 'Sandália de Salto',
                sub: 'Vestido, saia, conjunto, macacão',
              },
              {
                id: 'sandalia_flatform' as AnaMariaShoeOption,
                label: 'Sandália Flatform',
                sub: 'Calça social folgada / pantalona',
              },
              {
                id: 'scarpin' as AnaMariaShoeOption,
                label: 'Scarpin',
                sub: 'Saia couro, calça jeans, calça social',
              },
              {
                id: 'tenis' as AnaMariaShoeOption,
                label: 'Tênis',
                sub: 'Academia, calça cargo, conjunto masc.',
              },
              {
                id: 'coturno' as AnaMariaShoeOption,
                label: 'Coturno',
                sub: 'Calça tática / trilha / aventura',
              },
              {
                id: 'sapato_social' as AnaMariaShoeOption,
                label: 'Sapato Social',
                sub: 'Calça social / camisa social (Homem)',
              },
              {
                id: 'chinelo_masculino' as AnaMariaShoeOption,
                label: 'Chinelo Masculino',
                sub: 'Casual masculino / slide',
              },
              {
                id: 'outro' as AnaMariaShoeOption,
                label: 'Outro',
                sub: 'Escrever ou ditar calçado',
              },
            ] as const
          ).map((opt) => {
            const isSelected = form.selectedShoeOption === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  if (!form.isShoeTypeApproved && opt.id !== 'outro') {
                    prepareGuidedAdvanceOnApprove();
                  } else {
                    setApprovalWarning('');
                  }
                  onChange((prev) => {
                    const isOutro = opt.id === 'outro';
                    const readyIfOutro = Boolean(
                      prev.customShoeText && prev.customShoeText.trim().length > 0
                    );
                    return {
                      ...prev,
                      selectedShoeOption: opt.id,
                      isShoeTypeApproved: isOutro ? readyIfOutro : true,
                    };
                  });
                }}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1 ${
                  isSelected
                    ? isShoeReady
                      ? 'bg-sky-600/35 border-sky-300 text-white ring-1 ring-sky-300/50 font-bold shadow-md'
                      : activeOptionButtonClass
                    : inactiveOptionButtonClass
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-extrabold text-white">{opt.label}</span>
                  {isSelected && (
                    <Check
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isShoeReady ? 'text-sky-300' : checkIconColorClass
                      }`}
                    />
                  )}
                </div>
                <span className="text-[10px] text-zinc-400 leading-tight">{opt.sub}</span>
              </button>
            );
          })}
        </div>

        {form.selectedShoeOption === 'outro' && (
          <div className="pt-1 space-y-2">
            <label className="block text-xs font-bold text-sky-200">
              Digite ou dite pelo microfone o tipo de calçado desejado:
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={form.customShoeText || ''}
                onChange={(e) => {
                  const val = e.target.value;
                  setApprovalWarning('');
                  onChange((prev) => ({
                    ...prev,
                    selectedShoeOption: 'outro',
                    customShoeText: val,
                    isShoeTypeApproved: Boolean(val.trim().length > 0),
                  }));
                }}
                placeholder="Ex: Bota de cano curto preta, Rasteirinha dourada, Mule de couro..."
                className="flex-1 px-4 py-2.5 rounded-xl bg-[#081729]/90 border border-sky-400/50 text-white placeholder-zinc-400 text-sm focus:outline-none focus:border-sky-300"
              />
              <button
                type="button"
                onClick={toggleShoeMic}
                className={`px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all cursor-pointer ${
                  isRecordingShoeMic
                    ? 'bg-rose-600 border-rose-400 text-white animate-pulse'
                    : 'bg-zinc-800 hover:bg-zinc-700 border-zinc-600 text-zinc-200'
                }`}
                title="Ditar tipo de calçado por voz"
              >
                {isRecordingShoeMic ? (
                  <>
                    <Square className="w-4 h-4 fill-white" />
                    <span>Parar</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4 text-sky-400" />
                    <span>Ditar</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {form.selectedShoeOption &&
          form.selectedShoeOption !== 'outro' &&
          !form.isShoeTypeApproved && (
            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-xs text-amber-300 font-semibold">
                Calçado selecionado automaticamente pelo app. Clique em APROVAR ou escolha outro botão acima:
              </span>
              <button
                ref={shoeApproveBtnRef}
                type="button"
                onClick={() => {
                  prepareGuidedAdvanceOnApprove();
                  onChange((prev) => ({
                    ...prev,
                    isShoeTypeApproved: true,
                  }));
                }}
                className="shrink-0 px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-lg shadow-emerald-950/50 transition-all cursor-pointer animate-pulse"
              >
                <Check className="w-4 h-4 stroke-[3]" />
                <span>APROVAR CALÇADO</span>
              </button>
            </div>
          )}
      </div>

      {/* ─── CARD 5: INSTRUÇÕES ADICIONAIS (PRIORIDADE SOBERANA SOBRE A MESTRA) ─── */}
      <div
        className={`rounded-2xl border p-5 sm:p-6 shadow-xl space-y-3 transition-all ${
          isInstructionsFilled
            ? isAmetista
              ? 'border-[#d4ff59]/60 bg-gradient-to-br from-[#1d1130] to-[#120a1f]'
              : 'border-amber-400/70 bg-gradient-to-br from-[#16120d] to-zinc-950'
            : isAmetista
            ? 'border-purple-500/35 bg-[#140d21]/95'
            : 'border-orange-500/25 bg-[#111113]/95'
        }`}
      >
        <div className={`flex flex-wrap items-center justify-between gap-2 border-b pb-2.5 ${isAmetista ? 'border-purple-500/20' : 'border-zinc-800/80'}`}>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-white uppercase tracking-wide">
              5. Instruções Adicionais (Opcional — Prioridade Máxima sobre o Prompt)
            </h2>
            {isInstructionsFilled && (
              <span
                className={`text-[10px] text-zinc-950 font-black px-2 py-0.5 rounded-md flex items-center gap-1 ${
                  isAmetista ? 'bg-[#d4ff59]' : 'bg-amber-400'
                }`}
              >
                <CheckCircle2 className="w-3 h-3 text-zinc-950" /> Preenchido ✓
              </span>
            )}
          </div>
          <p className="text-[11px] text-zinc-400">
            Qualquer característica física, acessório ou movimento digitado aqui sobrepõe o padrão da Mestra escolhida.
          </p>
        </div>

        <div className="relative">
          <textarea
            rows={3}
            value={form.additionalInstructions}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, additionalInstructions: e.target.value }))
            }
            placeholder='Ex.: "Quero uma mulher ruiva de 45 anos segurando celular amarelo e começando mostrando a palma da mão..." (ou clique no microfone para ditar)'
            className={`w-full p-3.5 pr-12 rounded-xl text-xs sm:text-sm text-white placeholder-zinc-500 focus:outline-none resize-none font-sans ${
              isAmetista
                ? 'bg-[#0e0817]/90 border border-purple-400/30 focus:border-[#d4ff59]'
                : 'bg-zinc-900/80 border border-zinc-700/80 focus:border-orange-400'
            }`}
          />
          <button
            type="button"
            onClick={toggleMic}
            className={`absolute right-2.5 top-2.5 p-2 rounded-lg text-xs transition-all cursor-pointer ${
              isRecordingMic
                ? 'bg-rose-600 text-white animate-pulse ring-2 ring-rose-400'
                : isAmetista
                ? 'bg-[#211536] text-[#d4ff59] hover:bg-[#2c1d47] border border-purple-400/40'
                : 'bg-zinc-800 text-amber-300 hover:bg-zinc-700 border border-orange-500/30'
            }`}
            title={isRecordingMic ? 'Parar gravação' : 'Ditar instruções adicionais'}
          >
            {isRecordingMic ? (
              <Square className="w-4 h-4 fill-white" />
            ) : (
              <Mic className="w-4 h-4" />
            )}
          </button>
        </div>

        {isRecordingMic && (
          <p className="text-[11px] text-rose-400 flex items-center gap-1.5 font-semibold animate-pulse">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            Ouvindo sua voz... fale suas instruções e clique no quadrado vermelho para parar.
          </p>
        )}
      </div>

      {/* ─── CARD 6 & 7: GERADOR DE IMAGEM & PROMPT DE VÍDEO ─── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Seletor de Gerador de Imagem */}
        <div className={`${sectionCardClass} p-5 space-y-3`}>
          <div className={`border-b pb-2 flex items-center justify-between ${isAmetista ? 'border-purple-500/20' : 'border-zinc-800/80'}`}>
            <div className="flex items-center gap-2">
              <Cpu className={`w-4 h-4 ${sectionIconColorClass}`} />
              <h3 className="text-xs font-bold text-white uppercase tracking-wide">
                6. Gerador de Imagem
              </h3>
            </div>
            <span className="text-[10px] text-zinc-400">Padrão: OpenAI</span>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                hasUserManuallySelectedImageModelRef.current = true;
                onChange((prev) => ({ ...prev, imageModel: 'openai' }));
              }}
              className={`w-full p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between text-xs ${
                form.imageModel === 'openai'
                  ? activeOptionButtonClass
                  : inactiveOptionButtonClass
              }`}
            >
              <span>OpenAI (Padrão)</span>
              {form.imageModel === 'openai' && (
                <Check className={`w-4 h-4 stroke-[3] ${checkIconColorClass}`} />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                hasUserManuallySelectedImageModelRef.current = true;
                onChange((prev) => ({ ...prev, imageModel: 'seedream_5_0_pro' }));
              }}
              className={`w-full p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between text-xs ${
                form.imageModel === 'seedream_5_0_pro'
                  ? activeOptionButtonClass
                  : inactiveOptionButtonClass
              }`}
            >
              <span>SeaDream 5.0 Pro</span>
              {form.imageModel === 'seedream_5_0_pro' && (
                <Check className={`w-4 h-4 stroke-[3] ${checkIconColorClass}`} />
              )}
            </button>
          </div>
        </div>

        {/* Seletor de Prompt de Vídeo */}
        <div className={`${sectionCardClass} p-5 space-y-3`}>
          <div className={`border-b pb-2 flex items-center justify-between ${isAmetista ? 'border-purple-500/20' : 'border-zinc-800/80'}`}>
            <div className="flex items-center gap-2">
              <Scissors className={`w-4 h-4 ${sectionIconColorClass}`} />
              <h3 className="text-xs font-bold text-white uppercase tracking-wide">
                7. Tamanho do Prompt de Vídeo
              </h3>
            </div>
            <span className="text-[10px] text-zinc-400">Limite de Caracteres</span>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => onChange((prev) => ({ ...prev, videoPromptLimit: 'unlimited' }))}
              className={`w-full p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between text-xs ${
                form.videoPromptLimit === 'unlimited'
                  ? activeOptionButtonClass
                  : inactiveOptionButtonClass
              }`}
            >
              <span>Padrão (Sem Limite)</span>
              {form.videoPromptLimit === 'unlimited' && (
                <Check className={`w-4 h-4 stroke-[3] ${checkIconColorClass}`} />
              )}
            </button>

            <button
              type="button"
              onClick={() => onChange((prev) => ({ ...prev, videoPromptLimit: '5000' }))}
              className={`w-full p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between text-xs ${
                form.videoPromptLimit === '5000'
                  ? activeOptionButtonClass
                  : inactiveOptionButtonClass
              }`}
            >
              <span>Até 5.000 Caracteres</span>
              {form.videoPromptLimit === '5000' && (
                <Check className={`w-4 h-4 stroke-[3] ${checkIconColorClass}`} />
              )}
            </button>

            <button
              type="button"
              onClick={() => onChange((prev) => ({ ...prev, videoPromptLimit: '2500' }))}
              className={`w-full p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between text-xs ${
                form.videoPromptLimit === '2500'
                  ? activeOptionButtonClass
                  : inactiveOptionButtonClass
              }`}
            >
              <span>Até 2.500 Caracteres</span>
              {form.videoPromptLimit === '2500' && (
                <Check className={`w-4 h-4 stroke-[3] ${checkIconColorClass}`} />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* ─── SELETOR DE MODO DE APRESENTAÇÃO (SEM ROSTO vs MODO POV vs COM ROSTO) — ALTA VISIBILIDADE ─── */}
      <div
        className={`rounded-2xl p-4 sm:p-5 space-y-3.5 transition-all shadow-xl ${
          isAmetista
            ? 'border-2 border-purple-400/65 bg-gradient-to-br from-[#1b1030] via-[#150d24] to-[#110a1c] shadow-purple-950/50'
            : 'border-2 border-orange-400/60 bg-gradient-to-br from-zinc-900 via-[#181512] to-zinc-900 shadow-orange-950/30'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs sm:text-sm font-black text-white uppercase tracking-wide">
              Modo de Apresentação (Estilo de Gravação)
            </h3>
            <p className="text-[11px] text-zinc-300">
              Por padrão fica em Sem Rosto (sem mostrar do queixo para cima). Ao tocar em Modo POV, os cenários e prompts mudam automaticamente para POV na cama.
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded-lg text-[11px] font-extrabold border ${
              isAmetista
                ? 'bg-[#24153d] border-[#d4ff59]/60 text-[#d4ff59]'
                : 'bg-orange-500/15 border-orange-400/60 text-amber-300'
            }`}
          >
            Ativo:{' '}
            {activeMode === 'mirror_selfie'
              ? 'Sem Rosto (Padrão)'
              : activeMode === 'pov'
              ? 'Modo POV (Mãos na Cama)'
              : 'Com Rosto (UGC)'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Botão 1: Sem Rosto (Padrão) */}
          <button
            type="button"
            onClick={() => handleSelectPresentationMode('mirror_selfie')}
            className={`p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer flex items-center justify-between shadow-md ${
              activeMode === 'mirror_selfie'
                ? isAmetista
                  ? 'bg-gradient-to-r from-purple-600/35 to-[#222d14] border-[#d4ff59] text-white ring-2 ring-[#d4ff59]/30'
                  : 'bg-gradient-to-r from-orange-500/25 to-amber-500/15 border-orange-400 text-white ring-2 ring-orange-400/30'
                : isAmetista
                ? 'bg-[#271842] hover:bg-[#332056] border-purple-400/55 hover:border-[#d4ff59]/80 text-white'
                : 'bg-zinc-800 hover:bg-zinc-700 border-zinc-500/80 hover:border-orange-400 text-white'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Smartphone
                className={`w-4 h-4 shrink-0 ${
                  activeMode === 'mirror_selfie'
                    ? checkIconColorClass
                    : isAmetista
                    ? 'text-purple-200'
                    : 'text-amber-300'
                }`}
              />
              <div>
                <span className="text-xs font-extrabold block uppercase text-white">
                  Sem Rosto (Padrão)
                </span>
                <span className="text-[10px] block text-zinc-200">
                  No Face · Corte no queixo
                </span>
              </div>
            </div>
            {activeMode === 'mirror_selfie' && (
              <Check className={`w-4 h-4 stroke-[3] ${checkIconColorClass}`} />
            )}
          </button>

          {/* Botão 2: Com Rosto (UGC) */}
          <button
            type="button"
            onClick={() => handleSelectPresentationMode('com_rosto')}
            className={`p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer flex items-center justify-between shadow-md ${
              activeMode === 'com_rosto'
                ? isAmetista
                  ? 'bg-gradient-to-r from-purple-600/35 to-[#222d14] border-[#d4ff59] text-white ring-2 ring-[#d4ff59]/30'
                  : 'bg-gradient-to-r from-orange-500/25 to-amber-500/15 border-orange-400 text-white ring-2 ring-orange-400/30'
                : isAmetista
                ? 'bg-[#271842] hover:bg-[#332056] border-purple-400/55 hover:border-[#d4ff59]/80 text-white'
                : 'bg-zinc-800 hover:bg-zinc-700 border-zinc-500/80 hover:border-orange-400 text-white'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Smile
                className={`w-4 h-4 shrink-0 ${
                  activeMode === 'com_rosto'
                    ? checkIconColorClass
                    : isAmetista
                    ? 'text-purple-200'
                    : 'text-amber-300'
                }`}
              />
              <div>
                <span className="text-xs font-extrabold block uppercase text-white">
                  Com Rosto (UGC)
                </span>
                <span className="text-[10px] block text-zinc-200">
                  Rosto visível · Galeria UGC
                </span>
              </div>
            </div>
            {activeMode === 'com_rosto' && (
              <Check className={`w-4 h-4 stroke-[3] ${checkIconColorClass}`} />
            )}
          </button>

          {/* Botão 3: Modo POV */}
          <button
            type="button"
            onClick={() => handleSelectPresentationMode('pov')}
            className={`p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer flex items-center justify-between shadow-md ${
              activeMode === 'pov'
                ? isAmetista
                  ? 'bg-gradient-to-r from-purple-600/35 to-[#222d14] border-[#d4ff59] text-white ring-2 ring-[#d4ff59]/30'
                  : 'bg-gradient-to-r from-orange-500/25 to-amber-500/15 border-orange-400 text-white ring-2 ring-orange-400/30'
                : isAmetista
                ? 'bg-[#271842] hover:bg-[#332056] border-purple-400/55 hover:border-[#d4ff59]/80 text-white'
                : 'bg-zinc-800 hover:bg-zinc-700 border-zinc-500/80 hover:border-orange-400 text-white'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Hand
                className={`w-4 h-4 shrink-0 ${
                  activeMode === 'pov'
                    ? checkIconColorClass
                    : isAmetista
                    ? 'text-purple-200'
                    : 'text-amber-300'
                }`}
              />
              <div>
                <span className="text-xs font-extrabold block uppercase text-white">
                  Modo POV
                </span>
                <span className="text-[10px] block text-zinc-200">
                  Mãos & 2 Peças na Cama
                </span>
              </div>
            </div>
            {activeMode === 'pov' && (
              <Check className={`w-4 h-4 stroke-[3] ${checkIconColorClass}`} />
            )}
          </button>
        </div>
      </div>

      {/* ─── CENÁRIO TEMÁTICO MASCULINO (OPCIONAL — ATIVÁVEL PELO USUÁRIO) ─── */}
      {form.influencer === 'Homem' && !isPovMode && (
        <div
          ref={thematicSectionRef}
          className={`rounded-2xl transition-all duration-300 overflow-hidden shadow-xl ${
            isThematicActive
              ? 'border-2 border-emerald-400/80 bg-[#071f17]/95 shadow-[0_0_26px_rgba(16,185,129,0.22)]'
              : 'border border-emerald-500/30 bg-[#08130f]/85 hover:border-emerald-400/50'
          }`}
        >
          <div className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setIsThematicGalleryExpanded((prev) => !prev)}
              className="flex-1 min-w-[230px] flex items-center gap-3.5 text-left cursor-pointer group"
            >
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center font-black shadow-lg shrink-0 group-hover:scale-105 transition-transform ${
                  isThematicActive
                    ? 'bg-emerald-400 text-zinc-950'
                    : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                }`}
              >
                <Layers className="w-5 h-5 stroke-[2.5]" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm sm:text-base font-black uppercase tracking-wide text-white">
                    CENÁRIO TEMÁTICO MASCULINO (OPCIONAL)
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-zinc-900/90 text-emerald-200 border border-emerald-400/40">
                    {getThematicCategoryLabel(activeThematicCategory)}
                  </span>
                  {isThematicActive && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-200 border border-emerald-400/40">
                      {effectiveSelectedThematicIds.length === 1
                        ? `Modelo ${
                            activeThematicItems.find((m) => m.id === effectiveSelectedThematicIds[0])?.number ?? 1
                          } ✓`
                        : `${effectiveSelectedThematicIds.length} modelos selecionados ✓`}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-zinc-300 mt-0.5">
                  {!isThematicActive
                    ? `Sugestão para a peça: ${getThematicCategoryLabel(
                        activeThematicCategory
                      )}. Desativado por padrão (usando Cenários + Modelo Masculino 01 abaixo). Clique em Ativar se desejar usar.`
                    : `Ativo na categoria ${getThematicCategoryLabel(
                        activeThematicCategory
                      )}. Toque para abrir e escolher 1 ou vários modelos temáticos.`}
                </p>
              </div>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {!isThematicActive ? (
                <button
                  ref={thematicApproveBtnRef}
                  type="button"
                  onClick={() => handleToggleUseThematicGallery(true)}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs uppercase tracking-wider shadow-md shadow-emerald-950/40 transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>ATIVAR</span>
                </button>
              ) : (
                <>
                  <span className="px-3 py-1.5 rounded-xl bg-emerald-500/25 border border-emerald-300/60 text-emerald-200 font-black text-xs uppercase tracking-wider flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                    <span>ATIVADO ✓</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleToggleUseThematicGallery(false)}
                    className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 font-bold text-xs transition-all cursor-pointer"
                  >
                    Desativar
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setIsThematicGalleryExpanded((prev) => !prev)}
                className="w-9 h-9 rounded-xl border border-emerald-400/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 flex items-center justify-center transition-all cursor-pointer"
                title={isThematicGalleryExpanded ? 'Recolher galeria temática' : 'Abrir galeria temática'}
              >
                {isThematicGalleryExpanded ? (
                  <ChevronUp className="w-4 h-4 stroke-[3]" />
                ) : (
                  <ChevronDown className="w-4 h-4 stroke-[3]" />
                )}
              </button>
            </div>
          </div>

          {isThematicGalleryExpanded && (
            <div className="p-4 sm:p-5 border-t border-emerald-400/25 bg-[#05120d] space-y-4">
              {/* Abas das 4 categorias temáticas */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {THEMATIC_CATEGORY_OPTIONS.map((cat) => {
                  const isActiveCat = activeThematicCategory === cat.id && isThematicActive;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleSelectThematicCategory(cat.id)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        isActiveCat
                          ? 'bg-emerald-500/20 border-emerald-400 text-white shadow-md shadow-emerald-950/40'
                          : 'bg-zinc-900/90 border-zinc-800 text-zinc-300 hover:border-zinc-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-black uppercase tracking-wide">{cat.label}</span>
                        {isActiveCat && <Check className="w-3.5 h-3.5 text-emerald-300 stroke-[3] shrink-0" />}
                      </div>
                      <span className="text-[10px] text-zinc-400 block mt-0.5 leading-snug">
                        {cat.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Aviso de fallback Sem Rosto quando categoria ainda não possui fotos Com Rosto */}
              {thematicUsingFallbackSemRosto && (
                <div className="px-3.5 py-2.5 rounded-xl bg-amber-950/40 border border-amber-400/40 text-amber-200 text-[11px] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-300" />
                  <span>
                    As fotos desta categoria são no estilo <strong>Sem Rosto</strong> no momento (a galeria <strong>Country</strong> já possui opção <strong>Com Rosto</strong> e <strong>Sem Rosto</strong>). Você pode gerar normalmente com estes modelos!
                  </span>
                </div>
              )}

              {/* Controles de Seleção Múltipla / Filtro / Fallback Manual */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleResetThematicAutoMatch}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-zinc-900 hover:bg-zinc-800 text-emerald-200 border border-emerald-400/40 transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <Wand2 className="w-3.5 h-3.5 text-emerald-300" />
                    <span>Filtro Automático (1 Modelo)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSelectAllThematicModels}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-zinc-900 hover:bg-zinc-800 text-emerald-200 border border-emerald-400/40 transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 text-emerald-300" />
                    <span>Selecionar Todos ({activeThematicItems.length})</span>
                  </button>
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-zinc-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={Boolean(form.useThematicGallery)}
                    onChange={(e) => handleToggleUseThematicGallery(e.target.checked)}
                    className="w-4 h-4 rounded accent-emerald-400 cursor-pointer"
                  />
                  <span>Ativar Cenário Temático (Desmarque para usar Itens 8 e 10)</span>
                </label>
              </div>

              {/* Grid dos Modelos Temáticos (apenas Modelo 1, Modelo 2, etc.) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {activeThematicItems.map((item) => {
                  const isSelected = effectiveSelectedThematicIds.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      onClick={() => handleToggleThematicModel(item)}
                      className={`relative rounded-xl overflow-hidden cursor-pointer transition-all duration-200 group border flex flex-col ${
                        isSelected
                          ? 'border-emerald-400 ring-2 ring-emerald-400 shadow-lg shadow-emerald-950/70 bg-zinc-900'
                          : 'border-zinc-800 hover:border-zinc-600 bg-zinc-950'
                      }`}
                    >
                      <div className="relative aspect-[9/16] bg-zinc-900 overflow-hidden">
                        <img
                          src={item.thumbUrl}
                          alt={item.title}
                          loading="lazy"
                          className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                        />
                        {isSelected && (
                          <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-emerald-400 text-zinc-950 flex items-center justify-center shadow-md">
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewThematicModel(item);
                          }}
                          title="Ampliar modelo"
                          className="absolute bottom-2 right-2 px-2 py-1 rounded-md bg-black/70 hover:bg-black text-white text-[10px] font-bold border border-white/20 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
                        >
                          Ampliar
                        </button>
                      </div>
                      <div className="p-2 text-center bg-zinc-950 border-t border-zinc-800/80">
                        <span
                          className={`text-xs font-extrabold block ${
                            isSelected ? 'text-emerald-300' : 'text-zinc-200'
                          }`}
                        >
                          {item.title}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Modal de pré-visualização ampliada do modelo temático */}
          {previewThematicModel && (
            <div
              className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
              onClick={() => setPreviewThematicModel(null)}
            >
              <div
                className="relative max-w-md w-full rounded-2xl overflow-hidden bg-zinc-950 border border-emerald-400/50 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800">
                  <span className="text-sm font-black text-white uppercase">
                    {previewThematicModel.title} — {getThematicCategoryLabel(previewThematicModel.category)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewThematicModel(null)}
                    className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="aspect-[9/16] max-h-[72vh] mx-auto bg-zinc-900">
                  <img
                    src={previewThematicModel.fullUrl}
                    alt={previewThematicModel.title}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="p-3 border-t border-zinc-800 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      handleToggleThematicModel(previewThematicModel);
                      setPreviewThematicModel(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-zinc-950 font-black text-xs uppercase cursor-pointer"
                  >
                    {effectiveSelectedThematicIds.includes(previewThematicModel.id)
                      ? 'Selecionado ✓'
                      : 'Selecionar Modelo'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─── CARD 8: TOQUE AQUI PARA ESCOLHER UM CENÁRIO (MANTÉM O DESTAQUE ESPECIAL QUE O USUÁRIO GOSTOU) ─── */}
      <div
        className={`rounded-2xl transition-all duration-300 overflow-hidden shadow-2xl ${
          isAmetista
            ? selectedScenarioIdsList.length > 0
              ? 'border-2 border-[#d4ff59] bg-gradient-to-br from-[#130b20] via-[#251238] to-[#1a2212] shadow-purple-950/60 ring-2 ring-[#d4ff59]/30'
              : 'border-2 border-purple-400/75 bg-gradient-to-br from-[#130b20] via-[#261139] to-[#120a1e] shadow-purple-950/60 ring-2 ring-purple-500/30'
            : selectedScenarioIdsList.length > 0
            ? 'border-2 border-amber-400 bg-gradient-to-br from-zinc-950 via-zinc-900 to-amber-950/40 shadow-amber-950/60 ring-2 ring-amber-400/30'
            : 'border-2 border-orange-500 bg-gradient-to-br from-zinc-950 via-orange-950/30 to-zinc-950 shadow-orange-950/50 ring-2 ring-orange-500/30'
        }`}
      >
        <button
          type="button"
          onClick={() => setIsGalleryExpanded((prev) => !prev)}
          className={`w-full p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 text-left transition-colors cursor-pointer group ${
            isAmetista ? 'hover:bg-purple-500/10' : 'hover:bg-orange-500/10'
          }`}
        >
          <div className="flex items-center gap-3.5">
            <div
              className={`w-11 h-11 rounded-xl text-zinc-950 flex items-center justify-center font-black shadow-lg shrink-0 group-hover:scale-105 transition-transform ${
                isAmetista
                  ? 'bg-[#d4ff59] shadow-lime-950/40'
                  : 'bg-gradient-to-br from-amber-400 via-orange-500 to-amber-600 shadow-orange-500/40'
              }`}
            >
              <ImageIcon className="w-5 h-5 text-zinc-950 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  className={`text-sm sm:text-base font-black uppercase tracking-wide transition-colors ${
                    isAmetista
                      ? 'text-white group-hover:text-[#d4ff59]'
                      : 'text-amber-300 group-hover:text-amber-200'
                  }`}
                >
                  {isPovMode
                    ? '8. TOQUE AQUI PARA ESCOLHER UM CENÁRIO POV'
                    : '8. TOQUE AQUI PARA ESCOLHER UM CENÁRIO'}
                </h3>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider shadow-sm ${
                    isAmetista
                      ? 'bg-[#1a1128] text-[#d4ff59] border border-[#d4ff59]/50'
                      : 'bg-orange-500 text-zinc-950'
                  }`}
                >
                  OPCIONAL
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold hidden sm:inline-block ${
                    isAmetista
                      ? 'bg-pink-500/15 text-pink-300 border border-pink-400/35'
                      : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  }`}
                >
                  {activeScenarioList.length}{' '}
                  {isPovMode ? 'Cenários POV' : 'Cenários Vencedores'}
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-zinc-300 mt-1">
                {isPovMode
                  ? 'Opcional: escolha 1 ou mais cenários POV na cama. Se não escolher, o app sorteará automaticamente!'
                  : 'Opcional: escolha 1 ou vários dos 25 cenários para gerar todos de uma vez com o modelo selecionado!'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {selectedScenarioIdsList.length > 0 ? (
              <div
                className={`flex items-center gap-1.5 text-zinc-950 font-black px-3 py-1.5 rounded-xl border shadow-md ${
                  isAmetista
                    ? 'bg-[#d4ff59] border-lime-300 shadow-lime-950/40'
                    : 'bg-gradient-to-r from-amber-400 to-orange-500 border-amber-300 shadow-orange-950/40'
                }`}
              >
                <span className="text-xs">
                  {selectedScenarioIdsList.length > 1
                    ? `${selectedScenarioIdsList.length} Cenários Selecionados ✓`
                    : isPovMode
                    ? `Cenário POV ${form.selectedScenarioNumber} ✓`
                    : `Cenário ${form.selectedScenarioNumber} Selecionado ✓`}
                </span>
                <button
                  type="button"
                  onClick={handleClearScenario}
                  className="p-1 hover:bg-black/20 rounded-lg text-zinc-950 transition-colors ml-1 cursor-pointer"
                  title="Desselecionar todos os cenários"
                >
                  <X className="w-3.5 h-3.5 stroke-[3]" />
                </button>
              </div>
            ) : (
              <div
                className={`px-3 py-1.5 rounded-xl text-zinc-950 text-xs font-black flex items-center gap-1.5 transition-all shadow-md ${
                  isAmetista
                    ? 'bg-[#d4ff59] group-hover:bg-[#e3ff88]'
                    : 'bg-orange-500 group-hover:bg-amber-400'
                }`}
              >
                <span>{isPovMode ? 'Abrir Cenários POV' : 'Abrir Galeria'}</span>
              </div>
            )}
            <div
              className={`w-8 h-8 rounded-xl border flex items-center justify-center transition-all ${
                isAmetista
                  ? 'bg-purple-500/20 border-purple-400/50 text-[#d4ff59] group-hover:bg-[#d4ff59] group-hover:text-zinc-950'
                  : 'bg-orange-500/20 border-orange-500/50 text-orange-300 group-hover:bg-orange-500 group-hover:text-zinc-950'
              }`}
            >
              {isGalleryExpanded ? (
                <ChevronUp className="w-4 h-4 stroke-[3]" />
              ) : (
                <ChevronDown className="w-4 h-4 stroke-[3]" />
              )}
            </div>
          </div>
        </button>

        {isGalleryExpanded && (
          <div
            className={`p-5 pt-0 border-t space-y-4 animate-fade-in ${
              isAmetista
                ? 'border-purple-500/30 bg-[#0d0816]/90'
                : 'border-orange-500/30 bg-zinc-950/80'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pt-4">
              <p className={`text-xs font-medium ${isAmetista ? 'text-purple-200' : 'text-amber-200/90'}`}>
                {isPovMode
                  ? 'Toque em um ou mais cenários POV abaixo (clique novamente no mesmo para desmarcar):'
                  : 'Toque em um ou quantos cenários quiser abaixo para gerar vários cenários de uma vez com o seu modelo (clique novamente para desmarcar):'}
              </p>
              {selectedScenarioIdsList.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearScenario}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black border cursor-pointer transition-colors flex items-center gap-1.5 ${
                    isAmetista
                      ? 'bg-[#24153d] border-[#d4ff59]/60 text-[#d4ff59] hover:bg-[#311c52]'
                      : 'bg-zinc-900 border-amber-400/60 text-amber-300 hover:bg-zinc-800'
                  }`}
                >
                  <X className="w-3.5 h-3.5 stroke-[3]" />
                  <span>Desselecionar Todos ({selectedScenarioIdsList.length})</span>
                </button>
              )}
            </div>

            <div
              className={
                isPovMode
                  ? 'grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-4 max-w-2xl'
                  : 'grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3'
              }
            >
              {activeScenarioList.map((item) => {
                const isSelected = selectedScenarioIdsList.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleToggleScenario(item)}
                    className={`group relative rounded-xl overflow-hidden aspect-[9/16] transition-all cursor-pointer text-left bg-zinc-900 flex flex-col justify-between ${
                      isSelected
                        ? isAmetista
                          ? 'ring-3 ring-[#d4ff59] border-2 border-[#d4ff59] shadow-xl shadow-purple-500/40 scale-[1.02]'
                          : 'ring-3 ring-amber-400 border-2 border-amber-300 shadow-xl shadow-orange-500/40 scale-[1.02]'
                        : isAmetista
                        ? 'border border-purple-500/30 hover:border-[#d4ff59]/60 opacity-85 hover:opacity-100 hover:scale-[1.01]'
                        : 'border border-zinc-800 hover:border-orange-500/60 opacity-85 hover:opacity-100 hover:scale-[1.01]'
                    }`}
                  >
                    <img
                      src={item.thumbUrl}
                      alt={item.title}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />

                    <div className="absolute top-2 left-2 w-6 h-6 rounded-full bg-white text-zinc-950 font-black text-xs flex items-center justify-center shadow-md select-none border border-zinc-300">
                      {item.number}
                    </div>

                    {isSelected && (
                      <div
                        className={`absolute top-2 right-2 w-6 h-6 rounded-full text-zinc-950 font-black flex items-center justify-center shadow-md animate-fade-in ${
                          isAmetista ? 'bg-[#d4ff59]' : 'bg-amber-400'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </div>
                    )}

                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-2 pt-6">
                      <span
                        className={`text-[11px] font-bold block truncate ${
                          isSelected
                            ? isAmetista
                              ? 'text-[#d4ff59]'
                              : 'text-amber-300'
                            : 'text-zinc-200'
                        }`}
                      >
                        {item.title}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ─── CARD 9: GALERIA DE PROMPTS DE MOVIMENTO (MANTÉM O DESTAQUE ESPECIAL QUE O USUÁRIO GOSTOU) ─── */}
      <div
        className={`rounded-2xl overflow-hidden transition-all duration-300 shadow-2xl ${
          isAmetista
            ? 'border-2 border-purple-400/75 bg-gradient-to-br from-[#120a1f] via-[#27113b] to-[#140b22] shadow-purple-950/60 ring-2 ring-purple-500/30'
            : 'border-2 border-orange-500 bg-gradient-to-br from-[#0d0d0f] via-[#17120e] to-[#0d0d0f] shadow-orange-950/50 ring-2 ring-orange-500/30'
        }`}
      >
        <button
          type="button"
          onClick={() => setIsPromptsGalleryExpanded((prev) => !prev)}
          className={`w-full p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 text-left transition-colors cursor-pointer group ${
            isAmetista ? 'hover:bg-purple-500/10' : 'hover:bg-orange-500/10'
          }`}
        >
          <div className="flex items-center gap-3.5">
            <div
              className={`w-11 h-11 rounded-xl text-zinc-950 flex items-center justify-center font-black shadow-lg shrink-0 group-hover:scale-105 transition-transform ${
                isAmetista
                  ? 'bg-[#d4ff59] shadow-lime-950/40'
                  : 'bg-gradient-to-br from-orange-500 via-amber-500 to-orange-600 shadow-orange-500/40'
              }`}
            >
              <Video className="w-5 h-5 text-zinc-950 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  className={`text-sm sm:text-base font-black uppercase tracking-wide transition-colors ${
                    isAmetista
                      ? 'text-white group-hover:text-[#d4ff59]'
                      : 'text-amber-300 group-hover:text-amber-200'
                  }`}
                >
                  9. TOQUE AQUI PARA ESCOLHER O PROMPT DE MOVIMENTO (GALERIA DE MESTRES)
                </h3>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider shadow-sm ${
                    isAmetista
                      ? 'bg-[#1a1128] text-[#d4ff59] border border-[#d4ff59]/50'
                      : 'bg-amber-400 text-zinc-950'
                  }`}
                >
                  {MASTER_PROMPTS_GALLERY.length} VÍDEOS MESTRES
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              className={`flex items-center gap-1.5 text-zinc-950 font-black px-3.5 py-1.5 rounded-xl border shadow-md ${
                isAmetista
                  ? 'bg-[#d4ff59] border-lime-300 shadow-lime-950/40'
                  : 'bg-gradient-to-r from-orange-500 to-amber-500 border-amber-300 shadow-orange-950/40'
              }`}
            >
              <span className="text-xs">{activeMaster.shortName} ✓</span>
            </div>
            <div
              className={`w-8 h-8 rounded-xl border flex items-center justify-center transition-all ${
                isAmetista
                  ? 'bg-purple-500/20 border-purple-400/50 text-[#d4ff59] group-hover:bg-[#d4ff59] group-hover:text-zinc-950'
                  : 'bg-orange-500/20 border-orange-500/50 text-orange-300 group-hover:bg-orange-500 group-hover:text-zinc-950'
              }`}
            >
              {isPromptsGalleryExpanded ? (
                <ChevronUp className="w-4 h-4 stroke-[3]" />
              ) : (
                <ChevronDown className="w-4 h-4 stroke-[3]" />
              )}
            </div>
          </div>
        </button>

        {isPromptsGalleryExpanded && (
          <div className="p-5 sm:p-6 border-t border-orange-500/30 bg-[#0b0b0c] space-y-5 animate-fade-in">
            {/* MENU SUPERIOR DE ABAS IGUAL À REFERÊNCIA (APENAS MIRROR SELFIE, POV E COM ROSTO) */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleSelectPresentationMode('mirror_selfie')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all cursor-pointer border ${
                  activeMode === 'mirror_selfie'
                    ? 'bg-[#26150b] border-orange-500 text-orange-400 shadow-md shadow-orange-950/50'
                    : 'bg-[#141416] border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    activeMode === 'mirror_selfie' ? 'bg-orange-500' : 'bg-purple-500'
                  }`}
                />
                <span>Sem Rosto</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectPresentationMode('com_rosto')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all cursor-pointer border ${
                  activeMode === 'com_rosto'
                    ? 'bg-[#26150b] border-orange-500 text-orange-400 shadow-md shadow-orange-950/50'
                    : 'bg-[#141416] border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    activeMode === 'com_rosto' ? 'bg-orange-500' : 'bg-amber-500'
                  }`}
                />
                <span>Com Rosto (UGC)</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectPresentationMode('pov')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all cursor-pointer border ${
                  activeMode === 'pov'
                    ? 'bg-[#26150b] border-orange-500 text-orange-400 shadow-md shadow-orange-950/50'
                    : 'bg-[#141416] border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    activeMode === 'pov' ? 'bg-orange-500' : 'bg-pink-500'
                  }`}
                />
                <span>POV</span>
              </button>
            </div>

            {/* CONTADOR DE PROMPTS DA ABA ATIVA */}
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
                {filteredMasterPrompts.length}{' '}
                {filteredMasterPrompts.length === 1 ? 'PROMPT' : 'PROMPTS'}
              </span>
              <span className="text-[11px] text-amber-300/90">
                Passe o mouse sobre o vídeo para visualizar os movimentos e clique para selecionar
              </span>
            </div>

            {/* GRADE 4 POR LINHA ESTILO IMAGEM DE REFERÊNCIA */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {filteredMasterPrompts.map((item) => {
                const isSelected = activeMaster.id === item.id;
                const isPlaying = playingVideoId === item.id;

                return (
                  <div
                    key={item.id}
                    onClick={() => handleSelectMasterPrompt(item)}
                    onMouseEnter={(e) => {
                      const videoEl = e.currentTarget.querySelector('video');
                      if (videoEl) {
                        setPlayingVideoId(item.id);
                        videoEl.play().catch(() => {});
                      }
                    }}
                    onMouseLeave={(e) => {
                      const videoEl = e.currentTarget.querySelector('video');
                      if (videoEl) {
                        videoEl.pause();
                        setPlayingVideoId((prev) => (prev === item.id ? null : prev));
                      }
                    }}
                    className={`group rounded-2xl overflow-hidden bg-[#161618] flex flex-col justify-between transition-all duration-200 cursor-pointer ${
                      isSelected
                        ? 'border-2 border-orange-500 ring-2 ring-orange-500/40 shadow-2xl shadow-orange-950/70 scale-[1.01]'
                        : 'border border-zinc-800/90 hover:border-orange-500/60 hover:shadow-xl'
                    }`}
                  >
                    {/* Área Superior: Vídeo Vertical 9:16 */}
                    <div className="relative aspect-[9/16] w-full bg-black overflow-hidden">
                      <video
                        src={item.videoUrl}
                        muted
                        loop
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover"
                      />

                      {/* Badge Superior Esquerdo: ▶ VÍDEO */}
                      <div className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-[#332010]/90 border border-orange-500/50 text-orange-400 text-[10px] font-black uppercase tracking-wider flex items-center gap-1 backdrop-blur-sm shadow">
                        <span>▶ VÍDEO</span>
                      </div>

                      {/* Círculo Superior Direito: Indicador de Seleção */}
                      <div
                        className={`absolute top-3 right-3 w-7 h-7 rounded-full flex items-center justify-center transition-all shadow-md ${
                          isSelected
                            ? 'bg-orange-500 text-zinc-950 border border-amber-300'
                            : 'bg-black/65 border border-white/15 text-zinc-400'
                        }`}
                      >
                        {isSelected ? (
                          <Check className="w-4 h-4 stroke-[3]" />
                        ) : (
                          <span className="text-[10px] font-bold">{item.number}</span>
                        )}
                      </div>

                      {/* Ícone Play Central (some suavemente enquanto o vídeo reproduz no hover) */}
                      <div
                        className={`absolute inset-0 flex items-center justify-center pointer-events-none transition-opacity duration-200 ${
                          isPlaying ? 'opacity-0' : 'opacity-100'
                        }`}
                      >
                        <div className="w-12 h-12 rounded-full bg-black/55 border border-white/25 flex items-center justify-center text-white backdrop-blur-sm shadow-lg">
                          <Play className="w-5 h-5 fill-white ml-0.5" />
                        </div>
                      </div>
                    </div>

                    {/* Área Inferior: Título, Objetivo e Botão Laranja */}
                    <div className="p-3.5 flex-1 flex flex-col justify-between space-y-3 bg-[#161618]">
                      <div className="space-y-1.5">
                        <h4 className="text-xs sm:text-[13px] font-black text-white uppercase leading-snug">
                          {item.cardTitle}
                        </h4>
                        <p className="text-[11px] text-zinc-400 leading-relaxed">
                          {item.objective}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectMasterPrompt(item);
                        }}
                        className={`w-full py-2.5 px-3 rounded-lg text-xs font-black uppercase tracking-wide flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-zinc-950 border border-amber-300 shadow-md shadow-orange-950/50'
                            : 'bg-[#26160c] hover:bg-[#382010] border border-orange-600/60 text-orange-400'
                        }`}
                      >
                        {isSelected ? (
                          <>
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                            <span>PROMPT SELECIONADO</span>
                          </>
                        ) : (
                          <span>USAR ESTE PROMPT</span>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ─── CARD 10: TOQUE AQUI PARA ESCOLHER SUA MODELO (GALERIA DE MODELOS) ─── */}
      <div
        className={`rounded-2xl transition-all duration-300 overflow-hidden shadow-2xl ${
          isAmetista
            ? selectedModelItem
              ? 'border-2 border-[#d4ff59] bg-gradient-to-br from-[#130b20] via-[#251238] to-[#1a2212] shadow-purple-950/60 ring-2 ring-[#d4ff59]/30'
              : 'border-2 border-purple-400/75 bg-gradient-to-br from-[#130b20] via-[#261139] to-[#120a1e] shadow-purple-950/60 ring-2 ring-purple-500/30'
            : selectedModelItem
            ? 'border-2 border-amber-400 bg-gradient-to-br from-zinc-950 via-zinc-900 to-amber-950/40 shadow-amber-950/60 ring-2 ring-amber-400/30'
            : 'border-2 border-orange-500 bg-gradient-to-br from-zinc-950 via-orange-950/30 to-zinc-950 shadow-orange-950/50 ring-2 ring-orange-500/30'
        }`}
      >
        <div
          role="button"
          tabIndex={0}
          aria-expanded={isModelGalleryExpanded}
          onClick={() => setIsModelGalleryExpanded((prev) => !prev)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setIsModelGalleryExpanded((prev) => !prev);
            }
          }}
          className={`w-full p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 text-left transition-colors cursor-pointer group ${
            isAmetista ? 'hover:bg-purple-500/10' : 'hover:bg-orange-500/10'
          }`}
        >
          <div className="flex items-center gap-3.5">
            <div
              className={`w-11 h-11 rounded-xl text-zinc-950 flex items-center justify-center font-black shadow-lg shrink-0 group-hover:scale-105 transition-transform ${
                isAmetista
                  ? 'bg-[#d4ff59] shadow-lime-950/40'
                  : 'bg-gradient-to-br from-amber-400 via-orange-500 to-amber-600 shadow-orange-500/40'
              }`}
            >
              <UserCheck className="w-5 h-5 text-zinc-950 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  className={`text-sm sm:text-base font-black uppercase tracking-wide transition-colors ${
                    isAmetista
                      ? 'text-white group-hover:text-[#d4ff59]'
                      : 'text-amber-300 group-hover:text-amber-200'
                  }`}
                >
                  10. TOQUE AQUI PARA ESCOLHER SUA MODELO (GALERIA DE MODELOS)
                </h3>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider shadow-sm ${
                    isAmetista
                      ? 'bg-[#1a1128] text-[#d4ff59] border border-[#d4ff59]/50'
                      : 'bg-amber-400 text-zinc-950'
                  }`}
                >
                  {currentModelGallery.length} MODELOS
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                    activeMode === 'com_rosto'
                      ? 'bg-purple-950/70 text-purple-300 border-purple-500/50'
                      : 'bg-emerald-950/70 text-emerald-300 border-emerald-500/50'
                  }`}
                >
                  {activeMode === 'com_rosto' ? 'Galeria Com Rosto (UGC)' : 'Galeria Sem Rosto'}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold hidden sm:inline-block ${
                    isAmetista
                      ? 'bg-pink-500/15 text-pink-300 border border-pink-400/35'
                      : 'bg-orange-500/20 text-orange-300 border border-orange-500/40'
                  }`}
                >
                  {selectedModelItem ? `Padrão: ${selectedModelItem.name}` : 'Dinâmico via Prompt'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label
              onClick={(e) => e.stopPropagation()}
              title="Aplica instruções avançadas de realismo humano corporal e microtextura natural na pele (desmarcado por padrão)"
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer select-none transition-all ${
                form.ultraRealism
                  ? isAmetista
                    ? 'bg-emerald-500/20 border-[#d4ff59]/70 text-[#d4ff59] shadow-sm ring-1 ring-[#d4ff59]/30'
                    : 'bg-emerald-500/20 border-emerald-400/70 text-emerald-300 shadow-sm ring-1 ring-emerald-400/30'
                  : 'bg-zinc-900/90 border-zinc-700 text-zinc-300 hover:border-zinc-500'
              }`}
            >
              <input
                type="checkbox"
                checked={Boolean(form.ultraRealism)}
                onChange={(e) => {
                  const checked = e.target.checked;
                  onChange((prev) => ({ ...prev, ultraRealism: checked }));
                }}
                className="w-3.5 h-3.5 rounded accent-emerald-400 cursor-pointer"
              />
              <span>Ultra Realismo</span>
            </label>

            <label
              onClick={(e) => e.stopPropagation()}
              title="Gera imagem em 2K (1440×2560 px). Desmarcado = 1080×1920 px (padrão). Consome cerca de 2x mais tokens/custo por imagem quando ativo."
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer select-none transition-all ${
                form.use2K
                  ? isAmetista
                    ? 'bg-sky-500/20 border-[#d4ff59]/70 text-[#d4ff59] shadow-sm ring-1 ring-[#d4ff59]/30'
                    : 'bg-sky-500/20 border-sky-400/70 text-sky-300 shadow-sm ring-1 ring-sky-400/30'
                  : 'bg-zinc-900/90 border-zinc-700 text-zinc-300 hover:border-zinc-500'
              }`}
            >
              <input
                type="checkbox"
                checked={Boolean(form.use2K)}
                onChange={(e) => {
                  const checked = e.target.checked;
                  onChange((prev) => ({ ...prev, use2K: checked }));
                }}
                className="w-3.5 h-3.5 rounded accent-sky-400 cursor-pointer"
              />
              <span>Imagem 2K</span>
            </label>

            {selectedModelItem ? (
              <div
                className={`flex items-center gap-1.5 text-zinc-950 font-black px-3 py-1.5 rounded-xl border shadow-md ${
                  isAmetista
                    ? 'bg-[#d4ff59] border-lime-300 shadow-lime-950/40'
                    : 'bg-gradient-to-r from-amber-400 to-orange-500 border-amber-300 shadow-orange-950/40'
                }`}
              >
                <span className="text-xs">{selectedModelItem.name} ✓</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleClearModel();
                  }}
                  className="hover:opacity-75 transition-opacity ml-1 p-0.5 cursor-pointer"
                  title="Desmarcar modelo (sortear automaticamente)"
                >
                  <X className="w-3.5 h-3.5 stroke-[3]" />
                </button>
              </div>
            ) : form.generateModelViaPrompt ? (
              <div className="flex items-center gap-1.5 text-amber-300 font-bold px-3 py-1.5 rounded-xl border border-amber-500/40 bg-amber-950/40 text-xs">
                <span>✨ Gerar via Prompt</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-sky-300 font-bold px-3 py-1.5 rounded-xl border border-sky-500/40 bg-sky-950/40 text-xs">
                <span>🎲 Aleatório (Galeria)</span>
              </div>
            )}
            <div
              className={`w-8 h-8 rounded-xl border flex items-center justify-center transition-all ${
                isAmetista
                  ? 'bg-purple-500/20 border-purple-400/50 text-[#d4ff59] group-hover:bg-[#d4ff59] group-hover:text-zinc-950'
                  : 'bg-orange-500/20 border-orange-500/50 text-orange-300 group-hover:bg-orange-500 group-hover:text-zinc-950'
              }`}
            >
              {isModelGalleryExpanded ? (
                <ChevronUp className="w-4 h-4 stroke-[3]" />
              ) : (
                <ChevronDown className="w-4 h-4 stroke-[3]" />
              )}
            </div>
          </div>
        </div>

        {isModelGalleryExpanded && (
          <div className="p-5 sm:p-6 border-t border-orange-500/30 bg-[#0b0b0c] space-y-5 animate-fade-in">
            {/* Interruptor de Cenário da Modelo (esquerda) vs Cenário da Galeria (direita) em tom azul suave */}
            <div className="p-3.5 rounded-xl bg-zinc-900/60 border border-zinc-800/80 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-xs font-semibold text-zinc-300">Cenário da Composição:</span>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  {(form.modelScenarioSource || 'model') === 'model'
                    ? 'Cenário e pose da modelo preservados 100% idênticos (Modo 2 Fotos).'
                    : 'Modelo inserida em um cenário da galeria de cenários (Modo 3 Fotos).'}
                </p>
              </div>
              {/* Interruptor tipo de luz */}
              <div className="inline-flex items-center p-1 rounded-xl bg-zinc-950 border border-zinc-800/90 shadow-inner">
                <button
                  type="button"
                  onClick={() => onChange((prev) => ({ ...prev, modelScenarioSource: 'model' }))}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                    (form.modelScenarioSource || 'model') === 'model'
                      ? 'bg-blue-600 text-white shadow-sm font-semibold'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                  title="Manter o cenário da modelo (Modo 2 Fotos)"
                >
                  Cenário da Modelo
                </button>
                <button
                  type="button"
                  onClick={() => onChange((prev) => ({ ...prev, modelScenarioSource: 'gallery' }))}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                    form.modelScenarioSource === 'gallery'
                      ? 'bg-blue-600 text-white shadow-sm font-semibold'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                  title="Usar cenário da galeria de cenários (Modo 3 Fotos)"
                >
                  Cenário da Galeria
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-zinc-800">
              <div>
                <span className="text-xs font-bold text-zinc-300 uppercase tracking-wider">
                  Selecione uma modelo da galeria (${currentModelGallery.length} opções disponíveis)
                </span>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  {form.generateModelViaPrompt
                    ? '✨ Modo Gerar via Prompt ATIVO: Uma modelo exclusiva será gerada via IA por descrição textual (sem usar foto fixa), com joias delicadas e calçado combinando.'
                    : selectedModelItem
                    ? 'Por padrão ("Cenário da Modelo"), a modelo e o cenário dela são preservados 100% idênticos, trocando apenas a roupa pelo seu produto.'
                    : `🎲 Modo Automático: Como nenhuma modelo foi selecionada, o app escolherá aleatoriamente uma das ${currentModelGallery.length} modelos e um dos cenários da galeria a cada geração.`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleGenerateViaPrompt}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border ${
                    form.generateModelViaPrompt
                      ? 'bg-amber-500/20 text-amber-300 border-amber-400/60 ring-1 ring-amber-400/40'
                      : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border-zinc-700'
                  }`}
                  title="Gera a modelo puramente via prompt (sem foto de referência de modelo)"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>{form.generateModelViaPrompt ? 'Gerando via Prompt ✓' : 'Desmarcar Modelo (Gerar via Prompt)'}</span>
                </button>

                {(selectedModelItem || form.generateModelViaPrompt) && (
                  <button
                    type="button"
                    onClick={handleClearModel}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-700 transition-colors flex items-center gap-1.5 cursor-pointer"
                    title="Voltar ao modo randômico / aleatório automático"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Aleatório da Galeria</span>
                  </button>
                )}
              </div>
            </div>

            {/* Grid com as modelos */}
            {currentModelGallery.length === 0 && form.influencer === 'Homem' ? (
              <div className="p-6 rounded-xl border border-amber-500/35 bg-amber-950/20 text-center space-y-2">
                <p className="text-xs font-bold text-amber-200 uppercase tracking-wide">
                  Galeria Exclusiva Masculina ({activeMode === 'com_rosto' ? 'Com Rosto UGC' : 'Sem Rosto'})
                </p>
                <p className="text-xs text-zinc-300">
                  As modelos femininas ficam ocultas quando Homem está marcado. Envie as fotos dos modelos masculinos para adicionarmos aqui — enquanto isso, a geração masculina via prompt já funciona de frente normalmente.
                </p>
              </div>
            ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5">
              {currentModelGallery.map((item) => {
                const isSelected = selectedModelItem?.id === item.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => handleSelectModel(item)}
                    className={`relative rounded-xl overflow-hidden cursor-pointer transition-all duration-200 group border flex flex-col ${
                      isSelected
                        ? isAmetista
                          ? 'border-[#d4ff59] ring-2 ring-[#d4ff59] shadow-lg shadow-purple-950/80 bg-zinc-900'
                          : 'border-amber-400 ring-2 ring-amber-400 shadow-lg shadow-orange-950/80 bg-zinc-900'
                        : 'border-zinc-800 hover:border-zinc-600 bg-zinc-950'
                    }`}
                  >
                    <div className="relative aspect-[9/16] bg-zinc-900 overflow-hidden">
                      <img
                        src={item.fullUrl}
                        alt={item.name}
                        className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                        loading="lazy"
                      />
                      <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/80 backdrop-blur-sm text-[10px] font-black text-amber-300 border border-amber-400/30">
                        #{String(item.number).padStart(2, '0')}
                      </div>
                      {isSelected && (
                        <div className="absolute top-2 right-2 p-1 rounded-full bg-emerald-500 text-black shadow-md">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                      )}
                    </div>

                    <div className="p-2.5 flex-1 flex flex-col justify-between">
                      <div>
                        <h4 className="text-xs font-black text-white group-hover:text-amber-300 transition-colors line-clamp-1">
                          {item.name}
                        </h4>
                        <p className="text-[10px] text-zinc-400 mt-1 line-clamp-2">
                          {item.description}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectModel(item);
                        }}
                        className={`w-full mt-2.5 py-1.5 px-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-zinc-950 border border-amber-300 shadow-sm'
                            : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700'
                        }`}
                      >
                        {isSelected ? 'SELECIONADA ✓' : 'ESCOLHER'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            )}
          </div>
        )}
      </div>

      {/* ─── BARRA DE PROGRESSO COM ANIMAÇÃO IGUAL AO MODO PRODUTOS 2.0 ─── */}
      {isProcessing && (
        <div ref={progressBarSectionRef}>
          <ProgressBar
            currentStep="generating_images"
            progressPercent={progressPercent}
            statusMessage={statusMessage || 'Gerando vídeo no Modo Ana Maria...'}
          />
        </div>
      )}

      {/* ─── BOTÃO DE AÇÃO: RESOLVER PENDÊNCIAS (OPACO/AMARELO E ROLÁVEL ATÉ O TOPO) → GERAR VÍDEO ─── */}
      <div ref={actionButtonSectionRef} className="pt-2 space-y-3">
        {approvalWarning && (
          <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-400/60 text-amber-200 text-xs sm:text-sm font-bold flex items-center gap-2.5 animate-pulse shadow-lg">
            <AlertCircle className="w-5 h-5 shrink-0 text-amber-400" />
            <span>{approvalWarning}</span>
          </div>
        )}

        <button
          ref={generateButtonRef}
          type="button"
          onClick={() => {
            if (isProcessing || isUploading || isRecordingMic || isRecordingShoeMic) return;
            if (typeof document !== 'undefined') {
              (document.activeElement as HTMLElement | null)?.blur?.();
            }
            const pendingStep = getTopmostPendingStep();
            if (pendingStep) {
              isGuidedResolveActiveRef.current = true;
              lastGuidedStepKeyRef.current = pendingStep.key;
              setScrollFocusField(pendingStep.key);
              setApprovalWarning(pendingStep.warning);
              window.requestAnimationFrame(() =>
                scrollSmoothlyToCenter(pendingStep.getTargetElement())
              );
              return;
            }
            isGuidedResolveActiveRef.current = false;
            lastGuidedStepKeyRef.current = null;
            setApprovalWarning('');
            setScrollFocusField(null);
            onSubmit();
          }}
          className={`w-full py-4 px-6 rounded-2xl font-black text-sm sm:text-base flex items-center justify-center gap-3 transition-all ${
            isProcessing || isUploading
              ? 'bg-zinc-800/80 border border-zinc-700 text-zinc-300 opacity-75 cursor-wait'
              : isRecordingMic || isRecordingShoeMic
              ? 'bg-rose-500/20 border-2 border-rose-400/70 text-rose-200 cursor-pointer'
              : canSubmit
              ? `bg-gradient-to-r from-emerald-600 via-teal-600 to-sky-600 hover:from-emerald-500 hover:via-teal-500 hover:to-sky-500 text-white shadow-xl shadow-emerald-950/50 cursor-pointer ${
                  scrollHighlightGenerate
                    ? 'ring-4 ring-emerald-300/80 ring-offset-2 ring-offset-zinc-950 scale-[1.01]'
                    : ''
                }`
              : 'bg-amber-500/20 hover:bg-amber-500/30 border-2 border-amber-400/75 text-amber-200 shadow-lg shadow-amber-950/30 cursor-pointer'
          }`}
        >
          {isRecordingMic || isRecordingShoeMic ? (
            <>
              <Square className="w-5 h-5 fill-rose-400 text-rose-400 animate-pulse" />
              <span>Gravação de voz ativa — Pare o microfone (⏹) para liberar o botão</span>
            </>
          ) : isProcessing ? (
            <>
              <Sparkles className="w-5 h-5 animate-spin" />
              <span>Gerando Vídeo...</span>
            </>
          ) : isUploading ? (
            <>
              <RefreshCw className="w-5 h-5 animate-spin" />
              <span>Carregando fotos...</span>
            </>
          ) : hasPendingApprovals ? (
            <>
              <AlertCircle className="w-5 h-5 text-amber-300" />
              <span>RESOLVER PENDÊNCIAS</span>
            </>
          ) : (
            <>
              <Sparkles className="w-5 h-5" />
              <span>Gerar Vídeo</span>
            </>
          )}
        </button>

        {hasPendingApprovals && !isProcessing && (
          <p className="text-center text-xs text-amber-300/90 font-semibold">
            {(() => {
              const pendingLabels = [
                !isPhotosReady ? 'Fotos de Referência' : '',
                !isProductCodeReady ? 'Link/Código do Produto' : '',
                !isProductInfoFilled
                  ? 'Informações do Produto'
                  : hasInfoDivergencePending
                  ? 'Divergência entre Foto e Descrição'
                  : '',
                !isInfluencerReady ? 'Influenciador / Modelo' : '',
                hasNameDivergencePending
                  ? 'Divergência entre Foto e Nome da Peça'
                  : !isNameReady
                  ? 'Nome da Peça'
                  : '',
                !isFabricReady ? 'Tipo de Tecido' : '',
                !isPocketsReady ? 'Bolsos' : '',
                !isElastaneReady ? 'Elastano' : '',
                !isShoeReady ? 'Tipo de Calçado' : '',
                !isThematicReady ? 'Cenário Temático Masculino' : '',
              ]
                .filter(Boolean)
                .join(', ')
                .replace(/, ([^,]*)$/, ' e $1');
              return pendingLabels
                ? `⚠️ Pendências abertas (${pendingLabels}). Toque em RESOLVER PENDÊNCIAS para ir direto ao campo superior.`
                : '⚠️ Toque em RESOLVER PENDÊNCIAS para conferir os campos obrigatórios acima.';
            })()}
          </p>
        )}

        {(isRecordingMic || isRecordingShoeMic) && (
          <p className="text-center text-xs text-amber-300 font-semibold flex items-center justify-center gap-1.5 mt-2 animate-pulse">
            <Mic className="w-3.5 h-3.5 animate-bounce text-rose-400" />
            Ditado de voz ativo. Pause a gravação no microfone para liberar a geração do vídeo.
          </p>
        )}
      </div>
    </div>
  );
};
