import {
  AniaCategory,
  AniaGender,
  AniaBody,
  AniaPlanningResult,
  ProductMode,
  AgeMode,
  PocketState,
  ScenarioKey,
} from './types';
import { FalaItem, getCategoryFramingType } from './aniaLibrary';

const VALID_SCENARIO_KEYS: ReadonlySet<ScenarioKey> = new Set([
  'home',
  'gym',
  'park',
  'beach',
  'workshop',
  'skate',
  'casual_outdoor',
  'social_simple',
  'other',
]);

function flattenEntryToStrings(entry: unknown): string[] {
  if (entry === null || entry === undefined) return [];
  if (typeof entry === 'string') {
    const trimmed = entry.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.flatMap(flattenEntryToStrings);
        }
      } catch {
        // segue como texto comum
      }
    }
    return trimmed
      .split(/[\n;|•]+|,(?!\d)/)
      .map((part) => part.replace(/^\s*[-*•]+\s*/, '').trim())
      .filter(Boolean);
  }
  if (typeof entry === 'number' || typeof entry === 'boolean') {
    return [String(entry)];
  }
  if (Array.isArray(entry)) {
    return entry.flatMap(flattenEntryToStrings);
  }
  if (typeof entry === 'object') {
    const out: string[] = [];
    for (const [k, v] of Object.entries(entry as Record<string, unknown>)) {
      if (v === null || v === undefined || v === '') continue;
      if (Array.isArray(v) || typeof v === 'object') {
        out.push(...flattenEntryToStrings(v));
      } else {
        const valStr = String(v).trim();
        if (!valStr) continue;
        const isGenericKey = /^(?:\d+|item_?\d*|detalhe_?\d*|detail_?\d*|label|name|text|value|descricao)$/i.test(k);
        out.push(isGenericKey ? valStr : `${k}: ${valStr}`);
      }
    }
    return out;
  }
  return [];
}

/**
 * Normalizes `detalhes_trava` (or any string-list field from AI JSON) into `string[]`.
 */
export function normalizeAniaStringList(value: unknown, fallback: string[] = []): string[] {
  const normalized = flattenEntryToStrings(value);
  return normalized.length > 0 ? normalized : [...fallback];
}

/**
 * Formats `detalhes_trava` safely regardless of whether it arrived as an array, string, or object.
 */
export function formatAniaDetalhesTrava(
  value: unknown,
  fallbackText: string = 'modelagem e acabamento fiéis'
): string {
  const list = normalizeAniaStringList(value);
  return list.length > 0 ? list.join(', ') : fallbackText;
}

/**
 * Normalizes `movimentos` from AI JSON into a 3-item `string[]` when possible.
 */
export function normalizeAniaMovimentos(value: unknown, fallback: string[] = []): string[] {
  if (Array.isArray(value)) {
    const items = value
      .map((item) => (typeof item === 'string' ? item.trim() : flattenEntryToStrings(item).join(' ').trim()))
      .filter(Boolean);
    return items.length >= 3 ? items : [...fallback];
  }
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const orderedKeys = ['V1', 'v1', '1', 'V2', 'v2', '2', 'V3', 'v3', '3'];
    const collected: string[] = [];
    for (const key of orderedKeys) {
      if (key in obj && obj[key] !== undefined && obj[key] !== null) {
        const txt = String(obj[key]).trim();
        if (txt) collected.push(txt);
      }
    }
    if (collected.length >= 3) return collected.slice(0, 3);
    const values = Object.values(obj)
      .map((v) => String(v ?? '').trim())
      .filter(Boolean);
    return values.length >= 3 ? values.slice(0, 3) : [...fallback];
  }
  return [...fallback];
}

function coerceStringField(value: unknown, fallback: string = ''): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed || fallback;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  return fallback;
}

/**
 * Normalizes the `/api/ania-planning` JSON response so array and string fields always have valid runtime types.
 */
