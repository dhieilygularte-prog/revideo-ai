import { TokenUsageStats } from '../types';

export type AnaMariaInfluencer = 'Mulher' | 'Homem';
export type AnaMariaBodyType = 'normal' | 'plus_size';
export type AnaMariaAgeGroup = 'adulto' | 'idoso';
export type AnaMariaSkinTone = 'branco' | 'preto';
export type AnaMariaThematicCategory = 'tatico' | 'country' | 'social' | 'casual';
export type AnaMariaImageModel =
  | 'seedream_5_0_pro'
  | 'openai';
export type AnaMariaVideoPromptLimit = 'unlimited' | '5000' | '2500';
export type AnaMariaShoeCategory = 'A_CHINELO' | 'B_TENIS' | 'C_OUTRO';
export type AnaMariaShoeOption =
  | 'sandalia_salto'
  | 'sandalia_flatform'
  | 'scarpin'
  | 'tenis'
  | 'coturno'
  | 'sapato_social'
  | 'chinelo_masculino'
  | 'outro';
export type AnaMariaPresentationMode = 'mirror_selfie' | 'pov' | 'com_rosto';
export type AnaMariaTheme = 'fogo' | 'ametista';
export type AnaMariaMasterId =
  | 'mestra_ana_maria'
  | 'mestra_iara'
  | 'mestra_duda'
  | 'mestra_nay'
  | 'mestra_catza'
  | 'pov_cinta_85k'
  | 'pov_blusinhas_13k';

export type AnaMariaAuditColorStatus = 'green' | 'yellow' | 'orange' | 'red';

export interface AnaMariaAuditCriterion {
  name: string;
  score: number;
  status: AnaMariaAuditColorStatus;
  issue?: string;
}

export interface AnaMariaAudit {
  score: number;
  status: AnaMariaAuditColorStatus;
  label: string;
  issues: string[];
  criteria?: AnaMariaAuditCriterion[];
  correctionPrompt?: string;
}

