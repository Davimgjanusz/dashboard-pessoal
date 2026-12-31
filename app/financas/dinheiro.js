// Todo valor do módulo é um número inteiro de centavos, para as somas não perderem precisão.

export const emCentavos = (reais) => Math.round(reais * 100);

export function formatarDinheiro(centavos, { moeda = 'BRL', semCentavos = false } = {}) {
  const casas = semCentavos ? { maximumFractionDigits: 0 } : {};
  try {
    return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: moeda, ...casas });
  } catch {
    // Código de moeda que o navegador não conhece.
    return `${moeda} ${(centavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
  }
}

// Entende "1.234,56", "1234,5", "1.234" e "R$ 1234.56". Devolve null se não for um valor.
export function lerReais(texto) {
  const limpo = texto.replace(/R\$|\s/g, '');
  let numero = limpo;
  if (limpo.includes(',')) numero = limpo.replaceAll('.', '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(limpo)) numero = limpo.replaceAll('.', '');
  return /^\d+(\.\d{1,2})?$/.test(numero) ? emCentavos(Number(numero)) : null;
}

// O contrário de lerReais, para preencher um campo: "1234,56".
export const paraCampo = (centavos) => (centavos / 100).toFixed(2).replace('.', ',');
