// Contas do Google e ajustes da rotina, guardados só neste computador.
import 'server-only';
import { randomUUID } from 'node:crypto';
import { criarArquivoLocal } from '@/biblioteca/arquivoLocal';
import { ErroAmigavel } from '@/biblioteca/ErroAmigavel';
import { esquecer } from './cache';
import { esquemaArquivo } from './esquemas';
import { retirarEntrada, revogar, trocarCodigo } from './google';

const arquivo = criarArquivoLocal('celo.json', esquemaArquivo);

export const lerAjustes = arquivo.ler;

// O que a tela pode saber: nunca o token nem a chave secreta.
export function resumirAjustes({ contas, cidade, assuntos, digestAutomatico }) {
  return {
    contas: contas.map(({ id, apelido, cor, email, tokenDeRenovacao, permissoes, liberadaParaIA }) => ({
      id,
      apelido,
      cor,
      email,
      permissoes,
      liberadaParaIA,
      conectada: tokenDeRenovacao !== null,
    })),
    cidade: cidade?.nome ?? '',
    assuntos,
    digestAutomatico,
  };
}

function exigirConta(contas, id) {
  const conta = contas.find((item) => item.id === id);
  if (!conta) throw new ErroAmigavel('Essa conta não existe mais. Recarregue a página.');
  return conta;
}

export async function obterConta(id) {
  return exigirConta((await lerAjustes()).contas, id);
}

// A lista de contas mudou: o que veio delas é buscado de novo na próxima leitura.
function esquecerLeituras(contaId) {
  esquecer(`acesso:${contaId}`);
  esquecer('agenda');
  esquecer('emails');
}

export async function adicionarConta({ apelido, cor, clienteId, clienteSegredo }) {
  const id = randomUUID();
  const cliente = { id: clienteId, segredo: clienteSegredo };
  await arquivo.alterar((dados) => ({ ...dados, contas: [...dados.contas, { id, apelido, cor, cliente }] }));
  return id;
}

export async function alterarConta(id, mudancas) {
  const dados = await arquivo.alterar((atual) => {
    exigirConta(atual.contas, id);
    return { ...atual, contas: atual.contas.map((conta) => (conta.id === id ? { ...conta, ...mudancas } : conta)) };
  });
  esquecerLeituras(id);
  return dados;
}

export async function removerConta(id) {
  const conta = await obterConta(id);
  const dados = await arquivo.alterar((atual) => ({ ...atual, contas: atual.contas.filter((item) => item.id !== id) }));
  esquecerLeituras(id);
  if (conta.tokenDeRenovacao) await revogar(conta.tokenDeRenovacao);
  return dados;
}

export async function salvarPreferencias(preferencias) {
  return arquivo.alterar((atual) => ({ ...atual, ...preferencias }));
}

// Termina a entrada quando o Google devolve a pessoa ao dashboard. Devolve uma das
// chaves de RESULTADOS_DA_ENTRADA.
export async function concluirEntrada({ estado, codigo }) {
  const entrada = retirarEntrada(estado);
  if (!entrada) return 'vencida';
  if (!codigo) return 'negada';

  try {
    const { contas } = await lerAjustes();
    const conta = exigirConta(contas, entrada.contaId);
    const { email, tokenDeRenovacao, permissoes } = await trocarCodigo(conta.cliente, { codigo, ...entrada });

    if (!tokenDeRenovacao || permissoes.length === 0) return 'negada';
    if (email && contas.some((outra) => outra.id !== conta.id && outra.email === email)) return 'repetida';

    await alterarConta(conta.id, { email, tokenDeRenovacao, permissoes });
    return permissoes.length === 2 ? 'ok' : 'parcial';
  } catch (erro) {
    console.error('Entrada no Google não concluída:', erro.message);
    return { invalid_grant: 'vencida', invalid_client: 'credencial' }[erro.motivo] ?? 'falhou';
  }
}

// Consulta cada conta conectada em separado. Se uma falhar, o aviso entra em problemas e
// ficam os itens que ela já tinha; as outras seguem normalmente.
export async function consultarContas(permissao, { buscar, itensAnteriores = [], lidosEm }) {
  const { contas } = await lerAjustes();
  const legiveis = contas.filter(({ tokenDeRenovacao, permissoes }) => tokenDeRenovacao && permissoes.includes(permissao));
  const problemas = [];
  const falhas = [];

  const porConta = await Promise.all(
    legiveis.map(async (conta) => {
      const avisar = (mensagem) => problemas.push({ contaId: conta.id, apelido: conta.apelido, mensagem });
      try {
        return await buscar(conta, avisar);
      } catch (erro) {
        console.error(`Rotina: falha ao ler ${permissao} de uma conta.`, erro instanceof ErroAmigavel ? erro.message : erro);
        const mensagem = erro instanceof ErroAmigavel ? erro.message : 'Não foi possível ler esta conta agora.';
        avisar(mensagem);
        falhas.push(`${conta.apelido}: ${mensagem}`);
        return itensAnteriores.filter(({ contaId }) => contaId === conta.id);
      }
    }),
  );

  const itens = porConta.flat();
  const nenhumaRespondeu = falhas.length > 0 && falhas.length === legiveis.length;
  // Sem nada guardado, precisa ser um erro: uma lista vazia pareceria um dia livre.
  if (nenhumaRespondeu && itens.length === 0) throw new ErroAmigavel(falhas[0]);
  return {
    itens,
    problemas,
    semConta: legiveis.length === 0,
    atualizadoEm: nenhumaRespondeu ? lidosEm : new Date().toISOString(),
  };
}
