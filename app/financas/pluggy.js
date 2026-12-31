// Carteira de investimentos pelo Pluggy Passport (https://docs.pluggy.ai), que o Pierre não
// entrega pela API. Só a rota de investimentos é usada: conta, cartão e extrato vêm do Pierre.
import 'server-only';
import { z } from 'zod';
import { criarCache } from '@/biblioteca/cache';
import { ErroAmigavel } from '@/biblioteca/ErroAmigavel';
import { centavos, centavosObrigatorios, diaOpcional, lerLista, moeda, numero, texto } from './formatos';

const ENDERECO = 'https://api.pluggy.ai';
const LIMITE_MS = 30_000;
// A chave temporária vale 2 horas.
const VALIDADE_DA_CHAVE_MS = 100 * 60 * 1000;
const PAGINAS_NO_MAXIMO = 20;
const VARIAVEIS = ['PLUGGY_CLIENT_ID', 'PLUGGY_CLIENT_SECRET', 'PLUGGY_ITEM_ID'];

const cache = criarCache('financas-pluggy');

// Devolve null se nada foi preenchido: a carteira é opcional.
function lerCredenciais() {
  const valores = VARIAVEIS.map((nome) => process.env[nome]?.trim());
  if (valores.every((valor) => !valor)) return null;
  const faltando = VARIAVEIS.filter((_, i) => !valores[i]);
  if (faltando.length > 0) {
    throw new ErroAmigavel(`Falta preencher ${faltando.join(' e ')} no arquivo .env. Depois, reinicie o servidor.`);
  }
  const [clientId, clientSecret, itemId] = valores;
  return { clientId, clientSecret, itemId };
}

// Os erros vão para o terminal só com a rota e o status: a resposta pode ter dados do banco.
async function chamar(rota, opcoes) {
  try {
    const resposta = await fetch(`${ENDERECO}${rota}`, {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(LIMITE_MS),
      ...opcoes,
    });
    const corpo = await resposta.json().catch(() => null);
    if (!resposta.ok) console.error(`Pluggy: ${rota.split('?')[0]} respondeu ${resposta.status}.`);
    return { status: resposta.status, ok: resposta.ok && corpo !== null, corpo };
  } catch (erro) {
    console.error(`Pluggy: ${rota.split('?')[0]} não respondeu (${erro.name}).`);
    throw new ErroAmigavel('Não foi possível falar com o Pluggy. Tente de novo em instantes.');
  }
}

async function autenticar({ clientId, clientSecret }) {
  const { ok, status, corpo } = await chamar('/auth', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ clientId, clientSecret }),
  });
  if (ok && corpo.apiKey) return { chave: corpo.apiKey };
  if (corpo?.codeDescription === 'CLIENT_SECRET_EXPIRED') {
    throw new ErroAmigavel('A chave secreta do Pluggy venceu. Gere outra no Passport e troque PLUGGY_CLIENT_SECRET no .env.');
  }
  if (status >= 400 && status < 500 && status !== 429) {
    throw new ErroAmigavel('O Pluggy recusou as credenciais. Confira PLUGGY_CLIENT_ID e PLUGGY_CLIENT_SECRET no .env.');
  }
  throw new ErroAmigavel('O Pluggy não conseguiu responder agora. Tente de novo em instantes.');
}

async function buscarPagina(credenciais, pagina, tentarDeNovo = true) {
  const { chave } = await cache.lembrar('chave', { validade: VALIDADE_DA_CHAVE_MS }, () => autenticar(credenciais));
  const parametros = new URLSearchParams({ itemId: credenciais.itemId, page: String(pagina) });
  const { ok, status, corpo } = await chamar(`/investments?${parametros}`, { headers: { 'x-api-key': chave } });
  if (ok) return corpo;

  if ((status === 401 || status === 403) && tentarDeNovo) {
    cache.esquecer('chave');
    return buscarPagina(credenciais, pagina, false);
  }
  if (status >= 400 && status < 500 && status !== 429) {
    throw new ErroAmigavel('O Pluggy não liberou esta conexão. Confira PLUGGY_ITEM_ID no .env e o "Acesso via API" no Passport.');
  }
  throw new ErroAmigavel('O Pluggy não conseguiu responder agora. Tente de novo em instantes.');
}

const esquemaAplicacao = z
  .object({
    id: z.string().min(1),
    name: texto,
    type: texto,
    subtype: texto,
    status: texto,
    issuer: texto,
    currencyCode: moeda,
    balance: centavosObrigatorios,
    amount: centavos,
    amountOriginal: centavos,
    taxes: centavos,
    taxes2: centavos,
    rate: numero,
    rateType: texto,
    fixedAnnualRate: numero,
    issueDate: diaOpcional,
    gracePeriodDate: diaOpcional,
    dueDate: diaOpcional,
    date: diaOpcional,
  })
  .transform((item) => ({
    id: item.id,
    nome: item.name || 'Aplicação',
    tipo: item.type.toUpperCase(),
    subtipo: item.subtype.toUpperCase(),
    encerrada: item.status.toUpperCase() === 'TOTAL_WITHDRAWAL',
    emissor: item.issuer,
    moeda: item.currencyCode,
    liquido: item.balance,
    bruto: item.amount ?? item.balance,
    aplicado: item.amountOriginal,
    ir: item.taxes ?? 0,
    iof: item.taxes2 ?? 0,
    taxa: item.rate,
    indice: item.rateType,
    taxaAnual: item.fixedAnnualRate,
    emissao: item.issueDate,
    carencia: item.gracePeriodDate,
    vencimento: item.dueDate,
    valorEm: item.date,
  }));

// Devolve { itens, recusados }, ou null se o Pluggy não foi configurado.
export async function lerAplicacoes() {
  const credenciais = lerCredenciais();
  if (!credenciais) return null;

  const resultados = [];
  let totalDePaginas = 1;
  for (let pagina = 1; pagina <= Math.min(totalDePaginas, PAGINAS_NO_MAXIMO); pagina += 1) {
    const corpo = await buscarPagina(credenciais, pagina);
    if (!Array.isArray(corpo.results)) return lerLista('investments', corpo.results, esquemaAplicacao);
    resultados.push(...corpo.results);
    totalDePaginas = corpo.totalPages ?? 1;
  }
  const { itens, recusados } = lerLista('investments', resultados, esquemaAplicacao);
  return { itens: itens.filter(({ encerrada }) => !encerrada).map(({ encerrada, ...item }) => item), recusados };
}