export function normalizeAniaPlanningData(
  raw: any,
  defaults: Partial<AniaPlanningResult> = {}
): AniaPlanningResult {
  const rawObj = raw && typeof raw === 'object' ? raw : {};
  const rawScenario = coerceStringField(rawObj.scenarioKey, defaults.scenarioKey || 'home') as ScenarioKey;
  const scenarioKey: ScenarioKey = VALID_SCENARIO_KEYS.has(rawScenario)
    ? rawScenario
    : (defaults.scenarioKey || 'home');

  const rawProductMode =
    rawObj.productMode === 'footwear' || rawObj.productMode === 'apparel'
      ? rawObj.productMode
      : (defaults.productMode || 'apparel');

  const rawAgeMode =
    rawObj.ageMode === 'adult' || rawObj.ageMode === 'child' || rawObj.ageMode === 'senior'
      ? rawObj.ageMode
      : (defaults.ageMode || 'adult');

  const defaultDetalhes = Array.isArray(defaults.detalhes_trava) ? defaults.detalhes_trava : [];
  const defaultMovimentos = Array.isArray(defaults.movimentos) ? defaults.movimentos : [];

  return {
    ...rawObj,
    categoria: coerceStringField(rawObj.categoria, defaults.categoria || 'AUTO') as AniaCategory,
    peca: coerceStringField(rawObj.peca, defaults.peca || ''),
    productMode: rawProductMode,
    ageMode: rawAgeMode,
    scenarioKey,
    tecido: coerceStringField(rawObj.tecido, defaults.tecido || ''),
    estica: typeof rawObj.estica === 'boolean' ? rawObj.estica : Boolean(defaults.estica),
    detalhes_trava: normalizeAniaStringList(rawObj.detalhes_trava, defaultDetalhes),
    bolso_funcional:
      typeof rawObj.bolso_funcional === 'boolean'
        ? rawObj.bolso_funcional
        : Boolean(defaults.bolso_funcional),
    fala_id: coerceStringField(rawObj.fala_id, defaults.fala_id || ''),
    fala: coerceStringField(rawObj.fala, defaults.fala || ''),
    movimentos: normalizeAniaMovimentos(rawObj.movimentos, defaultMovimentos),
    titulo: coerceStringField(rawObj.titulo, defaults.titulo || ''),
  };
}

