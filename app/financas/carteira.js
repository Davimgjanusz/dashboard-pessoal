// Contas sobre as aplicações. Sem acesso à internet nem a arquivos.
import { contarDias, somarDias } from '@/app/celo/rotina/datas';
import { dataCompleta } from './meses';

const DIAS_UTEIS_DE_ATRASO = 3;
const VENCIMENTOS_EM_DESTAQUE = 3;
export const CARTEIRA_INTEIRA = 'carteira';

const TIPOS = {
  CDB: 'CDB',
  LCI: 'LCI',
  LCA: 'LCA',
  CRI: 'CRI',
  CRA: 'CRA',
  DEBENTURES: 'Debênture',
  TREASURY: 'Tesouro Direto',
  FIXED_INCOME_FUND: 'Fundo de renda fixa',
  MULTIMARKET_FUND: 'Fundo multimercado',
  STOCK_FUND: 'Fundo de ações',
  EXCHANGE_FUND: 'Fundo cambial',
  INVESTMENT_FUND: 'Fundo de investimento',
  RETIREMENT: 'Previdência',
  PGBL: 'Previdência',
  VGBL: 'Previdência',
  FIXED_INCOME: 'Renda fixa',
  MUTUAL_FUND: 'Fundo de investimento',
  SECURITY: 'Previdência',
};

const somar = (itens, campo) => itens.reduce((total, item) => total + item[campo], 0);

function contarDiasUteis(de, ate) {
  let uteis = 0;
  for (let i = 1; i <= contarDias(de, ate); i += 1) {
    const diaDaSemana = new Date(`${somarDias(de, i)}T12:00:00Z`).getUTCDay();
    if (diaDaSemana !== 0 && diaDaSemana !== 6) uteis += 1;
  }
  return uteis;
}

function calcularAplicacao(item) {
  const diferenca = item.aplicado > 0 ? item.bruto - item.aplicado : null;
  // Renda fixa não encolhe assim: valor menor que o aplicado indica um resgate parcial, e aí a
  // conta não diz quanto rendeu.
  const rendimento = item.tipo === 'FIXED_INCOME' && diferenca < 0 ? null : diferenca;
  return { ...item, rotuloDoTipo: TIPOS[item.subtipo] ?? TIPOS[item.tipo] ?? 'Outros', rendimento };
}

export function montarCarteira({ configurada, itens, lidaEm, problema }, hoje) {
  if (!itens) return { configurada, problema, itens: null, total: null };

  const aplicacoes = itens.map(calcularAplicacao).sort((a, b) => b.liquido - a.liquido);
  const emReais = aplicacoes.filter(({ moeda }) => moeda === 'BRL');
  const comRendimento = emReais.filter(({ rendimento }) => rendimento !== null);
  const rendimento = comRendimento.length > 0 ? somar(comRendimento, 'rendimento') : null;
  const liquido = somar(emReais, 'liquido');
  const datas = aplicacoes.map(({ valorEm }) => valorEm).filter(Boolean).sort();

  return {
    configurada,
    problema,
    lidaEm,
    itens: aplicacoes,
    total: {
      liquido,
      bruto: somar(emReais, 'bruto'),
      impostos: somar(emReais, 'ir') + somar(emReais, 'iof'),
      rendimento,
      percentual: rendimento === null ? null : rendimento / somar(comRendimento, 'aplicado'),
      semRendimento: emReais.length - comRendimento.length,
      emOutraMoeda: aplicacoes.length - emReais.length,
    },
    porTipo: [...Map.groupBy(emReais, ({ rotuloDoTipo }) => rotuloDoTipo)]
      .map(([rotulo, grupo]) => ({ rotulo, quantidade: grupo.length, valor: somar(grupo, 'liquido') }))
      .sort((a, b) => b.valor - a.valor),
    vencimentos: aplicacoes
      .filter(({ vencimento }) => vencimento && vencimento >= hoje)
      .sort((a, b) => a.vencimento.localeCompare(b.vencimento))
      .slice(0, VENCIMENTOS_EM_DESTAQUE),
    valoresDesde: datas[0] ?? null,
    atrasada: datas.length > 0 && contarDiasUteis(datas[0], hoje) > DIAS_UTEIS_DE_ATRASO,
  };
}

// De onde uma meta pode ler o que já foi guardado: contas do banco, a carteira toda ou uma aplicação.
export function contasParaMetas(contas, carteira) {
  const doBanco = (contas ?? []).filter(({ tipo, moeda, saldo }) => tipo === 'BANK' && moeda === 'BRL' && saldo !== null);
  const aplicacoes = carteira.itens?.filter(({ moeda }) => moeda === 'BRL') ?? [];
  const vence = ({ vencimento }) => (vencimento ? `, vence em ${dataCompleta(vencimento)}` : '');
  return [
    ...doBanco.map(({ id, nome, saldo }) => ({ id, nome, saldo })),
    ...(aplicacoes.length > 0 ? [{ id: CARTEIRA_INTEIRA, nome: 'Toda a carteira', saldo: carteira.total.liquido }] : []),
    ...aplicacoes.map((item) => ({ id: `aplicacao:${item.id}`, nome: `${item.nome}${vence(item)}`, saldo: item.liquido })),
  ];
}
