// Decide o que cada lançamento significa nos cálculos. Contar tudo somaria duas vezes: a compra
// no cartão e, depois, o pagamento da fatura; ou o dinheiro que só mudou de conta.
import { contarDias } from '@/app/celo/rotina/datas';
import { normalizar } from './textos';

const FATURA =
  /pagamento (de |da |do )?fatura|credit card payment|fatura (paga|cartao|do cartao|de cartao)|(pag|pagto|pgto|pagamento)\b.*\bcartao/;
const PAGAMENTO_NO_CARTAO = /\bpag(to|amento)?\b|\bpgto\b|payment/;
const ENTRE_CONTAS = /mesma titularidade|entre contas|same person|transferencia (interna|propria)|contas proprias/;
const RENDIMENTO = /\brend(imentos?)?\b|\bjuros\b|dividendo|\bjcp\b|interest/;
const INVESTIMENTO =
  /investiment|\baplic(acao|acoes)?\b|\bresg(ate)?\b|\bcdb\b|\blci\b|\blca\b|tesouro direto|poupanca|fixed income|mutual fund/;
export const TRANSFERENCIA = /transf|\bpix\b|\bted\b|\bdoc\b/;

export const textoDe = ({ categoria, descricao }) => normalizar(`${categoria} ${descricao}`);

export const MOTIVOS = {
  fatura: 'pagamento de fatura',
  entreContas: 'entre contas suas',
  investimento: 'aplicação ou resgate',
  outraMoeda: 'outra moeda',
  pessoa: 'marcado por você',
};

function acharMotivo(lancamento) {
  const texto = textoDe(lancamento);
  if (lancamento.moeda !== 'BRL') return 'outraMoeda';
  if (lancamento.noCartao) {
    return lancamento.sentido === 'entrada' && (FATURA.test(texto) || PAGAMENTO_NO_CARTAO.test(texto)) ? 'fatura' : null;
  }
  if (FATURA.test(texto)) return 'fatura';
  if (lancamento.mesmoDono || ENTRE_CONTAS.test(texto)) return 'entreContas';
  if (INVESTIMENTO.test(texto) && !RENDIMENTO.test(texto)) return 'investimento';
  return null;
}

// Saiu de uma conta e entrou em outra, com o mesmo valor, em até um dia.
function acharPares(lancamentos) {
  const transferencias = lancamentos.filter(
    (item) => !item.noCartao && item.moeda === 'BRL' && TRANSFERENCIA.test(textoDe(item)),
  );
  const entradasPorValor = Map.groupBy(
    transferencias.filter(({ sentido }) => sentido === 'entrada'),
    ({ valor }) => valor,
  );
  const pares = new Set();
  for (const saida of transferencias.filter(({ sentido }) => sentido === 'saida')) {
    const entrada = entradasPorValor
      .get(saida.valor)
      ?.find((item) => !pares.has(item.id) && item.contaId !== saida.contaId && Math.abs(contarDias(saida.dia, item.dia)) <= 1);
    if (entrada) pares.add(entrada.id).add(saida.id);
  }
  return pares;
}

// Acrescenta efeito ('entrada', 'gasto', 'estorno' ou null, quando não conta) e o motivo de não
// contar. correcoes tem o que a pessoa decidiu: { [id]: true para contar, false para não contar }.
export function classificar(lancamentos, correcoes = {}) {
  const pares = acharPares(lancamentos);
  return lancamentos.map((lancamento) => {
    let motivo = acharMotivo(lancamento) ?? (pares.has(lancamento.id) ? 'entreContas' : null);
    const correcao = correcoes[lancamento.id];
    if (motivo !== 'outraMoeda' && correcao !== undefined) motivo = correcao ? null : 'pessoa';

    let efeito = null;
    if (!motivo) {
      if (lancamento.sentido === 'saida') efeito = 'gasto';
      else efeito = lancamento.noCartao ? 'estorno' : 'entrada';
    }
    return { ...lancamento, efeito, motivo };
  });
}
