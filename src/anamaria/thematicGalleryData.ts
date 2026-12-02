import {
  AnaMariaAgeGroup,
  AnaMariaBodyType,
  AnaMariaPresentationMode,
  AnaMariaSkinTone,
  AnaMariaThematicCategory,
} from './types';

export type ThematicModeFolder = 'sem_rosto' | 'com_rosto';

export interface AnaMariaThematicModelItem {
  id: string;
  number: number;
  title: string;
  category: AnaMariaThematicCategory;
  modeFolder: ThematicModeFolder;
  bodyType: AnaMariaBodyType;
  ageGroup: AnaMariaAgeGroup;
  skinTone: AnaMariaSkinTone;
  thumbUrl: string;
  fullUrl: string;
}

export interface ThematicCategoryOption {
  id: AnaMariaThematicCategory;
  label: string;
  subtitle: string;
}

export const THEMATIC_CATEGORY_OPTIONS: ThematicCategoryOption[] = [
  {
    id: 'tatico',
    label: 'Tático / Militar',
    subtitle: 'Tático, militar, trilha e acampamento',
  },
  {
    id: 'country',
    label: 'Country',
    subtitle: 'Country, texano, rodeio e sertanejo',
  },
  {
    id: 'social',
    label: 'Social Chique',
    subtitle: 'Social, alfaiataria e calças casuais/sarja',
  },
  {
    id: 'casual',
    label: 'Camisas Casuais',
    subtitle: 'Camisas casuais, camisetas e bermudas',
  },
];

type DemographicSpec = [number, AnaMariaBodyType, AnaMariaAgeGroup, AnaMariaSkinTone];

function buildCategoryItems(
  category: AnaMariaThematicCategory,
  modeFolder: ThematicModeFolder,
  specs: DemographicSpec[]
): AnaMariaThematicModelItem[] {
  return specs.map(([number, bodyType, ageGroup, skinTone]) => ({
    id: `thematic_${category}_${modeFolder}_${number}`,
    number,
    title: `Modelo ${number}`,
    category,
    modeFolder,
    bodyType,
    ageGroup,
    skinTone,
    thumbUrl: `/models/thematic/${category}/${modeFolder}/thumbnails/${number}.webp`,
    fullUrl: `/models/thematic/${category}/${modeFolder}/${number}.jpg`,
  }));
}

const COUNTRY_SPECS: DemographicSpec[] = [
  [1, 'normal', 'adulto', 'branco'],
  [2, 'normal', 'adulto', 'preto'],
  [3, 'plus_size', 'adulto', 'branco'],
  [4, 'plus_size', 'adulto', 'preto'],
  [5, 'plus_size', 'idoso', 'branco'],
  [6, 'plus_size', 'idoso', 'preto'],
  [7, 'normal', 'idoso', 'branco'],
  [8, 'normal', 'idoso', 'preto'],
];

const TATICO_SPECS: DemographicSpec[] = [
  [1, 'normal', 'adulto', 'branco'],
  [2, 'normal', 'adulto', 'preto'],
  [3, 'normal', 'idoso', 'branco'],
  [4, 'normal', 'idoso', 'preto'],
  [5, 'plus_size', 'adulto', 'branco'],
  [6, 'plus_size', 'adulto', 'preto'],
  [7, 'plus_size', 'idoso', 'branco'],
  [8, 'plus_size', 'idoso', 'preto'],
];

const SOCIAL_SPECS: DemographicSpec[] = [
  [1, 'normal', 'adulto', 'branco'],
  [2, 'normal', 'adulto', 'preto'],
  [3, 'normal', 'idoso', 'branco'],
  [4, 'normal', 'idoso', 'preto'],
  [5, 'plus_size', 'idoso', 'preto'],
  [6, 'plus_size', 'idoso', 'branco'],
  [7, 'plus_size', 'adulto', 'branco'],
  [8, 'plus_size', 'adulto', 'preto'],
];

const CASUAL_SPECS: DemographicSpec[] = [
  [1, 'normal', 'adulto', 'branco'],
  [2, 'normal', 'adulto', 'preto'],
  [3, 'normal', 'idoso', 'preto'],
  [4, 'plus_size', 'adulto', 'branco'],
];

export const THEMATIC_GALLERIES: Record<
  AnaMariaThematicCategory,
  { sem_rosto: AnaMariaThematicModelItem[]; com_rosto: AnaMariaThematicModelItem[] }