export interface AnaMariaFormState {
  productLink?: string; // Link do produto colado pelo usuário (obrigatório para extrair o código)
  productCode?: string; // Código numérico extraído do link do produto (ex.: 1738033535848712115)
  productVideoUrl?: string; // Link opcional do vídeo do produto para acesso rápido e exportação no .txt
  productInfo?: string; // Informações obrigatórias do produto (tecido ou bloco de texto completo)
  productName: string;
  referencePhotos: string[]; // até 10 fotos da mesma cor em múltiplos ângulos e detalhes
  extraColorPhotos?: string[]; // fotos em cores diferentes para "Gerar em nova cor"
  influencer: AnaMariaInfluencer; // Padrão: 'Mulher'
  isInfluencerPending?: boolean; // true quando nem foto nem descrição identificaram claramente Homem/Mulher (aguarda clique manual)
  isInfluencerAutoDetected?: boolean; // true quando o app identificou automaticamente o gênero pela descrição ou pela foto
  bodyType: AnaMariaBodyType; // Padrão: 'normal'
  ageGroup?: AnaMariaAgeGroup; // Padrão: 'adulto'
  skinTone?: AnaMariaSkinTone; // Padrão: 'branco'
  thematicCategory?: AnaMariaThematicCategory; // Cenário temático masculino (tatico | country | social | casual)
  isThematicCategoryApproved?: boolean; // true quando o usuário aprova ou escolhe ativamente o cenário temático
  selectedThematicModelIds?: string[]; // IDs selecionados na galeria temática masculina (1 ou múltiplos)
  isThematicSelectionManual?: boolean; // true quando o usuário clicou manualmente na galeria temática
  useThematicGallery?: boolean; // Padrão: false (opcional ao ativar no card temático)
  additionalInstructions: string; // Prioridade máxima
  imageModel: AnaMariaImageModel; // Padrão: 'openai'
  videoPromptLimit: AnaMariaVideoPromptLimit; // Padrão: 'unlimited'
  presentationMode?: AnaMariaPresentationMode; // Padrão: 'mirror_selfie'
  selectedMasterId?: AnaMariaMasterId; // Padrão: 'mestra_ana_maria'
  isManualMasterSelection?: boolean; // true se usuário clicou manualmente na galeria de prompts
  selectedScenarioId?: string; // ID do cenário escolhido da vitrine (ex.: 'cenario_0')
  selectedScenarioIds?: string[]; // Múltiplos cenários escolhidos no Item 8 (batch de cenários)
  selectedScenarioNumber?: number; // Número do cenário escolhido (1 a 25)
  selectedScenarioUrl?: string; // URL da imagem cheia
  selectedScenarioBase64?: string; // Base64 da imagem cheia para inpainting
  selectedModelGalleryId?: string; // ID da modelo escolhida no Item 10 (ex.: 'modelo_1_ana_maria')
  selectedModelGalleryNumber?: number; // Número da modelo (1 a 25)
  selectedModelGalleryUrl?: string; // URL da imagem da modelo
  selectedModelGalleryBase64?: string; // Base64 da imagem da modelo
  modelScenarioSource?: 'model' | 'gallery'; // Padrão: 'model' (cenário da própria modelo), 'gallery' (cenário da galeria de cenários)
  generateModelViaPrompt?: boolean; // Se verdadeiro, gera a modelo puramente via prompt (sem foto de referência da modelo)
  sameModelForAllColors?: boolean; // Padrão: false (Não) -> gera cada cor com uma modelo diferente da galeria
  sameScenarioForAllColors?: boolean; // Padrão: false (Não) -> a cada nova cor escolhe um novo cenário da galeria
  generateOneColorAtATime?: boolean; // Padrão: false (Não) -> gera todas as cores anexadas de uma vez
  eclecticMode?: boolean; // Padrão: true (Sim) -> prioriza as modelos 13, 01, 27, 25, 22, 18, 10, 15, 14 e 12 de forma randômica
  ultraRealism?: boolean; // Padrão: false (Desmarcado) -> aplica prompt de hiper-realismo humano corporal nas fotos geradas
  use2K?: boolean; // Padrão: false (Desmarcado, 1080x1920) -> quando true gera em 2K (1440x2560)
  isProductNameApproved?: boolean; // true quando o usuário aprova ou edita ativamente o nome da peça
  fabricType?: string; // Tipo de tecido identificado automaticamente ou preenchido/editado pelo usuário
  isFabricTypeApproved?: boolean; // true quando o usuário aprova ou edita ativamente o tipo de tecido
  hasPockets?: boolean | null; // true = 'Com Bolsos', false = 'Sem Bolsos', null/undefined = não preenchido/pendente
  isPocketsAutoDetected?: boolean; // true quando identificado automaticamente pela foto/descrição
  isPocketsApproved?: boolean; // true quando o usuário aprova ou seleciona manualmente Com Bolsos / Sem Bolsos
  hasElastane?: boolean | null; // true = 'Com Elastano', false = 'Sem Elastano', null/undefined = não preenchido/pendente
  isElastaneAutoDetected?: boolean; // true quando identificado automaticamente pelas informações do produto / foto
  isElastaneApproved?: boolean; // true quando o usuário aprova ou seleciona manualmente Com Elastano / Sem Elastano
  selectedShoeOption?: AnaMariaShoeOption; // Calçado selecionado automaticamente pelo app ou ativamente pelo usuário
  customShoeText?: string; // Texto personalizado quando selectedShoeOption === 'outro'
  isShoeTypeApproved?: boolean; // true quando o usuário aprova ou seleciona ativamente o calçado
  descriptionDivergenceWarning?: string; // Aviso de divergência entre foto anexada e descrição/nome da peça
  descriptionDivergenceField?: 'productInfo' | 'productName' | 'both'; // Campo principal onde a divergência ocorreu
  isDescriptionDivergenceApproved?: boolean; // true quando o usuário aprova explicitamente manter a descrição apesar da divergência
}

