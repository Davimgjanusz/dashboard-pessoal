// Contas feitas sobre os lançamentos já classificados. Sem acesso à internet nem a arquivos.
import { mesDe, somarMeses } from './meses';

const MESES_NA_MEDIA = 6;
const CATEGORIAS_NO_RESUMO = 6;

const somar = (itens) => itens.reduce((total, { valor }) => total + valor, 0);

// Entradas, gastos e sobra de cada mês, do mais antigo para o atual. Um estorno abate os gastos.
export function calcularFluxo(lancamentos, mesAtual, quantidade) {
  const meses = new Map(
    Array.from({ length: quantidade }, (_, i) => {
      const mes = somarMeses(mesAtual, i - quantidade + 1);
      return [mes, { mes, entradas: 0, gastos: 0, sobra: 0 }];
    }),
  );
  for (const { dia, efeito, valor } of lancamentos) {
    const mes = meses.get(mesDe(dia));
    if (!mes || !efeito) continue;
    if (efeito === 'entrada') mes.entradas += valor;
    else mes.gastos += efeito === 'gasto' ? valor : -valor;
    mes.sobra = mes.entradas - mes.gastos;
  }
  return [...meses.values()];
}

// Só os meses inteiros servem de média: o atual ainda não acabou e o primeiro do histórico pode
// ter começado no meio.
export function acharMesesInteiros(lancamentos, fluxo, mesAtual) {
  if (lancamentos.length === 0) return [];
  const primeiroDia = lancamentos.reduce((menor, { dia }) => (dia < menor ? dia : menor), lancamentos[0].dia);
  const primeiroMes = Number(primeiroDia.slice(8)) <= 5 ? mesDe(primeiroDia) : somarMeses(mesDe(primeiroDia), 1);
  return fluxo.filter(({ mes }) => mes >= primeiroMes && mes < mesAtual).slice(-MESES_NA_MEDIA);
}

// Média do que sobra por mês. Devolve null se ainda não há um mês inteiro.
export function calcularSobraMedia(inteiros) {
  if (inteiros.length === 0) return null;
  return {
    valor: Math.round(inteiros.reduce((total, { sobra }) => total + sobra, 0) / inteiros.length),
    meses: inteiros.length,
  };
}

// Gasto de cada categoria nos meses pedidos, já sem os estornos.
export function somarPorCategoria(lancamentos, meses) {
  const totais = new Map();
  for (const { dia, efeito, valor, categoria } of lancamentos) {
    if (!meses.includes(mesDe(dia)) || (efeito !== 'gasto' && efeito !== 'estorno')) continue;
    totais.set(categoria, (totais.get(categoria) ?? 0) + (efeito === 'gasto' ? valor : -valor));
  }
  return totais;
}

// Maiores categorias de gasto do mês; as que não couberem viram "Outras".
export function resumirCategorias(lancamentos, mes) {
  const ordenadas = [...somarPorCategoria(lancamentos, [mes])]
    .map(([categoria, valor]) => ({ categoria, valor }))
    .filter(({ valor }) => valor > 0)
    .sort((a, b) => b.valor - a.valor);
  if (ordenadas.length <= CATEGORIAS_NO_RESUMO) return ordenadas;
  const resto = ordenadas.slice(CATEGORIAS_NO_RESUMO - 1);
  return [...ordenadas.slice(0, CATEGORIAS_NO_RESUMO - 1), { categoria: 'Outras', valor: somar(resto) }];
}

// Junta cada cartão com a fatura aberta e a última que venceu.
export function montarCartoes(contas, faturasAtuais, faturasVencidas) {
  return contas
    .filter(({ tipo, subtipo }) => tipo === 'CREDIT' || subtipo === 'CREDIT_CARD')
    .map((cartao) => ({
      ...cartao,
      faturaAtual: faturasAtuais.find(({ contaId }) => contaId === cartao.id) ?? null,
      ultimaVencida:
        faturasVencidas
          .filter(({ contaId }) => contaId === cartao.id)
          .sort((a, b) => b.vencimento.localeCompare(a.vencimento))[0] ?? null,
    }));
}

// O que ainda vai vencer das compras parceladas, mês a mês.
export function agruparParcelas(parcelas, hoje) {
  const futuras = parcelas.filter(({ dia, paga }) => dia && dia > hoje && !paga).sort((a, b) => a.dia.localeCompare(b.dia));
  return [...Map.groupBy(futuras, ({ dia }) => mesDe(dia))].map(([mes, itens]) => ({ mes, total: somar(itens), itens }));
}

export function somarSaldos(contas, tipo) {
  const escolhidas = contas.filter((conta) => conta.tipo === tipo && conta.moeda === 'BRL' && conta.saldo !== null);
  return escolhidas.length === 0 ? null : escolhidas.reduce((total, { saldo }) => total + saldo, 0);
}
