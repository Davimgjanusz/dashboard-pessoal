// Leitura do Open Finance pela API do Pierre (https://docs.pierre.finance). Só lê: a única
// chamada que não é GET pede ao Pierre para buscar dados novos no banco.
import 'server-only';
import { z } from 'zod';
import { somarDias } from '@/app/celo/rotina/datas';
import { ErroAmigavel } from '@/biblioteca/ErroAmigavel';
import { centavos, centavosObrigatorios, dia, diaOpcional, lerLista, moeda, numero, texto } from './formatos';
import { mesDe, somarMeses } from './meses';

const ENDERECO = 'https://www.pierre.finance/tools/api/';
const LIMITE_LEITURA_MS = 45_000;
const LIMITE_SINCRONIZACAO_MS = 120_000;

const ERROS_DE_ACESSO = {
  invalid_api_key: 'O Pierre recusou a chave. Confira PIERRE_API_KEY no arquivo .env e reinicie o servidor.',
  no_subscription: 'Sua conta no Pierre não tem uma assinatura que libere a API.',
  subscription_canceled: 'A assinatura do Pierre foi cancelada. Reative-a para voltar a ler o banco.',
  subscription_expired: 'A assinatura do Pierre venceu. Renove-a para voltar a ler o banco.',
};

// Os erros vão para o terminal só com a rota e o status: a resposta pode ter dados do banco.
async function chamar(rota, { parametros = {}, metodo = 'GET', limite = LIMITE_LEITURA_MS } = {}) {
  const chave = process.env.PIERRE_API_KEY?.trim();
  if (!chave) {
    throw new ErroAmigavel('Falta a chave do Pierre: preencha PIERRE_API_KEY no arquivo .env e reinicie o servidor.');
  }

  let resposta;
  let corpo;
  try {
    resposta = await fetch(`${ENDERECO}${rota}?${new URLSearchParams(parametros)}`, {
      method: metodo,
      headers: { authorization: `Bearer ${chave}`, accept: 'application/json' },
      cache: 'no-store',
      // A chave não segue para outro endereço.
      redirect: 'error',
      signal: AbortSignal.timeout(limite),
    });
    corpo = await resposta.json().catch(() => null);
  } catch (erro) {
    console.error(`Pierre: ${rota} não respondeu (${erro.name}).`);
    throw new ErroAmigavel(
      erro.name === 'TimeoutError'
        ? 'O Pierre demorou demais para responder. Tente de novo em instantes.'
        : 'Não foi possível falar com o Pierre. Confira a sua conexão.',
    );
  }

  if (resposta.ok && corpo && corpo.success !== false) return corpo;

  console.error(`Pierre: ${rota} respondeu ${resposta.status}.`);
  if (resposta.status === 401) throw new ErroAmigavel(ERROS_DE_ACESSO[corpo?.type] ?? ERROS_DE_ACESSO.invalid_api_key);
  if (resposta.status === 429) throw new ErroAmigavel('O Pierre recebeu pedidos demais. Espere alguns minutos.');
  if (resposta.status === 400 && rota === 'manual-update') {
    throw new ErroAmigavel('Nenhum banco está conectado no Pierre. Conecte um pelo aplicativo deles.');
  }
  throw new ErroAmigavel('O Pierre não conseguiu responder agora. Tente de novo em instantes.');
}

/* ---- Formatos da resposta ---- */

// Os nomes dos campos são os que a API devolve de verdade, que não são os da documentação.
const esquemaConta = z
  .object({
    id: z.string().min(1),
    name: texto,
    customName: texto,
    marketingName: texto,
    connectorName: texto,
    type: texto,
    subtype: texto,
    balance: centavos,
    currencyCode: moeda,
    itemLastUpdatedAt: texto,
    itemIsActive: z.boolean().nullish(),
  })
  .transform((conta) => ({
    id: conta.id,
    nome: conta.customName || conta.marketingName || conta.name || conta.connectorName || 'Conta',
    instituicao: conta.connectorName,
    tipo: conta.type.toUpperCase(),
    subtipo: conta.subtype.toUpperCase(),
    saldo: conta.balance,
    moeda: conta.currencyCode,
    // Uma conta criada à mão no Pierre não tem banco por trás e não é sincronizada.
    enviadaEm: conta.connectorName && conta.itemLastUpdatedAt ? conta.itemLastUpdatedAt : null,
    ativa: conta.itemIsActive !== false,
  }));

const documento = z.object({ documentNumber: z.object({ value: texto }).nullish() }).nullish();

const esquemaLancamento = z
  .object({
    id: z.string().min(1),
    account_id: z.string().min(1),
    description: texto,
    category: texto,
    currency_code: moeda,
    amount: centavosObrigatorios,
    date: dia,
    type: texto,
    status: texto,
    account_name: texto,
    account_type: texto,
    payment_data: z.object({ payer: documento, receiver: documento, sameOwnership: z.boolean().nullish() }).nullish(),
    credit_card_data: z.object({ totalInstallments: numero }).nullish(),
  })
  .transform((item) => {
    // No cartão, a compra vem positiva e o pagamento, negativo; na conta é o contrário. O tipo
    // do lançamento vale para os dois.
    const tipo = item.type.toUpperCase();
    const entrou = tipo === 'CREDIT' || (tipo !== 'DEBIT' && item.amount > 0);
    const pagador = item.payment_data?.payer?.documentNumber?.value;
    return {
      id: item.id,
      descricao: item.description || 'Sem descrição',
      categoria: item.category || 'Sem categoria',
      valor: Math.abs(item.amount),
      moeda: item.currency_code,
      sentido: entrou ? 'entrada' : 'saida',
      dia: item.date,
      pendente: item.status.toUpperCase() === 'PENDING',
      contaId: item.account_id,
      conta: item.account_name || 'Conta',
      noCartao: item.account_type.toUpperCase() === 'CREDIT',
      parcelado: item.credit_card_data?.totalInstallments > 1,
      // Só o resultado da comparação sai daqui: o documento não vai para a tela.
      mesmoDono:
        item.payment_data?.sameOwnership === true ||
        Boolean(pagador && pagador === item.payment_data?.receiver?.documentNumber?.value),
    };
  });