// ─── 1. PROMPT IMAGEM 1 ─────────────────────────────────────────────────────
export function buildAniaImage1Prompt(params: {
  productName: string;
  category: AniaCategory;
  productMode?: ProductMode;
  ageMode?: AgeMode;
  gender: AniaGender;
  body: AniaBody;
  colorName: string;
  fabricDescription: string;
  detalhesTrava?: string[];
  scenarioDescription?: string;
  additionalInstructions?: string;
}): string {
  const {
    productName,
    category,
    productMode = 'apparel',
    ageMode = 'adult',
    gender,
    body,
    colorName,
    fabricDescription,
    detalhesTrava = [],
    scenarioDescription,
    additionalInstructions,
  } = params;

  const hasCustomModelOrFace = Boolean(
    additionalInstructions &&
    /loira|loiro|morena|moreno|ruiva|ruivo|cabelo|rosto|olhos|olhando|express[aã]o|sorrindo|maquiagem|espelho|cabe[çc]a|face/i.test(additionalInstructions)
  );

  const isFootwear = productMode === 'footwear' || category === 'CALCADO';
  const isChild = ageMode === 'child';
  const isSenior = ageMode === 'senior';
  const tipo = getCategoryFramingType(category, productMode);

  // 1. Descrição do Modelo / Sujeito
  let pessoaDesc = '';
  if (isChild) {
    pessoaDesc = 'mãos de adulto responsável apresentando o produto infantil em primeira pessoa (visão POV). PROIBIDO GERAR CRIANÇA: nunca retratar criança vestindo ou usando a peça; apenas mãos adultas segurando e demonstrando o produto';
  } else if (isSenior) {
    if (gender === 'Mulher') {
      pessoaDesc = `senhora brasileira idosa de terceira idade (${body === 'Plus size' ? 'corpo plus size cheinho' : body === 'Magro' ? 'porte magro' : 'porte médio natural'}), postura natural e elegante, pele madura realista`;
    } else {
      pessoaDesc = `senhor brasileiro idoso de terceira idade (${body === 'Plus size' ? 'corpo plus size cheinho' : body === 'Magro' ? 'porte magro' : 'porte médio natural'}), postura natural, pele madura realista`;
    }
  } else if (hasCustomModelOrFace) {
    pessoaDesc = `nova modelo com as características solicitadas nas instruções do usuário (${(additionalInstructions || "").trim()}), corpo natural e realista, postura autêntica`;
  } else {
    if (gender === 'Mulher') {
      if (body === 'Plus size') {
        pessoaDesc = 'mulher adulta brasileira com corpo Plus Size autêntico, encorpado e curvilíneo real (tamanho 48 a 52 / G1 a G3 / biotipo gordinha real): quadris largos e volumosos, coxas bem grossas e volumosas, pernas encorpadas, cintura e tronco largos com curvas cheias e naturais, braços macios e encorpados, proporções autênticas de mulher plus size brasileira real com curvas generosas. PROIBIDO gerar modelo magra, esbelta ou apenas levemente curvilínea: o corpo deve ser verdadeiramente plus size / curvy encorpado e com volume corporal realista e proporcional';
      } else if (body === 'Magro') {
        pessoaDesc = 'mulher adulta brasileira de porte magro/esguio e natural do dia a dia, anatomia realista e sem exageros';
      } else {
        pessoaDesc = 'mulher adulta brasileira, corpo feminino natural, bonito e levemente curvilíneo, porte médio, nem excessivamente magra nem plus size, anatomia realista';
      }
    } else {
      if (body === 'Plus size') {
        pessoaDesc = 'homem adulto brasileiro com corpo Plus Size autêntico, encorpado e porte físico largo/cheio (tamanho G1 a G3 / manequim grande): tronco e abdômen volumosos, braços e pernas encorpados e largos, proporções realistas de homem plus size brasileiro real. PROIBIDO gerar modelo magro ou atlético';
      } else if (body === 'Magro') {
        pessoaDesc = 'homem adulto brasileiro de porte magro/esguio e natural do dia a dia, anatomia realista';
      } else {
        pessoaDesc = 'homem adulto brasileiro, corpo masculino natural, porte médio, anatomia realista';
      }
    }
  }

  // 2. Enquadramento
  let enquadramento = '';
  if (isChild) {
    enquadramento = 'visão em primeira pessoa (POV adulto), câmera posicionada de cima para baixo ou frontal na altura da cintura/mesa, mostrando as mãos adultas segurando e demonstrando o produto infantil aberto sobre uma superfície limpa. NUNCA MOSTRAR O ROSTO E NUNCA MOSTRAR CRIANÇA.';
  } else if (isFootwear) {
    enquadramento = 'enquadramento vertical 9:16 do joelho para baixo (joelhos, canelas, tornozelos e pés), câmera próxima, com foco total e nítido no calçado nos pés no chão; o cenário aparece sem ocupar área excessiva. NUNCA MOSTRAR O ROSTO.';
  } else if (tipo === 'INFERIOR') {
    enquadramento = 'enquadramento vertical 9:16 da linha logo abaixo do busto para baixo (aparece só a barra da blusa e o cós; nunca o busto inteiro). Se for calça, mostrar até os pés. Se for short, bermuda ou saia, mostrar todo o comprimento da peça e as pernas. NUNCA MOSTRAR O ROSTO.';
  } else if (hasCustomModelOrFace) {
    enquadramento = 'enquadramento vertical 9:16 valorizando a nova modelo e a composição conforme as instruções do usuário.';
  } else {
    enquadramento = 'enquadramento vertical 9:16 do pescoço para baixo (nunca mostrar a cabeça ou o rosto). Câmera um pouco afastada, mostrando a peça inteira e o caimento com naturalidade.';
  }

  const parteSuperior =
    !isChild && !isFootwear && tipo === 'INFERIOR'
      ? gender === 'Mulher'
        ? '\nPARTE SUPERIOR: parte de cima neutra, discreta e harmoniosa, acompanhando com naturalidade a peça inferior sem alterar a proposta do produto.'
        : '\nPARTE SUPERIOR: camiseta básica neutra combinando com a peça inferior.'
      : '';

  const detalhesList = formatAniaDetalhesTrava(
    detalhesTrava,
    'modelagem fiel, costuras, cós, solado e caimento exatamente como na foto enviada'
  );

  const ambienteDesc = additionalInstructions && /quarto|sala|praia|rua|academia|est[uú]dio|espelho|varanda|banheiro|cozinha|cen[aá]rio/i.test(additionalInstructions)
    ? `${scenarioDescription || ''}. Detalhes do ambiente: ${additionalInstructions.trim()}`
    : (scenarioDescription || 'quarto simples e aconchegante de uma casa brasileira real, organizado, piso limpo, iluminação frontal suave e realista');

  const userInstructionsHeader = additionalInstructions && additionalInstructions.trim()
    ? `\n\nINSTRUÇÕES ADICIONAIS DO USUÁRIO (CENÁRIO, MODELO E DETALHES - PRIORIDADE MÁXIMA):\n${additionalInstructions.trim()}\n`
    : '';

  return `Use a imagem enviada como REFERÊNCIA PRINCIPAL E OBRIGATÓRIA DO PRODUTO (${productName}, cor ${colorName || 'referência'}).${userInstructionsHeader}

Crie uma nova imagem ultra-realista, estilo fotografia de smartphone, mostrando ${pessoaDesc} apresentando/usando EXATAMENTE o produto da referência.

ENQUADRAMENTO OBRIGATÓRIO: ${enquadramento}${parteSuperior}

PRODUCT LOCK TOTAL — reproduzir com MÁXIMA FIDELIDADE 1:1: tipo da peça/calçado, formato, modelagem, proporções, sola/cabedal (se calçado), tecido e textura (${fabricDescription}), cós, cintura, costuras, botões, passadores, zíperes, cadarço, detalhes decorativos e caimento.
Detalhes deste produto que DEVEM aparecer exatamente assim: ${detalhesList}.
NÃO inventar, retirar ou modificar detalhes físicos do produto real.

POSE E APARÊNCIA:
- Postura natural e relaxada, produto em primeiro plano.
- Pele realista e natural, ZERO TATUAGENS (estritamente sem qualquer desenho, escrita ou tinta corporal no modelo, homem ou mulher).
- Sem acessórios excessivos que disputem a atenção.

AMBIENTE: ${ambienteDesc}. Fundo discreto e limpo, sem luxo artificial, sem estética de revista e sem outras pessoas em primeiro plano disputando atenção.

ILUMINAÇÃO: luz suave e uniforme vindo da direção da câmera, destacando cor verdadeira, textura do material e acabamentos reais. Sem contraluz e sem reflexos estourados.

ESTILO: fotografia real de celular moderno, alta definição, textura verdadeira e proporções humanas corretas.

PROIBIÇÕES ABSOLUTAS E REGRAS DE INTEGRIDADE:
- ${hasCustomModelOrFace ? 'Enquadramento flexível e livre respeitando as instruções de modelo e cenário do usuário.' : 'NUNCA MOSTRAR O ROSTO (estritamente do pescoço para baixo ou pés).'}
- PROIBIDO GERAR CRIANÇAS (em modo infantil, apenas mãos de adultos em POV apresentando a peça).
- FIDELIDADE TOTAL AO DECOTE E MODELAGEM (SEM ALTERAÇÕES DE DECOTE): Reproduza 100% fielmente o recorte, decote, alças, caimento e aberturas da peça de referência exatamente como estão na foto original (seja decote V, profundo, tomara-que-caia, camisola, alcinha ou lingerie). É estritamente proibido fechar, cobrir, subir o decote ou modificar o corte do produto.
- PRESERVAÇÃO TOTAL DO COMPRIMENTO ORIGINAL (SEM COBRIR BARRIGA ARTIFICIALMENTE): Se a peça de referência for cropped, top curto, biquíni, maiô, conjunto curto ou peça que exponha a cintura/barriga, mantenha o comprimento exato da foto original. É proibido alongar a peça, cobrir o abdômen artificialmente ou adicionar blusas por baixo que não existam na peça real.
- CARACTERÍSTICAS LOCALIZADAS PERMANECEM LOCALIZADAS: Se uma característica for de uma parte (ex: gola canelada, punho canelado, cós elástico, detalhe em renda), aplique SOMENTE naquela parte específica, NUNCA na peça inteira.
- COR DECLARADA TEM PRIORIDADE ABSOLUTA: A cor escrita pelo usuário (${colorName}) tem prioridade total e indiscutível sobre qualquer variação ou distorção de luz da foto.
- ZERO TATUAGENS em homem ou mulher.
- Sem textos, logos digitais, marcas d'água ou banners promocionais.`;
}

