// Saldo dos próximos meses e simulações. Roda no servidor, para montar a base, e no navegador,
// para a simulação responder na hora.
import { somarDias } from '@/app/celo/rotina/datas';
import { mesDe, somarMeses } from './meses';

const DIAS_DA_ESTIMATIVA_INICIAL = 30;
const MESES_PARA_CONFIAR = 3;
const MESES_ATE_DESISTIR = 600;

// Parcelas e assinaturas anuais ficam fora da média porque entram na projeção no mês certo.
function somarMovimento(lancamentos, foraDaMedia) {
  const soma = { entradas: 0, gastos: 0, aplicacoes: 0 };
  for (const item of lancamentos) {
    if (item.motivo === 'investimento') soma.aplicacoes += item.sentido === 'saida' ? item.valor : -item.valor;
    if (!item.efeito || foraDaMedia(item)) continue;
    if (item.efeito === 'entrada') soma.entradas += item.valor;
    else soma.gastos += item.efeito === 'gasto' ? item.valor : -item.valor;
  }
  return soma;
}

export function montarBase({ lancamentos, inteiros, assinaturas, parcelas, cartoes, saldoEmConta, informada, hoje }) {
  const mesAtual = mesDe(hoje);
  const anuais = assinaturas.filter(({ frequencia, dispensada }) => frequencia === 'anual' && !dispensada);
  const cobrancasAnuais = new Set(anuais.flatMap(({ lancamentoIds }) => lancamentoIds));
  // Se o banco não mandou a lista de parcelas, as compras parceladas continuam na média.
  const temParcelas = (parcelas ?? []).length > 0;
  const foraDaMedia = ({ id, parcelado }) => cobrancasAnuais.has(id) || (temParcelas && parcelado);

  const meses = inteiros.map(({ mes }) => mes);
  const desde = somarDias(hoje, 1 - DIAS_DA_ESTIMATIVA_INICIAL);
  const naJanela = lancamentos.filter(({ dia }) => (meses.length > 0 ? meses.includes(mesDe(dia)) : dia >= desde));
  const total = somarMovimento(naJanela, foraDaMedia);
  const media = (valor) => Math.max(0, Math.round(valor / Math.max(1, meses.length)));
  const calculada = { entradas: media(total.entradas), gastos: media(total.gastos) };

  let qualidade = 'boa';
  if (meses.length === 0) qualidade = 'inicial';
  else if (meses.length < MESES_PARA_CONFIAR) qualidade = 'fraca';

  return {
    hoje,
    qualidade,
    meses: meses.length,
    saldoEmConta,
    faturaAberta: cartoes.reduce((soma, { faturaAtual }) => soma + Math.max(0, faturaAtual?.restante ?? faturaAtual?.valor ?? 0), 0),
    semFatura: cartoes.some(({ faturaAtual }) => !faturaAtual),
    temParcelas,
    calculada,
    informada,
    entradas: informada.entradas ?? calculada.entradas,
    gastos: informada.gastos ?? calculada.gastos,
    aplicacoes: media(total.aplicacoes),
    realizado: somarMovimento(lancamentos.filter(({ dia }) => mesDe(dia) === mesAtual), foraDaMedia),
    // As que já estão na fatura aberta saem com ela.
    parcelas: (parcelas ?? [])
      .filter(({ dia, paga, naFatura }) => dia && dia > hoje && !paga && !naFatura)
      .map(({ dia, valor }) => ({ mes: mesDe(dia), valor })),
    anuais: anuais.filter(({ proximoDia }) => proximoDia > hoje).map(({ proximoDia, valor }) => ({ mes: mesDe(proximoDia), valor })),
  };
}

/* ---- Simulações ---- */

// tipo: 'compra' (com parcelas), 'gasto' e 'corte' (todo mês), 'rendaMensal' ou 'rendaUnica'.
// Devolve quanto a simulação muda no saldo daquele mês.
export function efeitoNoMes({ tipo, valor, mes: inicio, parcelas = 1 }, mes) {
  if (mes < inicio) return 0;
  if (tipo === 'gasto') return -valor;
  if (tipo === 'corte' || tipo === 'rendaMensal') return valor;
  if (tipo === 'rendaUnica') return mes === inicio ? valor : 0;
  if (mes >= somarMeses(inicio, parcelas)) return 0;
  // Os centavos que sobram da divisão ficam na primeira parcela.
  const parcela = Math.floor(valor / parcelas);
  return -(mes === inicio ? valor - parcela * (parcelas - 1) : parcela);
}

const somarEfeitos = (simulacoes, mes) => simulacoes.reduce((total, simulacao) => total + efeitoNoMes(simulacao, mes), 0);

// Saldo no fim do mês atual e dos próximos. As linhas mostram de onde cada saldo veio.
export function projetar(base, { meses, descontarAplicacoes, simulacoes = [] }) {
  const mesAtual = mesDe(base.hoje);
  const inicial = base.saldoEmConta - base.faturaAberta;
  let saldo = inicial;

  const linhas = Array.from({ length: meses + 1 }, (_, i) => {
    const mes = somarMeses(mesAtual, i);
    // No mês atual, só falta acontecer o que ainda não apareceu no extrato.
    const falta = (campo) => (i === 0 ? Math.max(0, base[campo] - base.realizado[campo]) : base[campo]);
    const noMes = (itens) => itens.reduce((total, item) => total + (item.mes === mes ? item.valor : 0), 0);
    const linha = {
      mes,
      entradas: falta('entradas'),
      gastos: falta('gastos'),
      parcelas: noMes(base.parcelas),
      anuais: noMes(base.anuais),
      aplicacoes: descontarAplicacoes ? falta('aplicacoes') : 0,
      simulado: somarEfeitos(simulacoes, mes),
    };
    saldo += linha.entradas - linha.gastos - linha.parcelas - linha.anuais - linha.aplicacoes + linha.simulado;
    return { ...linha, saldo };
  });

  const menor = linhas.reduce((atual, linha) => (linha.saldo < atual.saldo ? linha : atual), linhas[0]);
  return { inicial, linhas, final: linhas.at(-1).saldo, menor, negativo: linhas.find((linha) => linha.saldo < 0)?.mes ?? null };
}

// Mês em que cada meta aberta seria alcançada, guardando toda a sobra. Devolve { [id]: mês ou null }.
export function preverChegadas(metas, { sobra, mesAtual, simulacoes = [] }) {
  const abertas = metas.itens.filter(({ porMes, contaAusente }) => porMes > 0 && !contaAusente);
  const chegadas = {};
  for (const { id, porMes, falta } of abertas) {
    const parte = porMes / metas.totalPorMes;
    let acumulado = somarEfeitos(simulacoes, mesAtual) * parte;
    chegadas[id] = null;
    for (let i = 1; i <= MESES_ATE_DESISTIR; i += 1) {
      const mes = somarMeses(mesAtual, i);
      acumulado += (sobra + somarEfeitos(simulacoes, mes)) * parte;
      // A folga de um centavo absorve o arredondamento da divisão.
      if (acumulado >= falta - 1) {
        chegadas[id] = mes;
        break;
      }
    }
  }
  return chegadas;
}
