// Junta o que vem do banco com as metas e correções da pessoa. Os dados do banco ficam só na
// memória do servidor. Nada daqui pode ser lido pelo Celo, cuja IA usa uma chave gratuita.
import 'server-only';
import { chaveDoDia } from '@/app/celo/rotina/datas';
import { criarCache } from '@/biblioteca/cache';
import { ErroAmigavel } from '@/biblioteca/ErroAmigavel';
import { guardarCarteira, lerPlanejamento } from './armazenamento';
import { acharAssinaturas } from './assinaturas';
import {
  acharMesesInteiros,
  agruparParcelas,
  calcularFluxo,
  calcularSobraMedia,
  montarCartoes,
  resumirCategorias,
  somarSaldos,
} from './calculos';
import { contasParaMetas, montarCarteira } from './carteira';
import { classificar } from './classificar';
import { mesDe, somarMeses } from './meses';
import { calcularMetas } from './metas';
import { montarOrcamento } from './orcamento';
import { lerContas, lerFaturaAtual, lerFaturasVencidas, lerLancamentos, lerParcelas, sincronizar } from './pierre';
import { lerAplicacoes } from './pluggy';
import { montarBase } from './projecao';

const VALIDADE_MS = 10 * 60 * 1000;
const INTERVALO_DE_SINCRONIZACAO_MS = 60 * 1000;
const MESES_DE_HISTORICO = 13;

const cache = criarCache('financas');

const NOMES_DAS_FONTES = {
  contas: 'Contas e saldos',
  lancamentos: 'Extrato',
  parcelas: 'Parcelas do cartão',
  faturasVencidas: 'Faturas anteriores',
  faturasAtuais: 'Fatura atual',
};

async function lerFaturasAtuais(contas) {
  const leituras = await Promise.all(
    montarCartoes(contas, [], []).map(({ id }) => lerFaturaAtual(id)),
  );
  return {
    itens: leituras.flatMap(({ itens }) => itens),
    recusados: leituras.reduce((total, { recusados }) => total + recusados, 0),
  };
}

// Os investimentos vêm do Pluggy. Se ele falhar, vale a última carteira guardada no computador.
async function lerCarteira() {
  try {
    const leitura = await lerAplicacoes();
    if (!leitura) return { configurada: false, itens: null, lidaEm: null, recusados: 0, problema: null };
    return { configurada: true, ...(await guardarCarteira(leitura.itens)), recusados: leitura.recusados, problema: null };
  } catch (erro) {
    if (!(erro instanceof ErroAmigavel)) console.error('Finanças: falha ao ler a carteira.', erro);
    const { carteira } = await lerPlanejamento();
    const mensagem = erro instanceof ErroAmigavel ? erro.message : 'Não foi possível ler agora.';
    return { configurada: true, itens: null, lidaEm: null, ...carteira, recusados: 0, problema: mensagem };
  }
}

// Cada fonte falha sozinha: fica o que ela já tinha antes, com um aviso.
async function buscarNoBanco(anterior) {
  const hoje = chaveDoDia(new Date());
  const periodo = { de: `${somarMeses(mesDe(hoje), 1 - MESES_DE_HISTORICO)}-01`, ate: hoje };
  const fontes = {};
  const problemas = [];
  const avisos = [];
  let primeiroErro = null;

  async function ler(fonte, promessa) {
    try {
      const { itens, recusados } = await promessa;
      fontes[fonte] = itens;
      if (recusados > 0) {
        avisos.push(`${NOMES_DAS_FONTES[fonte]}: ${recusados} de ${recusados + itens.length} itens vieram incompletos e ficaram de fora.`);
      }
    } catch (erro) {
      if (!(erro instanceof ErroAmigavel)) console.error(`Finanças: falha ao ler ${fonte}.`, erro);
      primeiroErro ??= erro;
      fontes[fonte] = anterior?.fontes[fonte] ?? null;
      const mensagem = erro instanceof ErroAmigavel ? erro.message : 'Não foi possível ler agora.';
      problemas.push(`${NOMES_DAS_FONTES[fonte]}: ${mensagem}${fontes[fonte] ? ' Mostrando a leitura anterior.' : ''}`);
    }
  }

  await Promise.all([
    ler('contas', lerContas()).then(() => ler('faturasAtuais', lerFaturasAtuais(fontes.contas ?? []))),
    ler('lancamentos', lerLancamentos(periodo)),
    ler('parcelas', lerParcelas(periodo)),
    ler('faturasVencidas', lerFaturasVencidas()),
    lerCarteira().then((carteira) => {
      fontes.carteira = carteira;
      if (carteira.problema) {
        problemas.push(`Investimentos: ${carteira.problema}${carteira.itens ? ' Mostrando a leitura anterior.' : ''}`);
      }
      if (carteira.recusados > 0) {
        const total = carteira.recusados + carteira.itens.length;
        avisos.push(`Investimentos: ${carteira.recusados} de ${total} itens vieram incompletos e ficaram de fora.`);
      }
    }),
  ]);

  // Sem contas nem extrato não há o que mostrar.
  if (!fontes.contas && !fontes.lancamentos) throw primeiroErro;
  return { fontes, problemas, avisos, lidoEm: new Date().toISOString() };
}

