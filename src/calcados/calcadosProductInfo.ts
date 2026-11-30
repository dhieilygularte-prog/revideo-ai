import { extractTikTokProductCode } from '../anamaria/anaMariaProductInfo';

export { extractTikTokProductCode };

export interface MaterialCatalogEntry {
  id: string;
  labelPt: string;
  pattern: RegExp;
  visualPromptPt: string;
  visualPromptEn: string;
}

export interface AnalyzedCalcadosProductInfo {
  hasInfo: boolean;
  rawText: string;
  cleanedText: string;
  detectedMaterials: MaterialCatalogEntry[];
  materialSummaryLabel: string;
  constructionNotes: string[];
  detectedShoeHint: string | null;
  promptBlockPt: string;
  promptBlockEn: string;
  compactLinePt: string;
  compactLineEn: string;
}

const MATERIAL_CATALOG: MaterialCatalogEntry[] = [
  {
    id: 'couro_legitimo',
    labelPt: 'Couro Legítimo',
    pattern: /\b(couro\s+leg[íi]timo|100%\s*couro|couro\s+natural|couro\s+bovino|full\s*grain\s*leather|genuine\s*leather|couro\s+nobre|couro\s+floter|couro\s+l[aá]tego|couro\s+vaqueta)\b/i,
    visualPromptPt: 'couro bovino legítimo com textura granulada natural e poros sutis orgânicos, brilho acetinado discreto, vincos realistas de flexão e acabamento artesanal encorpado nas costuras',
    visualPromptEn: 'genuine full-grain bovine leather upper with natural fine grain pores, subtle satin sheen, realistic leather flex creases and reinforced heavy welt stitching',
  },
  {
    id: 'nobuck',
    labelPt: 'Couro Nobuck',
    pattern: /\b(nobuck|nubuck|couro\s+nobuck)\b/i,
    visualPromptPt: 'couro nobuck aveludado fosco de grão fino lixado, toque opaco sem brilho espelhado e costuras contrastantes nítidas',
    visualPromptEn: 'matte sanded nubuck leather upper with fine velvety nap texture, zero glossy reflection and crisp contrasting stitch seams',
  },
  {
    id: 'camurca_suede',
    labelPt: 'Camurça / Suede',
    pattern: /\b(camur[çc]a|suede|veludo\s+fosco)\b/i,
    visualPromptPt: 'camurça / suede aveludado macio com microfibras foscas visíveis e textura tátil natural ao toque',
    visualPromptEn: 'authentic soft brushed suede upper with tactile fibrous matte nap and subtle tonal shading',
  },
  {
    id: 'napa',
    labelPt: 'Napa',
    pattern: /\b(napa|napa\s+sint[eé]tica|napa\s+pelica|nappa)\b/i,
    visualPromptPt: 'napa macia de superfície lisa e acetinada, toque flexível suave e acabamento limpo uniforme',
    visualPromptEn: 'smooth supple napa leather-look upper with clean uniform semi-matte finish and soft drape',
  },
  {
    id: 'verniz',
    labelPt: 'Verniz',
    pattern: /\b(verniz|couro\s+verniz|envernizado|patent\s*leather)\b/i,
    visualPromptPt: 'acabamento em verniz espelhado liso com reflexos de luz nítidos na superfície do cabedal',
    visualPromptEn: 'high-gloss patent leather upper with crisp realistic specular highlights',
  },
  {
    id: 'couro_sintetico',
    labelPt: 'Couro Ecológico / Sintético',
    pattern: /\b(couro\s+(?:ecol[oó]gico|sint[eé]tico|pu)|material\s+sint[eé]tico|courino|corino|pu\s+premium|microfibra\s+couro|couro)\b/i,
    visualPromptPt: 'couro / sintético estruturado com textura uniforme limpa, brilho acetinado discreto sem aparência plástica artificial',
    visualPromptEn: 'structured matte leather / synthetic PU upper with realistic subtle grain and crisp welt seams',
  },
  {
    id: 'lona_canvas',
    labelPt: 'Lona / Canvas',
    pattern: /\b(lona|canvas|algod[aã]o\s+trama|sarja\s+cabedal|brim)\b/i,
    visualPromptPt: 'lona / canvas resistente em tecido de algodão trançado com trama grossa visível, fosco estruturado e pespontos duplos',
    visualPromptEn: 'heavyweight woven cotton canvas upper with crisp visible twill weave texture and double-stitched seams',
  },
  {
    id: 'mesh_respiravel',
    labelPt: 'Mesh Respirável / Tela',
    pattern: /\b(mesh|tela\s+respir[aá]vel|tecido\s+furadinho|air\s+mesh|jacquard\s+esportivo)\b/i,
    visualPromptPt: 'tecido mesh respirável furadinho com micro-trama aerada em relevo tridimensional e painéis técnicos esportivos',
    visualPromptEn: 'breathable engineered athletic mesh upper with crisp honeycomb ventilation pores and technical overlay panels',
  },
  {
    id: 'knit_malha',
    labelPt: 'Knit / Malha Elástica',
    pattern: /\b(knit|flyknit|malha\s+knit|tricot\s+esportivo|meia\s+knit)\b/i,
    visualPromptPt: 'malha técnica knit entrelaçada com textura elástica anatômica e ajuste tipo meia no colarinho',
    visualPromptEn: 'engineered sock-like knit textile upper with interlocking yarn pattern and flexible collar',
  },
  {
    id: 'nylon_ripstop',
    labelPt: 'Nylon / Cordura / Ripstop Tático',
    pattern: /\b(rip\s*stop|ripstop|cordura|nylon|poli[eé]ster\s+bal[ií]stico|lona\s+t[aá]tica)\b/i,
    visualPromptPt: 'cabedal tático reforçado combinando nylon balístico / ripstop quadriculado de alta resistência com sobreposições estruturadas',
    visualPromptEn: 'tactical reinforced ballistic nylon / ripstop weave panels paired with abrasion-resistant upper overlays',
  },
  {
    id: 'borracha_eva',
    labelPt: 'EVA / Borracha Injetada',
    pattern: /\b(100%\s*eva|borracha|microexpandido|pvc\s+expandido|gel\s+injetado)\b/i,
    visualPromptPt: 'material maciço em EVA / borracha microexpandida fosca de alta densidade com moldagem anatômica limpa',
    visualPromptEn: 'molded high-density matte EVA / rubber construction with clean sculpted anatomical contours',
  },
];