// ─── 2. PROMPT TROCA DE COR (Imagens 2 e 3) ─────────────────────────────────
export function buildAniaColorSwapPrompt(params: {
  productName?: string;
  peca: string;
  colorName: string;
  imageSlot?: 2 | 3;
  hasColorPhoto?: boolean;
  productMode?: ProductMode;
  ageMode?: AgeMode;
  scenarioDescription?: string;
  gender?: AniaGender;
  body?: AniaBody;
  category?: AniaCategory;
  additionalInstructions?: string;
}): string {
  const {
    productName,
    peca,
    colorName,
    imageSlot = 2,
    productMode = 'apparel',
    ageMode = 'adult',
    scenarioDescription,
    body = 'Normal',
    additionalInstructions,
  } = params;
  const isFootwear = productMode === 'footwear';
  const isChild = ageMode === 'child';
  const targetRefWord = imageSlot === 3 ? 'TERCEIRA' : 'SEGUNDA';
  const pecaNome = (productName || peca || (isFootwear ? 'calçado' : 'peça principal')).trim();
  const ambienteDesc = additionalInstructions && /quarto|sala|praia|rua|academia|est[uú]dio|espelho|varanda|banheiro|cozinha|cen[aá]rio/i.test(additionalInstructions)
    ? `${scenarioDescription || ''}. Detalhes do ambiente: ${additionalInstructions.trim()}`
    : (scenarioDescription || 'quarto simples e aconchegante de uma casa brasileira real, organizado, piso limpo, iluminação frontal suave e realista');

  const userInstBlock = additionalInstructions && additionalInstructions.trim()
    ? `\nINSTRUÇÕES ADICIONAIS DO USUÁRIO (CENÁRIO E DETALHES):\n${additionalInstructions.trim()}\n`
    : '';

  if (isFootwear) {
    return `Use a PRIMEIRA imagem como base absoluta.${userInstBlock}

Troque SOMENTE o calçado dos pés pelo calçado/cor mostrada na ${targetRefWord} imagem de referência: ${colorName}.

A ${targetRefWord} imagem serve exclusivamente como referência da cor/variação do calçado (${pecaNome}).
IGNORE E DESCARTE 100% de qualquer fundo, chão, pessoa, estúdio ou iluminação presente na ${targetRefWord} imagem de referência.

Mantenha 100% idênticos à PRIMEIRA imagem:
mesma pessoa, mesmas pernas, mesma pose, mesma posição dos pés, mesmo chão/piso, mesmo enquadramento, mesma câmera, mesma distância, mesmo cenário (${ambienteDesc}), mesmo fundo, mesma iluminação, e mesma calça/roupa complementar.

NÃO recrie a fotografia.
NÃO gere outra modelo.
NÃO altere cenário, piso, pernas, pose ou iluminação.
NÃO mude nenhum elemento fora do calçado principal.
ZERO TATUAGENS: Pele 100% limpa e natural.

Resultado esperado:
a PRIMEIRA imagem permanece visualmente igual, mudando exclusivamente o calçado para a variação da ${targetRefWord} referência (${colorName}). Sem textos, logos ou marcas d'água.`;
  }

  if (isChild) {
    return `Use a PRIMEIRA imagem como base absoluta.

Troque SOMENTE o produto infantil (${pecaNome}) pela cor/estampa mostrada na ${targetRefWord} imagem de referência: ${colorName}.

A ${targetRefWord} imagem serve exclusivamente como referência da cor/variação do produto.
IGNORE E DESCARTE 100% de qualquer fundo, manequim ou cenário da ${targetRefWord} imagem de referência.

Mantenha 100% idênticos à PRIMEIRA imagem:
mesmas mãos adultas em POV segurando e apresentando o produto, mesmo enquadramento em primeira pessoa (NUNCA MOSTRAR ROSTO E NUNCA MOSTRAR CRIANÇAS), mesma superfície limpa, mesmo cenário (${ambienteDesc}) e mesma iluminação.

NÃO recrie a fotografia.
NÃO altere cenário ou iluminação.
NÃO mude nenhum elemento fora do produto principal.

Resultado esperado:
a PRIMEIRA imagem permanece visualmente igual, mudando exclusivamente o produto principal (${pecaNome}) para a variação da ${targetRefWord} referência (${colorName}). Sem textos, logos ou marcas d'água.`;
  }

  return `Use a PRIMEIRA imagem como base absoluta.

Troque SOMENTE a peça principal (${pecaNome}) da pessoa pela peça/cor mostrada na ${targetRefWord} imagem de referência: ${colorName}.

A ${targetRefWord} imagem serve exclusivamente como referência da cor/variação do produto.
IGNORE E DESCARTE COMPLETAMENTE qualquer fundo, manequim, cabide, loja, modelo ou estúdio da ${targetRefWord} imagem de referência! Não copie dela formato de corpo, modelo, cenário ou iluminação.

Mantenha 100% idênticos à PRIMEIRA imagem:
mesma pessoa, mesmo corpo (${body}), mesma pose, mesma posição de braços e pernas, mesmo enquadramento vertical 9:16 e composição da PRIMEIRA imagem (mantendo a mesma pessoa, pose e modelo), mesma câmera, mesma distância, mesmo cenário (${ambienteDesc}), mesmo fundo, mesma iluminação, mesmo cabelo visível, mesma roupa complementar e mesmo calçado quando ele não for o produto vendido.

NÃO recrie a fotografia.
NÃO gere outra modelo.
NÃO altere cenário, pose ou iluminação.
NÃO mude nenhum elemento fora do produto principal.
ZERO TATUAGENS: Pele 100% limpa, sem qualquer desenho ou tinta corporal.

Resultado esperado:
a PRIMEIRA imagem permanece visualmente igual, mudando exclusivamente o produto principal (${pecaNome}) para a variação da ${targetRefWord} referência (${colorName}). Sem textos, logos ou marcas d'água.`;
}