> = {
  country: {
    sem_rosto: buildCategoryItems('country', 'sem_rosto', COUNTRY_SPECS),
    com_rosto: buildCategoryItems('country', 'com_rosto', COUNTRY_SPECS),
  },
  tatico: {
    sem_rosto: buildCategoryItems('tatico', 'sem_rosto', TATICO_SPECS),
    com_rosto: [],
  },
  social: {
    sem_rosto: buildCategoryItems('social', 'sem_rosto', SOCIAL_SPECS),
    com_rosto: [],
  },
  casual: {
    sem_rosto: buildCategoryItems('casual', 'sem_rosto', CASUAL_SPECS),
    com_rosto: [],
  },
};

export const ALL_THEMATIC_MODELS: AnaMariaThematicModelItem[] = [
  ...THEMATIC_GALLERIES.country.sem_rosto,
  ...THEMATIC_GALLERIES.country.com_rosto,
  ...THEMATIC_GALLERIES.tatico.sem_rosto,
  ...THEMATIC_GALLERIES.social.sem_rosto,
  ...THEMATIC_GALLERIES.casual.sem_rosto,
];

function normalizeText(raw?: string): string {
  return (raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectMaleThematicCategory(
  productName?: string,
  productInfo?: string
): AnaMariaThematicCategory {
  const nameNorm = normalizeText(productName);
  const infoNorm = normalizeText(productInfo);
  const combined = `${nameNorm} ${infoNorm}`.trim();
  if (!combined) return 'casual';

  const taticoRx =
    /\b(tatic[oa]s?|militar(?:es)?|acampamento|camping|trilha|trekking|outdoor|rip\s*stop|camuflad[oa]|operacional|combat|exercito|cargo\s+tatica)\b/i;
  if (taticoRx.test(nameNorm) || taticoRx.test(combined)) {
    return 'tatico';
  }

  const countryRx =
    /\b(country|texan[oa]s?|rodeio|sertanej[oa]s?|western|cowboy|vaquejada|botina|peao)\b/i;
  if (countryRx.test(nameNorm) || countryRx.test(combined)) {
    return 'country';
  }

  const bermudaOrSportRx = /\b(bermuda|short|shorts|moletom|jogger)\b/i;
  const socialRx =
    /\b(social|sociais|alfaiataria|terno|blazer|executiv[oa]|escritorio|chino|calca\s+sarja|calca\s+jeans|calca\s+casual|calca\s+slim|calca\s+reta|calca\s+masculina|calca)\b/i;

  if (!bermudaOrSportRx.test(nameNorm) && socialRx.test(nameNorm)) {
    return 'social';
  }
  if (!bermudaOrSportRx.test(combined) && socialRx.test(combined)) {
    return 'social';
  }

  return 'casual';
}

export function getThematicGalleryItems(
  category: AnaMariaThematicCategory,
  presentationMode?: AnaMariaPresentationMode
): { items: AnaMariaThematicModelItem[]; usingFallbackSemRosto: boolean } {
  const bucket = THEMATIC_GALLERIES[category] || THEMATIC_GALLERIES.casual;
  const wantsFace = presentationMode === 'com_rosto';
  if (wantsFace && bucket.com_rosto.length > 0) {
    return { items: bucket.com_rosto, usingFallbackSemRosto: false };
  }
  return {
    items: bucket.sem_rosto,
    usingFallbackSemRosto: wantsFace && bucket.com_rosto.length === 0,
  };
}

export function findMatchingThematicModel(
  items: AnaMariaThematicModelItem[],
  bodyType: AnaMariaBodyType = 'normal',
  ageGroup: AnaMariaAgeGroup = 'adulto',
  skinTone: AnaMariaSkinTone = 'branco'
): AnaMariaThematicModelItem | undefined {
  if (!items || items.length === 0) return undefined;
  let best = items[0];
  let bestScore = -1;
  for (const item of items) {
    const score =
      (item.bodyType === bodyType ? 4 : 0) +
      (item.skinTone === skinTone ? 2 : 0) +
      (item.ageGroup === ageGroup ? 1 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = item;
    }
  }
  return best;
}

export function getThematicModelById(
  id?: string | null
): AnaMariaThematicModelItem | undefined {
  if (!id) return undefined;
  return ALL_THEMATIC_MODELS.find((m) => m.id === id);
}

export function parseThematicModelId(id?: string | null): {
  category: AnaMariaThematicCategory;
  modeFolder: ThematicModeFolder;
  number: number;
} | null {
  if (!id) return null;
  const m = id
    .trim()
    .match(/^thematic_(tatico|country|social|casual)_(sem_rosto|com_rosto)_(\d+)$/);
  if (!m) return null;
  return {
    category: m[1] as AnaMariaThematicCategory,
    modeFolder: m[2] as ThematicModeFolder,
    number: Number(m[3]),
  };
}

export function getThematicCategoryLabel(category?: AnaMariaThematicCategory | null): string {
  return THEMATIC_CATEGORY_OPTIONS.find((c) => c.id === category)?.label || 'Temático';
}