function stripEmojis(text: string): string {
  return (text || '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

export function normalizeIdentifiedShoeName(rawName: string): string {
  let clean = (rawName || '')
    .replace(/["'“”`*_#|[\]()]/g, ' ')
    .replace(/\b(masculin[oa]s?|feminin[oa]s?|unissex|para\s+homem|para\s+mulher|de\s+homem|de\s+mulher)\b/gi, ' ')
    .replace(/\b(preto|preta|branco|branca|marrom|cafe|café|bege|caramelo|areia|off\s*white|verde|azul|cinza|vermelh[oa]|rosa|dourad[oa]|prata|terracota|mostarda|vinho)\b/gi, ' ')
    .replace(/\b(oferta|promo[çc][aã]o|barat[oa]|novo|nova|original|luxo|premium|super|top|shopee|tiktok)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!clean) return '';
  return clean.slice(0, 48).trim();
}

export function extractShoeNameFromProductInfo(rawText: string): string {
  const clean = stripEmojis(rawText);
  if (!clean) return '';

  const lower = clean.toLowerCase();
  const normalized = lower.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  const orderedDetectors: Array<[RegExp, string]> = [
    [/\b(coturno\s+t[aá]tic[oa]|bota\s+t[aá]tica|coturno\s+militar|bota\s+militar)\b/i, 'Coturno Tático'],
    [/\b(coturno\s+(?:de\s+)?trilha|bota\s+(?:de\s+)?trilha|bota\s+adventure|coturno\s+adventure|bota\s+trekking)\b/i, 'Bota de Trilha'],
    [/\b(bota\s+country|botina\s+country|bota\s+texana|texana\s+country|bota\s+western)\b/i, 'Bota Country'],
    [/\b(bota\s+chelsea|botina\s+chelsea)\b/i, 'Bota Chelsea'],
    [/\b(coturno\s+feminin[oa]|bota\s+coturno\s+feminin[oa])\b/i, 'Coturno Feminino'],
    [/\b(coturno)\b/i, 'Coturno'],
    [/\b(botina)\b/i, 'Botina'],
    [/\b(bota\s+over\s*the\s*knee|bota\s+cano\s+longo)\b/i, 'Bota Cano Longo'],
    [/\b(bota\s+montaria)\b/i, 'Bota Montaria'],
    [/\b(bota)\b/i, 'Bota'],
    [/\b(sapato\s+social|derby\s+social|oxford\s+social)\b/i, 'Sapato Social'],
    [/\b(mocassim|loafer|driver)\b/i, 'Mocassim'],
    [/\b(sapat[eê]nis)\b/i, 'Sapatênis'],
    [/\b(t[eê]nis\s+(?:de\s+)?corrida|t[eê]nis\s+running|t[eê]nis\s+esportivo|t[eê]nis\s+academia|t[eê]nis\s+caminhada)\b/i, 'Tênis Esportivo'],
    [/\b(sneaker|chunky\s+sneaker|dad\s+shoes)\b/i, 'Sneaker'],
    [/\b(t[eê]nis\s+casual|t[eê]nis\s+urbano|t[eê]nis\s+couro)\b/i, 'Tênis Casual'],
    [/\b(t[eê]nis)\b/i, 'Tênis'],
    [/\b(sand[aá]lia\s+(?:de\s+)?salto|salto\s+bloco|sand[aá]lia\s+festa|salto\s+fino)\b/i, 'Sandália Salto'],
    [/\b(scarpin)\b/i, 'Scarpin'],
    [/\b(rasteirinha|sand[aá]lia\s+rasteira)\b/i, 'Rasteirinha'],
    [/\b(papete)\b/i, 'Papete'],
    [/\b(sand[aá]lia)\b/i, 'Sandália'],
    [/\b(sapatilha)\b/i, 'Sapatilha'],
    [/\b(mule)\b/i, 'Mule'],
    [/\b(tamanco)\b/i, 'Tamanco'],
    [/\b(chinelo\s+slide|sand[aá]lia\s+slide|chinelo\s+nuvem)\b/i, 'Chinelo Slide'],
    [/\b(chinelo)\b/i, 'Chinelo'],
  ];

  for (const [rx, label] of orderedDetectors) {
    if (rx.test(normalized) || rx.test(clean)) {
      return label;
    }
  }

  // Fallback para primeira linha curta limpa
  const firstLine = clean.split('\n').map((l) => l.trim()).find((l) => l.length >= 3 && !l.startsWith('http'));
  if (firstLine) {
    return normalizeIdentifiedShoeName(firstLine).split(' ').slice(0, 3).join(' ');
  }

  return '';
}

export function extractGenderFromShoeInfo(rawText: string): 'Mulher' | 'Homem' | null {
  const normalized = stripEmojis(rawText)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (!normalized) return null;

  const femaleHits = (
    normalized.match(/\b(feminina|feminino|mulher|mulheres|mocassim\s+feminino|rasteirinha|scarpin|sapatilha|salto\s+alto|salto\s+fino|salto\s+bloco|tamanco|sandalia\s+feminina)\b/g) || []
  ).length;
  const maleHits = (
    normalized.match(/\b(masculino|masculina|homem|homens|sapatenis|coturno\s+tatico|sapato\s+social\s+masculino|botina\s+masculina|bota\s+masculina)\b/g) || []
  ).length;

  if (femaleHits > maleHits && femaleHits > 0) return 'Mulher';
  if (maleHits > femaleHits && maleHits > 0) return 'Homem';
  return null;
}

export function extractMaterialFieldSuggestion(rawText: string): string {
  const clean = stripEmojis(rawText);
  if (!clean) return '';

  // 1. Procura linha explícita "Cabedal:", "Material:", "Composição:"
  const lines = clean.split('\n');
  for (const line of lines) {
    const m = line.match(/^(?:material(?:\s+do\s+cabedal|\s+externo)?|cabedal|composi[çc][aã]o|revestimento)\s*[:\-–]\s*(.+)$/i);
    if (m?.[1]) {
      const candidate = m[1]
        .replace(/\b(100%|alta\s+qualidade|premium|resistente|dur[aá]vel)\b/gi, ' ')
        .replace(/[,.;].*$/, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (candidate.length >= 3 && candidate.length <= 45) {
        // Verifica match no catálogo para devolver nome limpo padronizado
        for (const entry of MATERIAL_CATALOG) {
          if (entry.pattern.test(candidate)) return entry.labelPt;
        }
        return candidate;
      }
    }
  }

  // 2. Varredura no texto inteiro pelo catálogo de materiais
  for (const entry of MATERIAL_CATALOG) {
    if (entry.pattern.test(clean)) {
      return entry.labelPt;
    }
  }

  return '';
}

export function analyzeCalcadosProductInfo(
  rawText?: string,
  manualMaterial?: string,
  fallbackShoeName?: string
): AnalyzedCalcadosProductInfo {
  const clean = stripEmojis(rawText || '');
  const manual = stripEmojis(manualMaterial || '');
  const combinedForDetection = [manual, clean].filter(Boolean).join(' • ');

  const detectedMaterials: MaterialCatalogEntry[] = [];
  for (const entry of MATERIAL_CATALOG) {
    if (entry.pattern.test(combinedForDetection)) {
      detectedMaterials.push(entry);
    }
  }

  const materialSummaryLabel =
    manual ||
    detectedMaterials.map((m) => m.labelPt).slice(0, 2).join(' + ') ||
    'Material estruturado autêntico';

  const constructionNotes: string[] = [];
  if (/\b(cadar[çc]o|atacador|ilh[oó]s|passador)\b/i.test(clean)) {
    constructionNotes.push('cadarços/ilhoses fiéis à foto');
  }
  if (/\b(el[aá]stico\s+lateral|chelsea|z[ií]per)\b/i.test(clean)) {
    constructionNotes.push('elásticos laterais / zíper exatamente no padrão original');
  }
  if (/\b(tratorad[oa]|solado\s+alto|sola\s+costurada|blake|blaquead[oa]|vulk|pneu|antiderrapante)\b/i.test(clean)) {
    constructionNotes.push('solado tratorado/blaqueado com desenho idêntico');
  }
  if (/\b(bico\s+quadrado|bico\s+fino|bico\s+arredondado)\b/i.test(clean)) {
    constructionNotes.push('formato do bico idêntico à referência');
  }
  if (/\b(bordad[oa]|costura\s+contrastante|pesponto|logo\s+met[aá]lic[oa])\b/i.test(clean)) {
    constructionNotes.push('pespontos, bordados e emblemas preservados 1:1');
  }

  const detectedShoeHint = extractShoeNameFromProductInfo(clean) || fallbackShoeName || null;

  const ptParts = detectedMaterials.map((m) => m.visualPromptPt);
  const enParts = detectedMaterials.map((m) => m.visualPromptEn);

  const promptBlockPt = [
    `CABEDAL E MATERIAL DO CALÇADO: ${materialSummaryLabel}.`,
    ptParts.length > 0 ? `Acabamento superficial exato: ${ptParts.join('; ')}.` : '',
    constructionNotes.length > 0 ? `Detalhes construtivos obrigatórios: ${constructionNotes.join(', ')}.` : '',
  ]
    .filter(Boolean)
    .join(' ');

  const promptBlockEn = [
    `FOOTWEAR UPPER MATERIAL: ${materialSummaryLabel}.`,
    enParts.length > 0 ? `Exact surface finish: ${enParts.join('; ')}.` : '',
    constructionNotes.length > 0 ? `Mandatory construction details: keep all laces/eyelets, side gore, stitching, outsole lugs and emblems 1:1.` : '',
  ]
    .filter(Boolean)
    .join(' ');

  return {
    hasInfo: Boolean(clean || manual),
    rawText: rawText || '',
    cleanedText: clean,
    detectedMaterials,
    materialSummaryLabel,
    constructionNotes,
    detectedShoeHint,
    promptBlockPt,
    promptBlockEn,
    compactLinePt: `Material ${materialSummaryLabel}${constructionNotes.length ? ` (${constructionNotes.join(', ')})` : ''}`,
    compactLineEn: `Material: ${materialSummaryLabel}`,
  };
}
