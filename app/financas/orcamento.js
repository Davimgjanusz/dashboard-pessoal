// Compara o teto de cada categoria com o gasto real do mês.
import { contarDias } from '@/app/celo/rotina/datas';
import { somarPorCategoria } from './calculos';
import { mesDe, somarMeses } from './meses';

const FRACAO_DE_ALERTA = 0.8;

// meses: os meses inteiros que servem de média; pode ser uma lista vazia.
export function montarOrcamento(orcamentos, lancamentos, { meses, hoje }) {
  const mes = mesDe(hoje);
  const gastos = somarPorCategoria(lancamentos, [mes]);
  const totais = somarPorCategoria(lancamentos, meses);
  const mediaDe = (categoria) =>
    meses.length > 0 ? Math.max(0, Math.round((totais.get(categoria) ?? 0) / meses.length)) : null;
  const diasRestantes = contarDias(hoje, `${somarMeses(mes, 1)}-01`);

  const itens = orcamentos
    .map(({ categoria, teto }) => {
      const gasto = Math.max(0, gastos.get(categoria) ?? 0);
      const restante = teto - gasto;
      let situacao = 'dentro';
      if (restante < 0) situacao = 'estourado';
      else if (gasto >= teto * FRACAO_DE_ALERTA) situacao = 'perto';
      return { categoria, teto, gasto, restante, porDia: Math.max(0, Math.floor(restante / diasRestantes)), media: mediaDe(categoria), situacao };
    })
    .sort((a, b) => b.gasto / b.teto - a.gasto / a.teto);

  const comTeto = new Set(orcamentos.map(({ categoria }) => categoria));
  const semTeto = [...gastos]
    .filter(([categoria, valor]) => !comTeto.has(categoria) && valor > 0)
    .map(([categoria, valor]) => ({ categoria, valor }))
    .sort((a, b) => b.valor - a.valor);
  const conhecidas = new Set(lancamentos.filter(({ efeito }) => efeito === 'gasto').map(({ categoria }) => categoria));

  return {
    itens,
    diasRestantes,
    totalDosTetos: itens.reduce((total, { teto }) => total + teto, 0),
    totalGasto: itens.reduce((total, { gasto }) => total + gasto, 0),
    semTeto,
    totalSemTeto: semTeto.reduce((total, { valor }) => total + valor, 0),
    disponiveis: [...conhecidas]
      .filter((categoria) => !comTeto.has(categoria))
      .sort((a, b) => a.localeCompare(b, 'pt-BR'))
      .map((categoria) => ({ categoria, media: mediaDe(categoria) })),
  };
}