export interface AnaMariaColorGroup {
  colorName: string;
  photoIndices: number[];
}

export interface AnaMariaDressInspection {
  garmentCategory?: 'dress' | 'upper' | 'lower' | 'sleepwear' | 'fitness' | 'conjunto' | 'other';
  lengthCategory: 'curto' | 'midi' | 'longo' | 'unknown';
  hasSingleSideSlit: boolean;
  slitLegWearer: 'left' | 'right' | 'both' | 'center' | 'none';
  hasBuiltInShorts?: boolean;
  primaryColorPt?: string;
  primaryColorEn?: string;
  colorTone?: 'light' | 'dark' | 'vivid';
  frontChestPocketCount?: 0 | 1 | 2 | null;
}

export interface AnaMariaGeneratedImageItem {
  id: string;
  imageUrl: string;
  imageModel: AnaMariaImageModel;
  colorGroupIndex: number;
  colorName: string;
  timestamp: number;
  headline?: string;
  selectedScenarioId?: string;
  selectedScenarioNumber?: number;
  selectedModelGalleryId?: string;
  selectedModelGalleryNumber?: number;
  selectedModelGalleryUrl?: string;
  modelScenarioSource?: 'model' | 'gallery';
  generateModelViaPrompt?: boolean;
  eclecticMode?: boolean;
  ultraRealism?: boolean;
  use2K?: boolean;
  bodyType?: AnaMariaBodyType;
  ageGroup?: AnaMariaAgeGroup;
  skinTone?: AnaMariaSkinTone;
  thematicCategory?: AnaMariaThematicCategory;
  thematicModelLabel?: string;
  audit?: AnaMariaAudit;
}

export interface AnaMariaResultState {
  id: string;
  timestamp: number;
  imageUrl: string;
  generatedImages?: AnaMariaGeneratedImageItem[];
  hasMultipleColors?: boolean;
  sameModelForAllColors?: boolean;
  sameScenarioForAllColors?: boolean;
  generateOneColorAtATime?: boolean;
  eclecticMode?: boolean;
  ultraRealism?: boolean;
  use2K?: boolean;
  ageGroup?: AnaMariaAgeGroup;
  skinTone?: AnaMariaSkinTone;
  thematicCategory?: AnaMariaThematicCategory;
  selectedThematicModelIds?: string[];
  useThematicGallery?: boolean;
  productLink?: string;
  productCode?: string;
  productVideoUrl?: string;
  selectedCta?: string;
  productInfo?: string;
  fabricType?: string;
  productName: string;
  referencePhotos: string[];
  colorGroups?: AnaMariaColorGroup[];
  activeColorGroupIndex?: number;
  dressInspection?: AnaMariaDressInspection;
  influencer: AnaMariaInfluencer;
  bodyType: AnaMariaBodyType;
  additionalInstructions: string;
  imageModel: AnaMariaImageModel;
  videoPromptLimit: AnaMariaVideoPromptLimit;
  presentationMode?: AnaMariaPresentationMode;
  selectedMasterId?: AnaMariaMasterId;
  selectedScenarioId?: string;
  selectedScenarioIds?: string[];
  selectedScenarioNumber?: number;
  selectedModelGalleryId?: string;
  selectedModelGalleryNumber?: number;
  selectedModelGalleryUrl?: string;
  modelScenarioSource?: 'model' | 'gallery';
  generateModelViaPrompt?: boolean;
  imagePrompt: string;
  videoPrompt: string;
  conciseVideoPrompt?: string;
  headline: string;
  headlines?: string[];
  hashtags: string;
  shoeCategory: AnaMariaShoeCategory;
  shoeDescription: string;
  selectedShoeOption?: AnaMariaShoeOption;
  customShoeText?: string;
  hasPockets?: boolean | null;
  hasElastane?: boolean | null;
  audit?: AnaMariaAudit;
  tokenUsage?: TokenUsageStats;
}
