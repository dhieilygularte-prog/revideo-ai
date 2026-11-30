export interface CalcadosHeadlineAndHashtags {
  headline: string;
  hashtags: string;
}

function normalizeCalcadosText(text: string): string {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectProductQuantityCount(text: string): number | null {
  const norm = normalizeCalcadosText(text);
  if (!norm) return null;

  if (/\b(?:kit|combo|leve|contem)\s*(?:com\s*)?(?:5|cinco)\s*(?:pares?|un|unidades?)?\b/.test(norm)) return 5;
  if (/\b(?:kit|combo|leve|contem)\s*(?:com\s*)?(?:4|quatro)\s*(?:pares?|un|unidades?)?\b/.test(norm)) return 4;
  if (/\b(?:kit|combo|leve|contem)\s*(?:com\s*)?(?:3|tres)\s*(?:pares?|un|unidades?)?\b/.test(norm)) return 3;
  if (/\b(?:kit|combo|leve|contem)\s*(?:com\s*)?(?:2|dois|duas)\s*(?:pares?|un|unidades?)?\b/.test(norm)) return 2;

  return null;
}

const HEADLINE_TEMPLATES_MALE_SHOE: Record<string, string[]> = {
  coturno_tatico: [
    'O COTURNO TÁTICO MAIS RESISTENTE DO TIKTOK SHOP POR ESSE PREÇO 😱',
    'ACABEI DE TESTAR ESSE COTURNO TÁTICO E NÃO TIRO MAIS DO PÉ 🔥',
    'VALE CADA CENTAVO: COTURNO TÁTICO ULTRA CONFORTÁVEL PARA O DIA TODO 🥾',
    'SOLADO TRATORADO + CONFORTO INSANO: ESSE COTURNO SURPREENDEU DEMAIS 👀',
  ],
  bota_country: [
    'A BOTA COUNTRY DE COURO QUE VIROU FEBRE NO TIKTOK SHOP 🤠🔥',
    'OLHA O ACABAMENTO DESSA BOTA COUNTRY ANTES QUE ACABE O ESTOQUE 😱',
    'CONFORTO NO PÉ O DIA INTEIRO COM ESSA BOTA COUNTRY ESTILOSA 🥾✨',
    'TODA COSTURADA E MACIA: A BOTA COUNTRY QUE TODO MUNDO TÁ PEDINDO 🔥',
  ],
  bota_chelsea: [
    'BOTA CHELSEA EM COURO QUE COMBINA COM TUDO NO GUARDA-ROUPA 🔥',
    'DO TRABALHO AO ROLÊ: ESSA BOTA CHELSEA É PURO ESTILO E CONFORTO 😍',
    'CHEGOU MINHA BOTA CHELSEA DO TIKTOK SHOP E O ACABAMENTO É SURREAL 🥾',
  ],
  sapato_social: [
    'O SAPATO SOCIAL MAIS CONFORTÁVEL QUE JÁ COLOQUEI NO PÉ 👞🔥',
    'ACABAMENTO IMPECÁVEL E NÃO MACHUCA O PÉ: ACHADO DO TIKTOK SHOP 😱',
    'SAPATO SOCIAL EM COURO QUE ELEVA QUALQUER LOOK NA HORA ✨',
  ],
  tenis_esportivo: [
    'O TÊNIS DE CORRIDA LEVE COMO UMA NUVEM QUE TÁ TODO MUNDO COMPRANDO 👟🔥',
    'TREINO E CAMINHADA SEM DOR NO PÉ COM ESSE TÊNIS ABSURDO 😱',
    'AMORTECIMENTO REAL E PREÇO DE ACHADINHO NO TIKTOK SHOP 🚀',
  ],
  tenis_casual: [
    'O TÊNIS CASUAL MAIS ESTILOSO E VERSÁTIL DO TIKTOK SHOP 👟🔥',
    'CHEGOU ESSE TÊNIS CASUAL E A QUALIDADE BATEU MUITA MARCA CARA 😱',
    'LEVE, CONFORTÁVEL E COMBINA COM TUDO: MEU NOVO TÊNIS FAVORITO ✨',
  ],
  chinelo_slide: [
    'O CHINELO MAIS MACIO QUE PARECE QUE VOCÊ TÁ PISANDO NAS NUVENS ☁️🔥',
    'NÃO QUERO TIRAR DO PÉ: OLHA O CONFORTO DESSE CHINELO SLIDE 😱',
  ],
  default: [
    'CHEGOU ESSE CALÇADO DO TIKTOK SHOP E EU FIQUEI CHOCADO COM A QUALIDADE 😱🔥',
    'CONFORTO REAL NO PÉ E ACABAMENTO IMPECÁVEL POR UM PREÇO SURREAL 🥾✨',
    'ESSE CALÇADO TÁ ESGOTANDO RÁPIDO NO TIKTOK SHOP E NÃO É À TOA 👀🔥',
  ],
};

const HEADLINE_TEMPLATES_FEMALE_SHOE: Record<string, string[]> = {
  bota_feminina: [
    'A BOTA MAIS LINDA E CONFORTÁVEL QUE COMPREI NO TIKTOK SHOP 😍🔥',
    'NÃO MACHUCA NADA E DEIXA QUALQUER LOOK PODEROSO ✨🥾',
    'CHEGOU MINHA BOTA NOVA E O ACABAMENTO É PERFEITO 😱💖',
  ],
  sandalia_salto: [
    'SALTO ESTÁVEL QUE DÁ PRA USAR A NOITE INTEIRA SEM CANSAR 😍✨',
    'A SANDÁLIA QUE DEIXA QUALQUER VESTIDO COM CARA DE GRIFE 💖🔥',
    'OLHA ESSA SANDÁLIA DO TIKTOK SHOP ANTES QUE ACABE SUA NUMERAÇÃO 😱',
  ],
  rasteirinha: [
    'A RASTEIRINHA MAIS LINDA E LEVINHA PRO DIA A DIA 😍✨',
    'CONFORTÁVEL, ELEGANTE E COM PREÇO DE ACHADINHO DO TIKTOK SHOP 💖',
  ],
  tenis_feminino: [
    'O TÊNIS FEMININO QUE COMBINA COM VESTIDO, CALÇA E TUDO 😍👟',
    'LEVINHO E ESTILOSO: ESSE TÊNIS DO TIKTOK SHOP É PERFEITO 🔥✨',
  ],
  default: [
    'ESSE CALÇADO FEMININO É O ACHADINHO MAIS PERFEITO DO TIKTOK SHOP 😍✨',
    'SUPER CONFORTÁVEL E LINDO NO PÉ: GARANTA ANTES QUE ESGOTE 💖🔥',
  ],
};

function classifyShoeForBank(productName: string, productInfo = ''): {
  categoryKey: string;
  tagSlug: string;
} {
  const norm = normalizeCalcadosText(`${productName} ${productInfo}`);

  if (/\b(coturno\s+tatico|bota\s+tatica|coturno\s+militar|bota\s+trilha|trilha)\b/.test(norm)) {
    return { categoryKey: 'coturno_tatico', tagSlug: '#coturnotatico' };
  }
  if (/\b(bota\s+country|botina\s+country|texana|country|rodeio)\b/.test(norm)) {
    return { categoryKey: 'bota_country', tagSlug: '#botacountry' };
  }
  if (/\b(chelsea|botina)\b/.test(norm)) {
    return { categoryKey: 'bota_chelsea', tagSlug: '#botachelsea' };
  }
  if (/\b(coturno)\b/.test(norm)) {
    return { categoryKey: 'coturno_tatico', tagSlug: '#coturno' };
  }
  if (/\b(sapato\s+social|mocassim|derby|oxford|loafer)\b/.test(norm)) {
    return { categoryKey: 'sapato_social', tagSlug: '#sapatosocial' };
  }
  if (/\b(sandalia|salto|scarpin|tamanco|mule)\b/.test(norm)) {
    return { categoryKey: 'sandalia_salto', tagSlug: '#sandaliafeminina' };
  }
  if (/\b(rasteirinha|sapatilha|papete)\b/.test(norm)) {
    return { categoryKey: 'rasteirinha', tagSlug: '#rasteirinha' };
  }
  if (/\b(chinelo|slide)\b/.test(norm)) {
    return { categoryKey: 'chinelo_slide', tagSlug: '#chineloslide' };
  }
  if (/\b(corrida|running|esportivo|academia|caminhada)\b/.test(norm)) {
    return { categoryKey: 'tenis_esportivo', tagSlug: '#tenisesportivo' };
  }
  if (/\b(tenis|sneaker|sapatenis)\b/.test(norm)) {
    return { categoryKey: 'tenis_casual', tagSlug: '#teniscasual' };
  }
  if (/\b(bota)\b/.test(norm)) {
    return { categoryKey: 'bota_feminina', tagSlug: '#bota' };
  }

  return { categoryKey: 'default', tagSlug: '#calcados' };
}

export function resolveCalcadosHashtags(
  productName: string,
  influencer: 'Mulher' | 'Homem' | null,
  productInfo = ''
): string {
  const { tagSlug } = classifyShoeForBank(productName, productInfo);
  if (influencer === 'Homem') {
    return `#modamasculina ${tagSlug} #calcadosmasculinos #fypシ`;
  }
  if (influencer === 'Mulher') {
    return `#modafeminina ${tagSlug} #calcadosfemininos #fypシ`;
  }
  return `#calcados ${tagSlug} #achadinhos #fypシ`;
}

export function resolveCalcadosHeadlineAndHashtags(
  productName: string,
  influencer: 'Mulher' | 'Homem' | null = 'Homem',
  productInfo = '',
  seedIndex = 0
): CalcadosHeadlineAndHashtags {
  const { categoryKey } = classifyShoeForBank(productName, productInfo);
  const qty = detectProductQuantityCount(`${productName} ${productInfo}`);

  const isFemale = influencer === 'Mulher';
  const pool = isFemale
    ? HEADLINE_TEMPLATES_FEMALE_SHOE[categoryKey] ||
      (categoryKey === 'tenis_casual' || categoryKey === 'tenis_esportivo'
        ? HEADLINE_TEMPLATES_FEMALE_SHOE.tenis_feminino
        : HEADLINE_TEMPLATES_FEMALE_SHOE.default)
    : HEADLINE_TEMPLATES_MALE_SHOE[categoryKey] || HEADLINE_TEMPLATES_MALE_SHOE.default;

  const chosen = pool[Math.abs(seedIndex) % pool.length];
  const headline =
    qty && qty >= 2 && !chosen.includes(`${qty} `)
      ? chosen.replace(/^([^!😱🔥✨🥾👞👟😍💖☁️🚀👀]+)/, `KIT ${qty} PARES: $1`)
      : chosen;

  return {
    headline,
    hashtags: resolveCalcadosHashtags(productName, influencer, productInfo),
  };
}

export function resolveCalcadosMultipleDistinctHeadlines(
  productName: string,
  influencer: 'Mulher' | 'Homem' | null = 'Homem',
  productInfo = '',
  count = 1
): string[] {
  const { categoryKey } = classifyShoeForBank(productName, productInfo);
  const isFemale = influencer === 'Mulher';
  const primaryPool = isFemale
    ? HEADLINE_TEMPLATES_FEMALE_SHOE[categoryKey] || HEADLINE_TEMPLATES_FEMALE_SHOE.default
    : HEADLINE_TEMPLATES_MALE_SHOE[categoryKey] || HEADLINE_TEMPLATES_MALE_SHOE.default;
  const fallbackPool = isFemale ? HEADLINE_TEMPLATES_FEMALE_SHOE.default : HEADLINE_TEMPLATES_MALE_SHOE.default;

  const combined = Array.from(new Set([...primaryPool, ...fallbackPool]));
  const result: string[] = [];
  for (let i = 0; i < count; i++) {
    result.push(combined[i % combined.length]);
  }
  return result;
}
