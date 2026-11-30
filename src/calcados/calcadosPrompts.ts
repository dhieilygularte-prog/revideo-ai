import {
  CalcadosClothingOption,
  CalcadosFormState,
  CalcadosMasterId,
  CalcadosPresentationMode,
} from './types';
import { analyzeCalcadosProductInfo } from './calcadosProductInfo';
import {
  getCalcadosMasterPromptById,
  PROMPT_11_94K_KLING_2_5_TURBO,
} from './calcadosMasterPromptsData';
import { getCalcadosScenarioById } from './calcadosScenarioData';

export interface CalcadosClothingDescriptor {
  id: CalcadosClothingOption;
  label: string;
  shortDesc: string;
  promptPt: string;
  promptEn: string;
}

export const CALCADOS_CLOTHING_OPTIONS: CalcadosClothingDescriptor[] = [
  {
    id: 'calca_tatica',
    label: 'Calça Tática / Trilha',
    shortDesc: 'Calça tática cargo / ripstop de trilha',
    promptPt: 'calça tática / trilha em ripstop ou sarja militar reforçada (verde oliva, cáqui ou preto fosco), bolsos utilitários cargo e barra ajustada sobre o cano do coturno/bota',
    promptEn: 'rugged tactical cargo outdoor trail pants in matte ripstop fabric (olive drab, coyote tan or tactical black) with clean straight leg cuff falling over the tactical boot shaft',
  },
  {
    id: 'calca_jeans_country',
    label: 'Calça Jeans Country',
    shortDesc: 'Calça jeans corte country/bootcut tradicional',
    promptPt: 'calça jeans country masculina/feminina tradicional em denim índigo ou escuro corte reto/bootcut com costuras contrastantes e barra alinhada sobre o cano da bota country/botina',
    promptEn: 'classic western bootcut indigo denim jeans with traditional contrast stitching and straight leg hem neatly covering the top collar of the western/country boot',
  },
  {
    id: 'calca_social',
    label: 'Calça Social / Alfaiataria',
    shortDesc: 'Calça de alfaiataria estruturada elegante',
    promptPt: 'calça social de alfaiataria estruturada em tecido plano fosco (preto, chumbo, azul-marinho ou bege) com vinco limpo e barra perfeita para sapato social/mocassim/scarpin',
    promptEn: 'tailored formal dress trousers in smooth matte suiting fabric (charcoal, black, navy or beige) with sharp front crease and clean hem suited to dress footwear',
  },
  {
    id: 'calca_jeans',
    label: 'Calça Jeans Casual',
    shortDesc: 'Calça jeans casual urbana versátil',
    promptPt: 'calça jeans casual moderna corte reto/slim em lavagem índigo ou azul médio natural sem rasgos exagerados, combinando harmoniosamente com o calçado',
    promptEn: 'clean modern casual straight/slim denim jeans in natural medium or dark indigo wash paired harmoniously with the footwear',
  },
  {
    id: 'bermuda',
    label: 'Bermuda / Short',
    shortDesc: 'Bermuda de sarja, jeans ou short esportivo',
    promptPt: 'bermuda casual em sarja, moletom ou tecido esportivo respirável deixando canela e tornozelos aparentes com meias discretas ou sem meia aparecendo, ideal para tênis esportivo ou chinelo',
    promptEn: 'clean knee-length chino or athletic training shorts exposing natural calves/ankles above the sneaker or slide footwear',
  },
  {
    id: 'calca_cargo_jogger',
    label: 'Calça Cargo / Jogger',
    shortDesc: 'Calça streetwear cargo ou jogger moderna',
    promptPt: 'calça jogger ou cargo streetwear em sarja ou moletom estruturado com punho ou barra afunilada destacando totalmente o visual do sneaker/tênis nos pés',
    promptEn: 'modern streetwear cargo or tapered jogger pants with clean ankle cuff that frames and highlights the sneaker silhouette on the feet',
  },
  {
    id: 'vestido_saia',
    label: 'Vestido / Saia',
    shortDesc: 'Vestido midi/casual ou saia feminina combinando',
    promptPt: 'barra de saia ou vestido feminino elegante em tecido fluido ou jeans, valorizando as pernas e destacando o calçado feminino nos pés com naturalidade',
    promptEn: 'feminine casual/midi skirt or dress hem falling naturally around the lower legs, clearly showcasing the women’s footwear worn on the feet',
  },
  {
    id: 'outro',
    label: 'Outro',
    shortDesc: 'Digite manualmente a roupa combinando',
    promptPt: 'peça inferior personalizada especificada pelo usuário combinando perfeitamente com o calçado',
    promptEn: 'user-specified lower-body outfit harmonizing cleanly with the footwear',
  },
];

