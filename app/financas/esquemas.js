import { z } from 'zod';

const VALOR_MAXIMO = 100_000_000_00;

const id = z.string({ error: 'Item inválido.' }).min(1, 'Item inválido.').max(300, 'Item inválido.');
const centavos = (mensagem) =>
  z.number({ error: mensagem }).int(mensagem).max(VALOR_MAXIMO, 'Use um valor de até R$ 100 milhões.');

const esquemaMeta = z.object({
  id: id.nullable().default(null),
  nome: z.string({ error: 'Dê um nome à meta.' }).trim().min(1, 'Dê um nome à meta.').max(80, 'Use no máximo 80 caracteres.'),
  valor: centavos('Informe o valor da meta.').positive('A meta precisa ser maior que zero.'),
  prazo: z.string({ error: 'Escolha o mês do prazo.' }).regex(/^20\d{2}-(0[1-9]|1[0-2])$/, 'Escolha o mês do prazo.'),
  guardado: centavos('Informe quanto já foi guardado.').min(0, 'O valor guardado não pode ser negativo.').default(0),
  // Quando há uma conta, o valor guardado é o saldo dela.
  contaId: id.nullable().default(null),
});

const esquemaOrcamento = z.object({
  categoria: z.string({ error: 'Escolha uma categoria.' }).trim().min(1, 'Escolha uma categoria.').max(120, 'Categoria inválida.'),
  teto: centavos('Informe o teto do mês.').positive('O teto precisa ser maior que zero.'),
});

// O que a pessoa informou no lugar da média; null usa a média do extrato.
const esquemaBase = z.object({
  entradas: centavos('Informe a renda por mês.').min(0, 'A renda não pode ser negativa.').nullable().default(null),
  gastos: centavos('Informe o gasto por mês.').min(0, 'O gasto não pode ser negativo.').nullable().default(null),
});

const esquemaAplicacao = z.object({
  id: z.string(),
  nome: z.string(),
  tipo: z.string(),
  subtipo: z.string(),
  emissor: z.string(),
  moeda: z.string(),
  liquido: z.number(),
  bruto: z.number(),
  aplicado: z.number().nullable(),
  ir: z.number(),
  iof: z.number(),
  taxa: z.number().nullable(),
  indice: z.string(),
  taxaAnual: z.number().nullable(),
  emissao: z.string().nullable(),
  carencia: z.string().nullable(),
  vencimento: z.string().nullable(),
  valorEm: z.string().nullable(),
});

// O que a tela pode pedir para guardar.
export const esquemaPlanejamento = z.discriminatedUnion(
  'acao',
  [
    z.object({ acao: z.literal('salvarMeta'), meta: esquemaMeta }),
    z.object({ acao: z.literal('excluirMeta'), id }),
    z.object({ acao: z.literal('contarLancamento'), id, contar: z.boolean() }),
    z.object({ acao: z.literal('salvarOrcamento'), orcamento: esquemaOrcamento }),
    z.object({ acao: z.literal('excluirOrcamento'), categoria: esquemaOrcamento.shape.categoria }),
    z.object({ acao: z.literal('salvarBase'), base: esquemaBase }),
    z.object({ acao: z.literal('dispensarAssinatura'), id, dispensar: z.boolean() }),
  ],
  { error: 'Pedido inválido.' },
);

// Formato do arquivo deste computador.
export const esquemaArquivo = z.object({
  metas: z.array(esquemaMeta.extend({ id })).default([]),
  correcoes: z.record(z.string(), z.boolean()).default({}),
  assinaturasDispensadas: z.array(z.string()).default([]),
  orcamentos: z.array(esquemaOrcamento).default([]),
  baseDaProjecao: esquemaBase.default({ entradas: null, gastos: null }),
  // A última carteira lida, para quando o Pluggy não responder. É só uma cópia: se foi gravada em
  // um formato antigo, é descartada, sem impedir a leitura das metas.
  carteira: z.object({ itens: z.array(esquemaAplicacao), lidaEm: z.string() }).nullable().catch(null),
});