// ─── 3. PROMPT DE PLANEJAMENTO ──────────────────────────────────────────────
export function buildAniaPlanningSystemPrompt(): string {
  return `Você é o diretor de vídeos e criativos de alta conversão do Método Ania para TikTok Shop. Analise o produto e dados e devolva SOMENTE um JSON estruturado com os campos solicitados.

FORMATO OBRIGATÓRIO DO JSON:
{
  "categoria": "SHORT_SAIA | BERMUDA_SHORT | CALCA | SAIA | VESTIDO | PIJAMA_CAMISOLA | CONJUNTO | BLUSA | MACACAO | CALCADO | AUTO",
  "peca": "substantivo curto em minúsculas (ex: pijama, calca, bermuda, tenis, sandalia, vestido)",
  "productMode": "apparel | footwear",
  "ageMode": "adult | child | senior",
  "scenarioKey": "home | gym | park | beach | workshop | skate | casual_outdoor | social_simple | other",
  "tecido": "string com material ou tecido real",
  "estica": false,
  "detalhes_trava": ["detalhe real 1", "detalhe real 2"],
  "bolso_funcional": false,
  "fala_id": "id da fala escolhida",
  "fala": "string com a fala comercial adaptada",
  "movimentos": ["sequência V1", "sequência V2", "sequência V3"],
  "titulo": "título comercial claro de até 100 caracteres"
}

REGRAS CRÍTICAS:
- Fidelidade total ao produto: liste em "detalhes_trava" (SEMPRE um array JSON de strings, ex: ["solado tratorado", "cabedal fosco"]) só detalhes reais visíveis ou informados.
- "movimentos": SEMPRE um array JSON com exatamente 3 strings [V1, V2, V3].
- "estica": obedeça o valor enviado.
- "productMode": "apparel" ou "footwear".
- "ageMode": "adult", "child" ou "senior".
- "scenarioKey": "home" | "gym" | "park" | "beach" | "workshop" | "skate" | "casual_outdoor" | "social_simple" | "other".
- Movimentos: 3 sequências (V1, V2, V3) com cortes dinâmicos adaptados ao produto real. Se ageMode=child, forçar POV adulto (mãos demonstrando). Se productMode=footwear, foco nos pés. Se estica=false, nada de puxadas de tecido. Nunca virar de costas, nunca mostrar o rosto.
- REGRA INVIOLÁVEL DA FALA:
  * A fala DEVE OBRIGATORIAMENTE usar o nome do produto inserido pelo usuário no campo PRODUTO (ex: se o produto for "pijama", a fala DEVE falar "pijama", NUNCA camisola, nunca vestido, nunca outra peça!).
  * Se a fala candidata contiver outro substantivo (ex: "camisola"), SUBSTITUA OBRIGATORIAMENTE pelo nome do produto digitado pelo usuário.
  * SE O GÊNERO FOR HOMEM (gender === 'Homem'): todas as falas DEVEM ser estritamente no masculino! NUNCA use "amiga", "linda", "tanta mulher", "garante a sua", "escolhe a sua preferida". Use SEMPRE vocativos e concordâncias masculinas: "amigo", "fala amigo", "tanto homem", "garante o seu", "escolhe o seu preferido", "confortável e no estilo".
  * Adapte o texto mantendo o gancho comercial, benefício e CTA no carrinho laranja, mencionando as cores cadastradas. Até 500 caracteres totais.
- "titulo": título comercial claro de até 100 caracteres.
- "peca": substantivo curto do produto em minúsculas (ex: pijama, calca, bermuda, tenis, sandalia, vestido).`;
}