function normalizeText(text: string): string {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function resolveAutoClothingOptionByShoeName(
  shoeName: string,
  productInfo = '',
  influencer?: 'Mulher' | 'Homem' | null
): CalcadosClothingOption {
  const combined = normalizeText(`${shoeName} ${productInfo}`);
  if (!combined) return 'calca_jeans';

  if (/\b(coturno\s+tatico|bota\s+tatica|coturno\s+militar|bota\s+militar|trilha|adventure|trekking|militar)\b/.test(combined)) {
    return 'calca_tatica';
  }
  if (/\bcoturno\b/.test(combined) && influencer !== 'Mulher') {
    return 'calca_tatica';
  }
  if (/\b(bota\s+country|botina\s+country|texana|country|rodeio|western|botina|bota\s+chelsea|chelsea)\b/.test(combined)) {
    return 'calca_jeans_country';
  }
  if (/\b(sapato\s+social|derby|oxford|mocassim|loafer|scarpin|alfaiataria)\b/.test(combined)) {
    return 'calca_social';
  }
  if (/\b(chinelo|slide|papete|tenis\s+(?:de\s+)?corrida|tenis\s+running|tenis\s+esportivo|corrida|academia|treino|caminhada)\b/.test(combined)) {
    return 'bermuda';
  }
  if (/\b(sneaker|chunky|streetwear|skate)\b/.test(combined)) {
    return 'calca_cargo_jogger';
  }
  if (
    influencer === 'Mulher' &&
    /\b(sandalia|rasteirinha|sapatilha|mule|tamanco|bota\s+cano\s+longo|over\s*the\s*knee|montaria|salto\s+alto|salto\s+bloco|salto\s+fino)\b/.test(combined)
  ) {
    return 'vestido_saia';
  }
  if (/\b(rasteirinha|sapatilha|sandalia\s+(?:de\s+)?salto|salto\s+alto)\b/.test(combined)) {
    return 'vestido_saia';
  }

  return 'calca_jeans';
}

export function detectClothingCategory(
  clothingOption?: CalcadosClothingOption | '',
  customClothingText?: string
): { labelPt: string; promptPt: string; promptEn: string } {
  const found = CALCADOS_CLOTHING_OPTIONS.find((item) => item.id === clothingOption);
  if (clothingOption === 'outro' && customClothingText?.trim()) {
    const clean = customClothingText.trim();
    return {
      labelPt: clean,
      promptPt: `${clean} perfeitamente combinando com o estilo do calçado apresentado`,
      promptEn: `stylish ${clean} coordinated cleanly with the footwear style`,
    };
  }
  if (found) {
    return {
      labelPt: found.label,
      promptPt: found.promptPt,
      promptEn: found.promptEn,
    };
  }
  const fallback = CALCADOS_CLOTHING_OPTIONS[3]; // Calça Jeans Casual
  return {
    labelPt: fallback.label,
    promptPt: fallback.promptPt,
    promptEn: fallback.promptEn,
  };
}

export function buildCalcadosImagePrompt(params: {
  form: CalcadosFormState;
  colorLabel?: string;
  selectedScenarioId?: string;
  selectedScenarioNumber?: number;
  photoCount?: number;
}): string {
  const { form, colorLabel, selectedScenarioId, photoCount = 1 } = params;
  const shoeName = (form.productName || 'Calçado').trim();
  const materialInfo = analyzeCalcadosProductInfo(form.productInfo, form.materialType, shoeName);
  const clothing = detectClothingCategory(form.selectedClothingOption, form.customClothingText);
  const scenario = getCalcadosScenarioById(selectedScenarioId || form.selectedScenarioId);
  const isFemale = form.influencer === 'Mulher';
  const isPlusSize = form.bodyType === 'plus_size';

  const colorDirective =
    colorLabel && colorLabel !== 'Cor Principal'
      ? `Target footwear colorway/variant: "${colorLabel}". Match ONLY this exact color variation shown in the uploaded footwear product photo(s).`
      : 'Match the exact colorway shown in the uploaded footwear product photo(s).';

  const handsPersona = isFemale
    ? isPlusSize
      ? 'authentic Brazilian adult woman hands/forearms with plus-size proportion, natural skin texture, feminine wrists'
      : 'authentic Brazilian adult woman hands/forearms with natural skin texture, slim feminine wrists'
    : isPlusSize
    ? 'authentic Brazilian adult man hands/forearms with fuller/plus-size build, natural skin texture'
    : 'authentic Brazilian adult man hands/forearms with natural skin texture and realistic proportions';

  const legsDirective = scenario?.hasVisibleFeet
    ? `CRITICAL FULL-SCENE REPLACEMENT (SCENARIO WITH VISIBLE FEET): This base scenario shows the footwear in MULTIPLE places — (A) held in hand in foreground, (B) second shoe resting on surface/open box, AND (C) both left and right feet visible at the bottom of the frame wearing the shoes! You MUST replace ALL visible footwear in (A), (B), AND (C) so EVERY single shoe/boot in the image is 100% the EXACT SAME uploaded footwear (${shoeName}), matching left/right orientation naturally! Simultaneously replace the visible pants/lower garment on the legs to cleanly wear: ${clothing.promptEn} (adapted for ${isFemale ? 'Brazilian woman' : 'Brazilian man'}, ${isPlusSize ? 'plus-size' : 'regular'} leg proportions), with hems resting naturally over the replaced footwear.`
    : `Replace EVERY visible shoe in the base scenario — both (A) the main shoe held up close in the hands AND (B) the companion shoe displayed in the background on the counter/table/box — so BOTH show the exact uploaded footwear (${shoeName}) 1:1 with realistic 3D contact shadows on the countertop.`;

  const parts = [
    `PHOTOREALISTIC VERTICAL 9:16 TIKTOK SHOP E-COMMERCE FOOTWEAR SHOWCASE PHOTO.`,
    `BASE ENVIRONMENT LOCK: Reference Image 1 is the EXACT environment base (${scenario ? `${scenario.name} — ${scenario.description}` : 'chosen showcase environment'}). Preserve Reference Image 1's background room/store, countertop/marble/wood table, open box/tissue paper, lighting, camera framing, and natural hand-holding composition 100% faithfully.`,
    `MULTI-INSTANCE 1:1 FOOTWEAR REPLACEMENT (CRITICAL): Reference Image(s) ${photoCount > 1 ? `2..${photoCount + 1}` : '2'} show the TARGET FOOTWEAR PRODUCT (${shoeName}). ${colorDirective}`,
    legsDirective,
    `PRODUCT FIDELITY LOCK: Preserve the uploaded footwear's exact silhouette, shaft height, toe shape, ${materialInfo.compactLineEn}, stitch lines, embossing/logos, eyelets/laces/side elastic/zippers, midsole stitching/welt, and lugged/smooth outsole profile 1:1. Do NOT invent new buckles, change sole color, alter branding text, or distort perspective.`,
    `HANDS & PERSONA COHERENCE: Adapt hands/wrists naturally to ${handsPersona} with authentic skin tones and lifelike grip tension (zero distorted fingers or extra digits).`,
    form.ultraRealism
      ? `ULTRA REALISM: Natural smartphone camera sensor grain, genuine leather/suede/mesh micro-pores, crisp natural stitch thread texture, soft ambient store lighting, zero plastic AI smoothness.`
      : `Real smartphone UGC photography style, sharp focus on the footwear texture, natural lighting.`,
    form.additionalInstructions?.trim()
      ? `USER ADDITIONAL INSTRUCTIONS: ${form.additionalInstructions.trim()}`
      : '',
  ].filter(Boolean);

  return parts.join('\n\n');
}

export function buildCalcadosVideoPrompt(params: {
  form: CalcadosFormState;
  colorLabel?: string;
  selectedMasterId?: CalcadosMasterId;
  maxChars?: number;
}): { fullPrompt: string; concisePrompt: string } {
  const master = getCalcadosMasterPromptById(params.selectedMasterId || params.form.selectedMasterId);
  const fullPrompt = master.fullKlingPrompt;
  const maxChars = params.maxChars;
  if (maxChars && fullPrompt.length > maxChars) {
    return {
      fullPrompt,
      concisePrompt: `${fullPrompt.slice(0, maxChars - 3).trim()}...`,
    };
  }
  return {
    fullPrompt,
    concisePrompt: fullPrompt,
  };
}

export function resolveCalcadosKlingPrompt(_params?: {
  productName?: string;
  presentationMode?: CalcadosPresentationMode | string;
}): string {
  return PROMPT_11_94K_KLING_2_5_TURBO;
}
