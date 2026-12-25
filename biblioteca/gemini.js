// Acesso ao Google Gemini compartilhado entre os módulos. Só roda no servidor.
import 'server-only';
import { GoogleGenAI } from '@google/genai';
import { ErroAmigavel } from './ErroAmigavel';

export function criarClienteGemini(tempoLimiteMs) {
  if (!process.env.GEMINI_API_KEY) {
    throw new ErroAmigavel(
      'Gemini não configurado: preencha GEMINI_API_KEY no arquivo .env.local e reinicie o servidor.',
    );
  }

  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { timeout: tempoLimiteMs },
  });
}

export function traduzirErroGemini(erro, { modelo, mensagemPadrao }) {
  const mensagemOriginal = erro.message ?? '';

  if (erro.name === 'AbortError' || /timed? ?out/i.test(mensagemOriginal)) {
    return 'O Gemini demorou demais para responder. Tente novamente.';
  }
  if (mensagemOriginal.includes('fetch failed')) {
    return 'Não foi possível conectar ao Gemini. Confira a sua internet.';
  }
  if (
    mensagemOriginal.includes('API_KEY_INVALID') ||
    erro.status === 401 ||
    erro.status === 403
  ) {
    return 'O Gemini recusou a chave. Confira GEMINI_API_KEY no arquivo .env.local.';
  }
  if (erro.status === 404) {
    return `O modelo "${modelo}" não está disponível para esta chave ou foi descontinuado. Escolha outro modelo e tente novamente.`;
  }
  if (erro.status === 429) {
    return 'O limite de uso deste modelo do Gemini foi atingido. Aguarde um pouco ou escolha outro modelo.';
  }
  if (erro.status >= 500) {
    return 'O Gemini está indisponível no momento. Tente novamente em instantes ou escolha outro modelo.';
  }
  return mensagemPadrao;
}