export function buildAniaPlanningUserMessage(params: {
  productName: string;
  category: AniaCategory;
  productMode: ProductMode;
  ageMode: AgeMode;
  subtype: string;
  gender: AniaGender;
  body: AniaBody;
  colors: { name: string }[];
  estica: boolean;
  fabric: string;
  naturalEnvironment: boolean;
  productInfo?: string;
  additionalInstructions?: string;
  customSpeech?: string;
  moves: { v1: string; v2: string; v3: string };
  candidates: FalaItem[];
}): string {
  const {
    productName,
    category,
    productMode,
    ageMode,
    subtype,
    gender,
    body,
    colors,
    estica,
    fabric,
    naturalEnvironment,
    productInfo,
    additionalInstructions,
    customSpeech,
    moves,
    candidates,
  } = params;

  const colorStr = colors.map((c, i) => `Cor ${i + 1}: ${c.name}`).join('; ');
  const candidateStr = candidates
    .map((c, idx) => `[${c.id}] ${c.t}${idx === 1 ? ' (reserva)' : ''}`)
    .join('\n');

  return `PRODUTO OBRIGATÓRIO (USAR ESTE NOME EXATO NA FALA): ${productName}
TIPO: ${productMode === 'footwear' ? 'Calçado' : 'Moda / Roupas'}
FAIXA ETÁRIA: ${ageMode === 'child' ? 'Infantil (Modo POV adulto)' : ageMode === 'senior' ? 'Idoso' : 'Adulto'}
CATEGORIA: ${category}  SUBTIPO: ${subtype || 'NORMAL'}
GÊNERO: ${gender}  CORPO: ${body}
CORES: ${colorStr || 'Cor 1: referência'}
ESTICA: ${estica}  TECIDO/MATERIAL: ${fabric || 'vazio'}
AMBIENTE NATURAL: ${naturalEnvironment ? 'SIM (detectar cenário nativo)' : 'NÃO (casa simples)'}
INFORMAÇÕES DO PRODUTO: ${productInfo && productInfo.trim() ? productInfo.trim() : '-'}
INSTRUÇÕES ADICIONAIS: ${additionalInstructions && additionalInstructions.trim() ? additionalInstructions.trim() : '-'}
FALA_USUARIO: ${customSpeech && customSpeech.trim() ? customSpeech.trim() : '-'}
BANCO MOVIMENTOS:
V1: ${moves.v1}
V2: ${moves.v2}
V3: ${moves.v3}
CANDIDATAS (ADAPTAR SUBSTITUINDO O NOME DA PEÇA OBRIGATORIAMENTE POR "${productName}"):
${candidateStr || 'Sem candidatas (usar FALA_USUARIO)'}`;
}