// A conta e o cartão do mesmo banco podem ter o mesmo nome: o tipo desempata.
function distinguirNomes(contas) {
  const repetido = (nome) => contas.filter((conta) => conta.nome === nome).length > 1;
  return contas.map((conta) =>
    repetido(conta.nome) ? { ...conta, nome: `${conta.nome} (${conta.tipo === 'CREDIT' ? 'cartão' : 'conta'})` } : conta,
  );
}

function montarPainel({ fontes, problemas, avisos, lidoEm }, planejamento, avisosDoBanco) {
  const hoje = chaveDoDia(new Date());
  const mesAtual = mesDe(hoje);
  const contas = fontes.contas && distinguirNomes(fontes.contas);
  const nomes = new Map(contas?.map(({ id, nome }) => [id, nome]));
  const parcelas = fontes.parcelas ?? [];

  const lancamentos =
    fontes.lancamentos &&
    classificar(fontes.lancamentos, planejamento.correcoes).map((item) => ({ ...item, conta: nomes.get(item.contaId) ?? item.conta }));
  const desligadas = contas?.filter(({ ativa }) => !ativa).map(({ nome }) => `${nome}: a conexão com o banco está desligada no Pierre.`) ?? [];
  const fluxo = lancamentos && calcularFluxo(lancamentos, mesAtual, MESES_DE_HISTORICO);
  const inteiros = lancamentos && acharMesesInteiros(lancamentos, fluxo, mesAtual);
  const sobraMedia = lancamentos && calcularSobraMedia(inteiros);
  const dispensadas = new Set(planejamento.assinaturasDispensadas);
  const assinaturas =
    lancamentos &&
    acharAssinaturas(lancamentos, parcelas, hoje).map((item) => ({ ...item, dispensada: dispensadas.has(item.id) }));
  const saldoEmConta = contas && somarSaldos(contas, 'BANK');
  const cartoes = contas && montarCartoes(contas, fontes.faturasAtuais ?? [], fontes.faturasVencidas ?? []);
  const carteira = montarCarteira(fontes.carteira, hoje);
  const contasDasMetas = contasParaMetas(contas, carteira);

  return {
    hoje,
    lidoEm,
    avisos: [...avisosDoBanco, ...desligadas, ...problemas, ...avisos],
    contas,
    saldoEmConta,
    carteira,
    cartoes,
    parcelas: fontes.parcelas && agruparParcelas(parcelas, hoje),
    lancamentos,
    fluxo,
    sobraMedia,
    categorias: lancamentos && resumirCategorias(lancamentos, mesAtual),
    assinaturas,
    contasDasMetas,
    metas: calcularMetas(planejamento.metas, { contas: contasDasMetas, sobraMedia, mesAtual }),
    orcamento:
      lancamentos && montarOrcamento(planejamento.orcamentos, lancamentos, { meses: inteiros.map(({ mes }) => mes), hoje }),
    projecao:
      lancamentos && saldoEmConta !== null
        ? montarBase({
            lancamentos,
            inteiros,
            assinaturas,
            parcelas: fontes.parcelas,
            cartoes,
            saldoEmConta,
            informada: planejamento.baseDaProjecao,
            hoje,
          })
        : null,
  };
}

// guardado: usa o que já está na memória, mesmo antigo. Serve para responder logo depois de
// salvar uma meta, sem esperar o banco.
export async function lerFinancas({ forcar = false, guardado = false, avisosDoBanco } = {}) {
  const planejamento = await lerPlanejamento();
  const banco =
    (guardado && cache.espiar('banco')) ||
    (await cache.lembrar('banco', { validade: VALIDADE_MS, forcar }, buscarNoBanco));
  // O que o banco pediu na última sincronização continua valendo até a próxima.
  return montarPainel(banco, planejamento, avisosDoBanco ?? cache.espiar('sincronizacao')?.avisos ?? []);
}

// Pede dados novos ao banco e lê tudo de novo. Se só o pedido falhar, a leitura ainda acontece.
export async function atualizarFinancas() {
  let avisosDoBanco;
  try {
    ({ avisos: avisosDoBanco } = await cache.lembrar(
      'sincronizacao',
      { validade: INTERVALO_DE_SINCRONIZACAO_MS },
      async () => ({ avisos: await sincronizar() }),
    ));
  } catch (erro) {
    if (!(erro instanceof ErroAmigavel)) throw erro;
    avisosDoBanco = [`O banco não foi sincronizado: ${erro.message}`];
  }
  return lerFinancas({ forcar: true, avisosDoBanco });
}
