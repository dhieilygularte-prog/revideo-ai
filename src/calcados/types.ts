export type CalcadosPresentationMode = 'mirror_selfie' | 'with_face' | 'pov';

export type CalcadosImageModel = 'openai' | 'seedream_5_0_pro';

export type CalcadosVideoPromptLimit = 'unlimited' | 'max_5000' | 'max_2500';

export type CalcadosMasterId = 'pov_calcado_11k';

export type CalcadosClothingOption =
  | 'calca_tatica'
  | 'calca_jeans_country'
  | 'calca_jeans'
  | 'calca_social'
  | 'bermuda'
  | 'calca_cargo_jogger'
  | 'vestido_saia'
  | 'outro';

export type CalcadosAuditColorStatus = 'green' | 'yellow' | 'orange' | 'red';

export interface CalcadosAuditCriterion {
  name: string;
  score: number;
  status: CalcadosAuditColorStatus;
  issue?: string;
}

export interface CalcadosAudit {
  score: number;
  status: CalcadosAuditColorStatus;
  label: string;
  criteria: CalcadosAuditCriterion[];
  issues: string[];
  correctionPrompt: string;
}

export interface CalcadosColorGroup {
  colorName: string;
  photoIndices: number[];
}

export interface CalcadosGeneratedImageItem {
  id: string;
  imageUrl: string;
  imageModel: CalcadosImageModel;
  colorGroupIndex: number;
  colorName: string;
  headline?: string;
  audit: CalcadosAudit;
  selectedScenarioId?: string;
  selectedScenarioNumber?: number;
  selectedScenarioUrl?: string;
  scenarioName?: string;
  timestamp: number;
}

export interface CalcadosFormState {
  productLink?: string;
  productCode?: string;
  productVideoUrl?: string;
  productInfo?: string;
  materialType?: string;
  isMaterialTypeApproved?: boolean;
  selectedClothingOption?: CalcadosClothingOption;
  customClothingText?: string;
  isClothingTypeApproved?: boolean;
  productName: string;
  isProductNameApproved?: boolean;
  referencePhotos: string[];
  extraColorPhotos: string[];
  influencer: 'Mulher' | 'Homem';
  isInfluencerApproved?: boolean;
  bodyType: 'normal' | 'plus_size';
  presentationMode: CalcadosPresentationMode;
  selectedMasterId?: CalcadosMasterId;
  isManualMasterSelection?: boolean;
  selectedScenarioId?: string;
  selectedScenarioNumber?: number;
  selectedScenarioUrl?: string;
  selectedScenarioBase64?: string;
  sameModelForAllColors?: boolean;
  sameScenarioForAllColors?: boolean;
  generateOneColorAtATime?: boolean;
  ultraRealism?: boolean;
  additionalInstructions: string;
  imageModel: CalcadosImageModel;
  videoPromptLimit: CalcadosVideoPromptLimit;
}

export interface CalcadosResultState {
  id: string;
  timestamp: number;
  productLink?: string;
  productCode?: string;
  productVideoUrl?: string;
  productInfo?: string;
  materialType?: string;
  selectedClothingOption?: CalcadosClothingOption;
  customClothingText?: string;
  productName: string;
  referencePhotos: string[];
  extraColorPhotos?: string[];
  userUploadedPhotos?: string[];
  influencer: 'Mulher' | 'Homem';
  bodyType: 'normal' | 'plus_size';
  presentationMode?: CalcadosPresentationMode;
  selectedMasterId?: CalcadosMasterId;
  selectedScenarioId?: string;
  selectedScenarioNumber?: number;
  selectedScenarioUrl?: string;
  scenarioName?: string;
  additionalInstructions: string;
  imageModel: CalcadosImageModel;
  videoPromptLimit: CalcadosVideoPromptLimit;
  ultraRealism?: boolean;
  imageUrl: string;
  headline: string;
  headlines?: string[];
  hashtags: string;
  selectedCta?: string;
  videoPrompt: string;
  conciseVideoPrompt?: string;
  klingPrompt?: string;
  audit: CalcadosAudit;
  colorGroups?: CalcadosColorGroup[];
  generatedImages?: CalcadosGeneratedImageItem[];
  activeColorGroupIndex?: number;
  sameModelForAllColors?: boolean;
  sameScenarioForAllColors?: boolean;
  generateOneColorAtATime?: boolean;
}
