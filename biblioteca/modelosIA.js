// Modelos de IA oferecidos nos módulos. Os códigos vêm da documentação oficial
// (ai.google.dev e platform.claude.com). Se algum for descontinuado, a tela mostra
// uma mensagem pedindo para escolher outro.
export const MODELOS_GEMINI = [
  { valor: 'gemini-3.6-flash', rotulo: 'Gemini 3.6 Flash (estável, recomendado para specs)' },
  { valor: 'gemini-3.8-flash', rotulo: 'Gemini 3.8 Flash (mais capaz, novo)' },
  { valor: 'gemini-3.5-flash-lite', rotulo: 'Gemini 3.5 Flash-Lite (rápido, recomendado para conversar)' },
  { valor: 'gemini-3.1-pro-preview', rotulo: 'Gemini 3.1 Pro (preview, só no plano pago)' },
];

export const MODELO_PADRAO = 'gemini-3.6-flash';

export const MODELOS_CLAUDE = [
  { valor: 'claude-haiku-5-5', rotulo: 'Claude Haiku 5.5 (rápido e econômico)' },
  { valor: 'claude-sonnet-5-6', rotulo: 'Claude Sonnet 5.6 (equilibrado)' },
  { valor: 'claude-opus-5-6', rotulo: 'Claude Opus 5.6 (mais capaz)' },
];

export function ehModeloClaude(modelo) {
  return MODELOS_CLAUDE.some(({ valor }) => valor === modelo);
}
