// Meses como chave "AAAA-MM" e dias como "AAAA-MM-DD".

export const mesDe = (dia) => dia.slice(0, 7);

export function somarMeses(mes, quantidade) {
  const [ano, numero] = mes.split('-').map(Number);
  return new Date(Date.UTC(ano, numero - 1 + quantidade, 1)).toISOString().slice(0, 7);
}

export function contarMeses(de, ate) {
  const [anoInicial, mesInicial] = de.split('-').map(Number);
  const [anoFinal, mesFinal] = ate.split('-').map(Number);
  return (anoFinal - anoInicial) * 12 + mesFinal - mesInicial;
}

// 31 de janeiro mais um mês é o último dia de fevereiro.
export function somarMesesAoDia(dia, quantidade) {
  const mes = somarMeses(mesDe(dia), quantidade);
  const [ano, numero] = mes.split('-').map(Number);
  const ultimoDia = new Date(Date.UTC(ano, numero, 0)).getUTCDate();
  return `${mes}-${String(Math.min(Number(dia.slice(8, 10)), ultimoDia)).padStart(2, '0')}`;
}

function formatar(mes, opcoes) {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', ...opcoes }).format(new Date(`${mes}-15T12:00:00Z`));
}

// "dezembro de 2026"
export const nomeDoMes = (mes) => formatar(mes, { month: 'long', year: 'numeric' });

// "dez/26"
export const mesCurto = (mes) => `${formatar(mes, { month: 'short' }).replace('.', '')}/${mes.slice(2, 4)}`;

// "31/12/2026"
export const dataCompleta = (dia) => dia.split('-').reverse().join('/');
