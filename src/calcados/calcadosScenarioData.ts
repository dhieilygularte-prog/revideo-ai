export interface CalcadosScenarioItem {
  id: string;
  number: number;
  name: string;
  description: string;
  url: string;
  thumbnailUrl: string;
  hasVisibleFeet: boolean;
  defaultClothesContext: string;
}

export const CALCADOS_SCENARIO_GALLERY_ITEMS: CalcadosScenarioItem[] = [
  {
    id: 'cenario_calcado_1',
    number: 1,
    name: 'Balcão Mármore Escuro & Caixa',
    description:
      'Balcão elegante em mármore preto veiado, painel amadeirado iluminado ao fundo, caixa preta sobre o balcão, mãos masculinas segurando o calçado principal em close lateral e o segundo pé apoiado ao fundo sobre o mármore.',
    url: '/calcados/scenarios/1.jpg',
    thumbnailUrl: '/calcados/scenarios/thumbnails/1.webp',
    hasVisibleFeet: false,
    defaultClothesContext: 'Apenas antebraços e mãos (relógio preto discreto no pulso esquerdo), sem pernas visíveis.',
  },
  {
    id: 'cenario_calcado_2',
    number: 2,
    name: 'Loja Country & Balcão Madeira',
    description:
      'Bancada rústica em madeira natural dentro de loja country com jaquetas de couro, chapéu e cintos ao fundo; mãos apresentando o calçado principal em primeiro plano com o segundo pé exposto sobre o balcão.',
    url: '/calcados/scenarios/2.jpg',
    thumbnailUrl: '/calcados/scenarios/thumbnails/2.webp',
    hasVisibleFeet: false,
    defaultClothesContext: 'Apenas antebraços e mãos apresentando o calçado no balcão amadeirado.',
  },
  {
    id: 'cenario_calcado_3',
    number: 3,
    name: 'POV Mesa, Caixa Aberta & Pés no Chão',
    description:
      'Ângulo em primeira pessoa (POV) olhando para baixo: uma mão segura o calçado na frente da caixa aberta sobre mesa escura (com celular, planta e notebook ao fundo), a outra mão toca o segundo pé na caixa e os dois pés calçam o par completo no piso amadeirado.',
    url: '/calcados/scenarios/3.jpg',
    thumbnailUrl: '/calcados/scenarios/thumbnails/3.webp',
    hasVisibleFeet: true,
    defaultClothesContext: 'Pernas e pés visíveis na base inferior da foto; adaptar calça/bermuda conforme a roupa aprovada.',
  },
  {
    id: 'cenario_calcado_4',
    number: 4,
    name: 'POV Piso Claro, Caixa & Pés Cruzados',
    description:
      'Ângulo POV ao lado da janela sobre piso porcelanato cinza claro: mão apresenta o calçado em close acima de caixa aberta no chão com papel de seda branco e segundo pé dentro, enquanto as pernas sentadas/cruzadas ao lado exibem o par calçado nos pés.',
    url: '/calcados/scenarios/4.jpg',
    thumbnailUrl: '/calcados/scenarios/thumbnails/4.webp',
    hasVisibleFeet: true,
    defaultClothesContext: 'Pernas visíveis na parte inferior/direita usando calça; adaptar calça/bermuda conforme a roupa aprovada.',
  },
  {
    id: 'cenario_calcado_5',
    number: 5,
    name: 'Loja Outdoor / Trilha & Balcão Rústico',
    description:
      'Balcão rústico de madeira em loja estilo trilha e aventura ao ar livre, com mochila tática, garrafas e painel com ícone de montanha ao fundo; mãos seguram o calçado em close e o segundo pé repousa sobre a bancada.',
    url: '/calcados/scenarios/5.jpg',
    thumbnailUrl: '/calcados/scenarios/thumbnails/5.webp',
    hasVisibleFeet: false,
    defaultClothesContext: 'Apenas antebraços e mãos apresentando o calçado sobre o balcão rústico.',
  },
];

export function getCalcadosScenarioById(id?: string | null): CalcadosScenarioItem | undefined {
  if (!id) return undefined;
  return CALCADOS_SCENARIO_GALLERY_ITEMS.find((s) => s.id === id);
}
