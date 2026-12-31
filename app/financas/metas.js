// Compara cada meta com o que realmente sobra por mês. Não supõe rendimento do dinheiro guardado.
import { contarMeses, somarMeses } from './meses';

const MESES_ATE_DESISTIR = 600;

// situacao: 'semConta', 'concluida', 'vencida', 'semHistorico', 'cabe', 'disputa' (cabe sozinha, mas não com as
// outras metas) ou 'naoCabe'.
export function calcularMetas(metas, { contas, sobraMedia, mesAtual }) {
  const abertas = metas.map((meta) => {
    const conta = meta.contaId ? contas?.find(({ id }) => id === meta.contaId) : null;
    // A conta escolhida pode ter sido desconectada ou não ter vindo nesta leitura.
    const contaAusente = Boolean(meta.contaId) && (!conta || conta.saldo === null);
    const guardado = meta.contaId ? Math.max(0, conta?.saldo ?? 0) : meta.guardado;
    const falta = Math.max(0, meta.valor - guardado);
    const meses = contarMeses(mesAtual, meta.prazo);
    const vencida = falta > 0 && meses < 0;
    const porMes = falta === 0 || vencida ? 0 : Math.ceil(falta / Math.max(1, meses));
    return { ...meta, contaNome: conta?.nome ?? null, contaAusente, guardado, falta, meses, vencida, porMes };
  });
  const totalPorMes = abertas.reduce((total, { porMes, contaAusente }) => total + (contaAusente ? 0 : porMes), 0);

  const calculadas = abertas.map(({ vencida, ...meta }) => {
    if (meta.contaAusente) return { ...meta, situacao: 'semConta', chegada: null };
    if (meta.falta === 0) return { ...meta, situacao: 'concluida', chegada: null };
    if (vencida) return { ...meta, situacao: 'vencida', chegada: null };
    if (!sobraMedia) return { ...meta, situacao: 'semHistorico', chegada: null };

    // A sobra é dividida entre as metas na proporção do que cada uma pede por mês.
    const parte = sobraMedia.valor > 0 ? (sobraMedia.valor * meta.porMes) / totalPorMes : 0;
    const mesesNoRitmo = parte > 0 ? Math.ceil(meta.falta / parte) : Infinity;
    const chegada = mesesNoRitmo <= MESES_ATE_DESISTIR ? somarMeses(mesAtual, mesesNoRitmo) : null;

    let situacao = 'naoCabe';
    if (totalPorMes <= sobraMedia.valor) situacao = 'cabe';
    else if (meta.porMes <= sobraMedia.valor) situacao = 'disputa';
    return { ...meta, situacao, chegada };
  });
  return { itens: calculadas, totalPorMes };
}
