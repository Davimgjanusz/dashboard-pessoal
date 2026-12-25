// Conversa com o modelo de linguagem. Todo pedido diz o formato (um esquema Zod) que a
// resposta precisa seguir.
import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { ErroAmigavel } from '@/biblioteca/ErroAmigavel';
import { criarClienteGemini, traduzirErroGemini } from '@/biblioteca/gemini';
import { ehModeloClaude } from '@/biblioteca/modelosIA';
import { esquemaRespostaModelo } from './esquemas';

const TEMPO_LIMITE_MS = 60000;
const ERRO_PADRAO = 'Não consegui pensar em uma resposta agora. Tente novamente.';

// O raciocínio do modelo também conta aqui; o tamanho da fala é controlado pelas instruções.
const LIMITE_TOKENS_RESPOSTA = 8000;

function traduzirErroClaude(erro, modelo) {
  if (erro instanceof Anthropic.CredentialsError) {
    return 'Claude não configurado: preencha ANTHROPIC_API_KEY no arquivo .env.local e reinicie o servidor.';
  }
  if (erro instanceof Anthropic.AuthenticationError || erro instanceof Anthropic.PermissionDeniedError) {
    return 'A Anthropic recusou a chave. Confira ANTHROPIC_API_KEY no arquivo .env.local.';
  }
  if (erro instanceof Anthropic.PaymentRequiredError) {
    return 'A Anthropic recusou a cobrança. Confira os créditos da sua conta.';
  }
  if (erro instanceof Anthropic.NotFoundError) {
    return `O modelo "${modelo}" não está disponível para esta chave. Escolha outro nos ajustes.`;
  }
  if (erro instanceof Anthropic.RateLimitError) {
    return 'O limite de uso do Claude foi atingido. Aguarde um pouco e tente novamente.';
  }
  if (erro instanceof Anthropic.APIConnectionTimeoutError) {
    return 'O Claude demorou demais para responder. Tente novamente.';
  }
  if (erro instanceof Anthropic.APIConnectionError) {
    return 'Não foi possível conectar à Anthropic. Confira a sua internet.';
  }
  if (erro instanceof Anthropic.APIError && erro.status >= 500) {
    return 'O Claude está indisponível no momento. Tente novamente em instantes.';
  }
  return ERRO_PADRAO;
}

async function perguntarAoClaude({ modelo, instrucoes, contexto, mensagens, formato }) {
  // Se o modelo recusar por engano dos filtros, a Anthropic refaz o pedido em outro.
  // O Haiku não tem esse recurso.
  const comSubstituto = !modelo.startsWith('claude-haiku');

  let resposta;
  try {
    const cliente = new Anthropic({ timeout: TEMPO_LIMITE_MS, maxRetries: 1 });
    resposta = await cliente.beta.messages.create({
      model: modelo,
      max_tokens: LIMITE_TOKENS_RESPOSTA,
      ...(comSubstituto && { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }),
      system: [
        { type: 'text', text: instrucoes, cache_control: { type: 'ephemeral' } },
        ...(contexto ? [{ type: 'text', text: contexto }] : []),
      ],
      output_config: { effort: 'low', format: betaZodOutputFormat(formato) },
      messages: mensagens.map(({ papel, texto }) => ({
        role: papel === 'pessoa' ? 'user' : 'assistant',
        content: texto,
      })),
    });
  } catch (erro) {
    console.error('Erro do Claude:', erro);
    throw new ErroAmigavel(traduzirErroClaude(erro, modelo));
  }

  if (resposta.stop_reason === 'refusal') {
    throw new ErroAmigavel('O modelo preferiu não responder a isso. Tente perguntar de outro jeito.');
  }
  return resposta.content.filter(({ type }) => type === 'text').map(({ text }) => text).join('');
}

async function perguntarAoGemini({ modelo, instrucoes, contexto, mensagens, formato }) {
  const cliente = criarClienteGemini(TEMPO_LIMITE_MS);
  try {
    const resposta = await cliente.models.generateContent({
      model: modelo,
      contents: mensagens.map(({ papel, texto }) => ({
        role: papel === 'pessoa' ? 'user' : 'model',
        parts: [{ text: texto }],
      })),
      config: {
        systemInstruction: contexto ? `${instrucoes}\n\n${contexto}` : instrucoes,
        responseMimeType: 'application/json',
        responseJsonSchema: z.toJSONSchema(formato),
        maxOutputTokens: LIMITE_TOKENS_RESPOSTA,
        thinkingConfig: { thinkingLevel: 'LOW' },
      },
    });
    return resposta.text ?? '';
  } catch (erro) {
    console.error('Erro do Gemini:', erro);
    throw new ErroAmigavel(traduzirErroGemini(erro, { modelo, mensagemPadrao: ERRO_PADRAO }));
  }
}

function lerJson(texto) {
  try {
    return JSON.parse(texto);
  } catch {
    return null;
  }
}

// A marcação de markdown sai porque seria lida em voz alta.
export function limparFala(texto) {
  return texto.replace(/[*`]|^#+\s*/gm, '').trim();
}

function recusarResposta(texto) {
  console.error('Resposta do modelo fora do formato esperado:', texto.slice(0, 500));
  throw new ErroAmigavel('O modelo não devolveu uma resposta válida. Tente perguntar de novo.');
}

// pedido: { modelo, instrucoes, contexto, mensagens, formato }. Uma resposta vazia, cortada
// no meio ou fora do formato vira erro, para nunca ser falada nem guardada.
export async function perguntar(pedido) {
  const texto = ehModeloClaude(pedido.modelo) ? await perguntarAoClaude(pedido) : await perguntarAoGemini(pedido);
  const { success: valida, data: dados } = pedido.formato.safeParse(lerJson(texto));
  return valida ? dados : recusarResposta(texto);
}

// A conversa do Celo: devolve o que dizer e o que guardar na memória.
export async function pensar(pedido) {
  const dados = await perguntar({ ...pedido, formato: esquemaRespostaModelo });
  const resposta = limparFala(dados.resposta);
  return resposta === '' ? recusarResposta(dados.resposta) : { resposta, memorias: dados.memorias };
}
