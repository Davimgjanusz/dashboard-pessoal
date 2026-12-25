import 'server-only';
import { ErroAmigavel } from '@/biblioteca/ErroAmigavel';

const TEMPO_LIMITE_MS = 15000;

// fetch com limite de tempo e com a falta de conexão traduzida. O serviço vem com o artigo,
// como "O Google", porque abre a mensagem de erro. Quem chama confere o status da resposta.
export async function buscarNaInternet(servico, endereco, opcoes = {}) {
  try {
    return await fetch(endereco, { cache: 'no-store', signal: AbortSignal.timeout(TEMPO_LIMITE_MS), ...opcoes });
  } catch (erro) {
    console.error(`${servico}: ${erro.name}: ${erro.cause?.code ?? erro.message}`);
    throw new ErroAmigavel(
      erro.name === 'TimeoutError'
        ? `${servico} demorou demais para responder.`
        : `${servico} não respondeu. Confira a sua internet.`,
    );
  }
}
