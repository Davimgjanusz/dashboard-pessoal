// Encontra assinaturas no extrato: o mesmo nome, por um valor parecido, em intervalos regulares.
// O Pierre não informa isso, então é uma dedução, e a pessoa pode dispensar o que estiver errado.
import { contarDias } from '@/app/celo/rotina/datas';
import { TRANSFERENCIA, textoDe } from './classificar';
import { somarMesesAoDia } from './meses';
import { normalizar } from './textos';

const VARIACAO_DE_VALOR = 0.3;
const VARIACAO_ESTAVEL = 0.02;
const ESTABILIDADE_MINIMA = 0.5;
const REGULARIDADE_MINIMA = 0.75;
const FREQUENCIAS = {
  mensal: { meses: 1, intervalo: [25, 36], tolerancia: 45 },
  anual: { meses: 12, intervalo: [350, 380], tolerancia: 395 },
};

const PARCELA_NO_CARTAO = /\b\d{1,2}\s*(\/|de)\s*\d{1,2}\b/;
const PARCELA_ESCRITA = /\bparc(ela)?\b/;
const PALAVRAS_DO_BANCO = /\b(compra|debito|automatico|deb|aut|cartao|pagamento|pagto|pgto|pag|rshop|com|br|www|ltda|sa)\b/g;

// "NETFLIX.COM 05/12" e "Netflix.com" viram "netflix".
function nomeDe(descricao) {
  const palavras = normalizar(descricao)
    .replace(/[^a-z\s]/g, ' ')
    .replace(PALAVRAS_DO_BANCO, ' ')
    .split(/\s+/)
    .filter((palavra) => palavra.length > 1);
  return palavras.slice(0, 3).join(' ');
}

const parecido = (a, b, variacao) => Math.abs(a - b) <= Math.max(a, b) * variacao;

// A mesma loja pode cobrar duas assinaturas: cada faixa de valor vira um grupo.
function separarPorValor(cobrancas) {
  const grupos = [];
  for (const cobranca of cobrancas) {
    const grupo = grupos.find((itens) => parecido(itens.at(-1).valor, cobranca.valor, VARIACAO_DE_VALOR));
    if (grupo) grupo.push(cobranca);
    else grupos.push([cobranca]);
  }
  return grupos;
}

function acharFrequencia(cobrancas) {
  const intervalos = cobrancas.slice(1).map(({ dia }, i) => contarDias(cobrancas[i].dia, dia));
  if (intervalos.length === 0) return null;
  return (
    Object.keys(FREQUENCIAS).find((frequencia) => {
      const [menor, maior] = FREQUENCIAS[frequencia].intervalo;
      const regulares = intervalos.filter((dias) => dias >= menor && dias <= maior).length;
      return regulares / intervalos.length >= REGULARIDADE_MINIMA;
    }) ?? null
  );
}

function montarAssinatura(nome, cobrancas, hoje) {
  const frequencia = acharFrequencia(cobrancas);
  if (!frequencia) return null;

  const ultima = cobrancas.at(-1);
  const { meses, tolerancia } = FREQUENCIAS[frequencia];
  // Parou de ser cobrada.
  if (contarDias(ultima.dia, hoje) > tolerancia) return null;

  // Uma assinatura muda de preço de vez em quando; a compra do mês no mercado, sempre.
  const estaveis = cobrancas.slice(1).filter(({ valor }, i) => parecido(cobrancas[i].valor, valor, VARIACAO_ESTAVEL));
  if (estaveis.length / (cobrancas.length - 1) < ESTABILIDADE_MINIMA) return null;

  return {
    id: `${nome}|${frequencia}|${Math.round(cobrancas[0].valor / 100)}`,
    descricao: ultima.descricao,
    conta: ultima.conta,
    valor: ultima.valor,
    frequencia,
    // Duas compras com um mês de distância podem ser coincidência.
    possivel: frequencia === 'mensal' && cobrancas.length < 3,
    cobrancas: cobrancas.length,
    lancamentoIds: cobrancas.map(({ id }) => id),
    ultimoDia: ultima.dia,
    proximoDia: somarMesesAoDia(ultima.dia, meses),
    porMes: Math.round(ultima.valor / meses),
    porAno: Math.round((ultima.valor * 12) / meses),
  };
}

export function acharAssinaturas(lancamentos, parcelas, hoje) {
  const parceladas = new Set(
    parcelas.filter(({ total }) => total > 1).map(({ descricao, valor }) => `${nomeDe(descricao)}|${valor}`),
  );
  const candidatos = lancamentos.filter((item) => {
    if (item.efeito !== 'gasto' || item.parcelado) return false;
    const texto = textoDe(item);
    if (TRANSFERENCIA.test(texto) || PARCELA_ESCRITA.test(texto)) return false;
    // Na conta corrente, "05/12" na descrição é a data da compra.
    if (item.noCartao && PARCELA_NO_CARTAO.test(item.descricao)) return false;
    return !parceladas.has(`${nomeDe(item.descricao)}|${item.valor}`);
  });

  const porNome = Map.groupBy(
    candidatos.toSorted((a, b) => a.dia.localeCompare(b.dia)),
    ({ descricao }) => nomeDe(descricao),
  );
  return [...porNome]
    .filter(([nome]) => nome)
    .flatMap(([nome, cobrancas]) => separarPorValor(cobrancas).map((grupo) => montarAssinatura(nome, grupo, hoje)))
    .filter(Boolean)
    .sort((a, b) => b.porMes - a.porMes);
}