const esquemaFaturaAtual = z
  .object({
    id: z.string(),
    current_bill_amount: centavos,
    remaining_amount: centavos,
    is_advance_paid: z.boolean().nullish(),
    isOfficialBillAmount: z.boolean().nullish(),
    credit_limit: centavos,
    available_credit_limit: centavos,
    closing_date: diaOpcional,
    due_date: diaOpcional,
  })
  .transform((fatura) => ({
    contaId: fatura.id,
    valor: fatura.current_bill_amount,
    // O valor oficial vem do banco; sem ele, o Pierre soma os lançamentos que já viu.
    oficial: fatura.isOfficialBillAmount === true,
    restante: fatura.is_advance_paid ? fatura.remaining_amount : null,
    limite: fatura.credit_limit,
    limiteDisponivel: fatura.available_credit_limit,
    fechamento: fatura.closing_date,
    vencimento: fatura.due_date,
  }));

const esquemaFaturaVencida = z
  .object({ id: z.string(), accountId: z.string(), dueDate: dia, totalAmount: centavosObrigatorios })
  .transform((fatura) => ({
    id: fatura.id,
    contaId: fatura.accountId,
    vencimento: fatura.dueDate,
    valor: Math.abs(fatura.totalAmount),
  }));

const esquemaCompraParcelada = z.object({
  installments: z.array(
    z
      .object({
        description: texto,
        amount: centavosObrigatorios,
        installmentNumber: numero,
        totalInstallments: numero,
        // As parcelas que o banco ainda não lançou são projetadas pelo Pierre.
        dueDate: diaOpcional,
        isPaid: z.boolean().nullish(),
        status: texto,
        billId: texto,
      })
      .transform((parcela) => ({
        descricao: parcela.description || 'Compra parcelada',
        valor: Math.abs(parcela.amount),
        numero: parcela.installmentNumber,
        total: parcela.totalInstallments,
        dia: parcela.dueDate,
        paga: parcela.isPaid === true,
        // Já faz parte da fatura aberta: somar as duas contaria a parcela em dobro.
        naFatura: parcela.status.toUpperCase() === 'PENDING' || parcela.billId !== '',
      })),
  ),
});

/* ---- Consultas: todas devolvem { itens, recusados } ---- */

export async function lerContas() {
  return lerLista('get-accounts', (await chamar('get-accounts')).data, esquemaConta);
}

// O Pierre recusa períodos com mais de 12 meses, então o histórico é pedido em partes.
const MESES_POR_PEDIDO = 6;

function dividirPeriodo({ de, ate }) {
  const partes = [];
  for (let mes = mesDe(de); mes <= mesDe(ate); mes = somarMeses(mes, MESES_POR_PEDIDO)) {
    const fim = somarDias(`${somarMeses(mes, MESES_POR_PEDIDO)}-01`, -1);
    partes.push({ startDate: partes.length === 0 ? de : `${mes}-01`, endDate: fim < ate ? fim : ate });
  }
  return partes;
}

export async function lerLancamentos(periodo) {
  const respostas = await Promise.all(
    dividirPeriodo(periodo).map((parametros) => chamar('get-transactions', { parametros: { ...parametros, format: 'raw' } })),
  );
  const partes = respostas.map(({ data }) => lerLista('get-transactions', data, esquemaLancamento));
  // Um lançamento na divisa entre dois pedidos pode vir nos dois.
  const unicos = [...new Map(partes.flatMap(({ itens }) => itens).map((item) => [item.id, item])).values()];
  return {
    itens: unicos.sort((a, b) => b.dia.localeCompare(a.dia)),
    recusados: partes.reduce((total, { recusados }) => total + recusados, 0),
  };
}

export async function lerFaturaAtual(contaId) {
  const { data } = await chamar('get-bill', { parametros: { accountId: contaId } });
  return lerLista('get-bill', data?.accounts, esquemaFaturaAtual);
}

export async function lerFaturasVencidas() {
  return lerLista('get-bills', (await chamar('get-bills')).data, esquemaFaturaVencida);
}

export async function lerParcelas({ de, ate }) {
  const { data, purchases } = await chamar('get-installments', { parametros: { startDate: de, endDate: ate } });
  const { itens, recusados } = lerLista('get-installments', data?.purchases ?? purchases, esquemaCompraParcelada);
  return { itens: itens.flatMap(({ installments }) => installments), recusados };
}

// Pede ao Pierre para buscar dados novos no banco. Devolve avisos do que depende da pessoa.
export async function sincronizar() {
  const { details = {} } = await chamar('manual-update', { metodo: 'POST', limite: LIMITE_SINCRONIZACAO_MS });
  const houve = (grupo) => (details?.[grupo]?.count ?? 0) > 0;

  const avisos = [];
  if (houve('needsUserInput') || houve('loginErrors')) {
    avisos.push('Um banco pede nova autorização. Abra o aplicativo do Pierre para reconectar.');
  }
  if (houve('outdated') || houve('failed') || houve('partialSuccess')) {
    avisos.push('Nem tudo foi atualizado pelo banco. Parte dos dados pode estar atrasada.');
  }
  if (houve('inProgress')) avisos.push('O banco ainda está enviando dados. Atualize de novo em alguns minutos.');
  return avisos;
}
