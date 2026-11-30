import { CalcadosMasterId } from './types';

export interface CalcadosMasterPromptItem {
  id: CalcadosMasterId;
  shortName: string;
  badgeText: string;
  targetCategory: string;
  suggestedModelLabel: string;
  supportsPlusSize: boolean;
  fullKlingPrompt: string;
}

export const PROMPT_11_94K_KLING_2_5_TURBO = `PROMPT 11.94K — KLING 2.5 TURBO

Vídeo demonstrativo em primeira pessoa (POV). Reproduzir esta sequência:

0–1,5s: Uma mão segura o calçado apoiado na superfície e o levanta suavemente, mantendo a frente e a parte superior voltadas para a câmera.
1,5–3s: Sustentar o calçado no ar e fazer pequenos ajustes de inclinação, sem mudar o ângulo de forma a revelar áreas ocultas.
3–4,5s: A outra mão entra no enquadramento e desliza delicadamente os dedos sobre a parte superior visível.
4,5–6s: Continuar o toque, percorrendo a superfície em direção à região frontal.
6–7,5s: Os dedos acompanham o contorno frontal e as costuras que já estão visíveis na referência, sem virar o calçado.
7,5–10s: As duas mãos aproximam lentamente o calçado da câmera, mantendo a mesma orientação, até formar um close frontal dos detalhes visíveis.

REGRA CRÍTICA DE FIDELIDADE E ÂNGULO: A imagem anexada é a única fonte visual do produto. Reproduzir 100% o calçado nela mostrado. Não girar, virar, tombar ou rotacionar o produto para revelar traseira, lado oposto, interior, sola ou qualquer área que não esteja claramente visível na referência. Não completar partes ocultas nem imaginar detalhes. Manter sempre a orientação original; permitir somente pequenas inclinações dentro do mesmo ângulo já mostrado e aproximação/afastamento da câmera. Se um movimento revelar uma área não mostrada, não o executar: manter o ângulo seguro.

Preservar exatamente formato, proporções, tamanho relativo, cor, material, textura, costuras, acessórios, logotipo e todos os detalhes visíveis. Não deformar, redesenhar, acrescentar ou remover nada. Mãos e câmera se adaptam ao produto, nunca o contrário. Movimentos suaves e realistas. Sem fala, narração, texto ou legenda.`;

export const CALCADOS_MASTER_PROMPTS_GALLERY: CalcadosMasterPromptItem[] = [
  {
    id: 'pov_calcado_11k',
    shortName: '01. POV Calçado 11.94K',
    badgeText: 'KLING 2.5 TURBO • POV CALÇADOS',
    targetCategory: 'Todos os Calçados (Coturnos, Botas, Tênis, Sociais, Sandálias)',
    suggestedModelLabel: 'Mãos / POV em Primeira Pessoa',
    supportsPlusSize: true,
    fullKlingPrompt: PROMPT_11_94K_KLING_2_5_TURBO,
  },
];

export function getCalcadosMasterPromptById(
  id?: CalcadosMasterId | string | null
): CalcadosMasterPromptItem {
  return (
    CALCADOS_MASTER_PROMPTS_GALLERY.find((m) => m.id === id) ||
    CALCADOS_MASTER_PROMPTS_GALLERY[0]
  );
}