// ─── 4. PROMPT DE VÍDEO FINAL (GOOGLE VEO) ──────────────────────────────────
export function buildAniaVideoPrompt(params: {
  durationSeconds: number; // 8 ou 10
  gender: AniaGender;
  body: AniaBody;
  category: AniaCategory;
  productMode?: ProductMode;
  ageMode?: AgeMode;
  peca: string;
  colorName: string;
  fabricDescription: string;
  detalhes: string;
  bolsoFuncional?: boolean;
  bolsoEstado?: PocketState;
  movimento: string;
  speechPart?: string;
  scenarioDescription?: string;
}): string {
  const {
    durationSeconds,
    gender,
    body,
    category,
    productMode = 'apparel',
    ageMode = 'adult',
    peca,
    colorName,
    fabricDescription,
    detalhes,
    bolsoFuncional,
    bolsoEstado = 'none',
    movimento,
    speechPart,
    scenarioDescription,
  } = params;

  const dur = durationSeconds;
  const isHomem = gender === 'Homem';
  const isFootwear = productMode === 'footwear' || category === 'CALCADO';
  const isChild = ageMode === 'child';
  const isSenior = ageMode === 'senior';

  const voz = isHomem ? 'masculina' : 'feminina';
  const amigo = isHomem ? 'amigo' : 'amiga';

  let pessoaRef = '';
  if (isChild) {
    pessoaRef = 'mãos adultas em primeira pessoa (POV)';
  } else if (isFootwear) {
    pessoaRef = 'os mesmos pés e calçado da pessoa';
  } else if (isSenior) {
    pessoaRef = isHomem ? 'o mesmo senhor idoso' : 'a mesma senhora idosa';
  } else {
    pessoaRef = isHomem ? 'o mesmo homem' : 'a mesma mulher';
  }

  const corpoDesc = !isChild && !isFootwear
    ? body === 'Plus size'
      ? 'com o mesmo corpo plus size'
      : body === 'Magro'
      ? 'com o mesmo corpo magro'
      : 'com o mesmo corpo'
    : '';

  const tipo = getCategoryFramingType(category, productMode);
  let enquadramento = '';
  if (isChild) {
    enquadramento = 'em primeira pessoa (POV adulto), mostrando apenas mãos adultas apresentando e demonstrando a peça infantil sobre a superfície. NUNCA MOSTRAR CRIANÇA E NUNCA MOSTRAR ROSTO.';
  } else if (isFootwear) {
    enquadramento = 'da cintura para baixo com enquadramento focado nos pés e no calçado. NUNCA MOSTRAR O ROSTO.';
  } else if (tipo === 'INFERIOR') {
    enquadramento = 'da linha logo abaixo do busto para baixo (mostrando o cós, quadril e comprimento total da peça). NUNCA MOSTRAR O ROSTO.';
  } else {
    enquadramento = 'do pescoço para baixo. NUNCA MOSTRAR A CABEÇA OU O ROSTO.';
  }

  const hasFunctionalPocket = bolsoFuncional || bolsoEstado === 'functional';
  const bolsoClausula = !hasFunctionalPocket && !isFootwear && !isChild
    ? '\nA peça NÃO tem bolsos funcionais: nunca colocar as mãos dentro de bolsos inexistentes.'
    : '';

  const seFalaColorNote = speechPart && speechPart.trim()
    ? ', mesmo que a narração cite outras cores'
    : '';

  const audioBlock = speechPart && speechPart.trim()
    ? `NARRAÇÃO fora de quadro, contínua e natural, sem pausas longas, sem cortar palavras, falando exatamente:
"${speechPart.trim()}"
Voz ${voz} brasileira, natural, animada e entusiasmada, tom de indicação de ${amigo}; a mesma voz em todos os vídeos. Sem lip-sync.`
    : `SEM FALA, SEM NARRAÇÃO (apenas som ambiente realista e movimentos naturais).`;

  const ambienteStr = scenarioDescription || 'o mesmo quarto simples e realista da imagem de referência';

  return `VÍDEO VERTICAL 9:16, ULTRA-REALISTA, DINÂMICO, COM APARÊNCIA DE VÍDEO DE MODA/PRODUTO GRAVADO NO CELULAR. Duração: ${dur} segundos.

Usar EXATAMENTE ${pessoaRef} ${corpoDesc}, o mesmo produto (${peca}) na cor ${colorName || 'da referência'} e ${ambienteStr}.

TRAVA TOTAL DO PRODUTO: preservar 100% o produto da imagem: modelagem, material/tecido (${fabricDescription}), cor, comprimento, costuras, acabamento, detalhes reais (${detalhes}). NÃO criar, retirar ou alterar nenhum detalhe físico. A cor do produto permanece exatamente a da imagem de referência durante todo o vídeo${seFalaColorNote}.${bolsoClausula}

ENQUADRAMENTO: ${enquadramento}
POSIÇÃO: sempre de frente para a câmera; movimentos fluidos e naturais. NUNCA virar de costas, nunca mostrar a parte de trás completa.
O produto/modelo está em movimento dinâmico do primeiro ao último segundo.

SEQUÊNCIA DE MOVIMENTOS (cortes rápidos, zooms curtos, alternando planos e closes, câmera estável):
${movimento}

${audioBlock}

PROIBIDO:
- Rosto humano visível.
- Crianças no vídeo (em modo infantil, somente mãos de adultos em POV demonstrando a peça).
- Tatuagens ou desenhos corporais (homem ou mulher).
- Textos, legendas digitais, preços, logos de marcas, ícones gráficos ou elementos de tela.
- Pessoas concorrentes em destaque ao fundo, deformações corporais, luxo excessivo ou mansões.
Conteúdo exclusivamente de demonstração de produto para e-commerce. Totalmente vestido.`;
}
