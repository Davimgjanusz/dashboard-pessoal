import { z } from 'zod';
import { CATEGORIAS_FERRAMENTA, MODELOS_GEMINI, MODELO_PADRAO, STATUS_PROJETO } from './constantes';

function obterValores(opcoes) {
  return opcoes.map((opcao) => opcao.valor);
}

function ehEnderecoWeb(texto) {
  try {
    const { protocol } = new URL(texto);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

// Aceita tanto texto (UUID) quanto número, conforme o tipo do id.
export const esquemaId = z.union(
  [z.string().trim().min(1), z.number().int().positive()],
  { error: 'Identificador inválido.' },
);

export const esquemaNomeItem = z.object({
  nome: z
    .string()
    .trim()
    .min(1, 'Informe um nome.')
    .max(200, 'Use no máximo 200 caracteres.'),
});

export const esquemaPasta = esquemaNomeItem.extend({
  pasta_pai_id: esquemaId.nullable().default(null),
});

export const esquemaFerramenta = z.object({
  nome: z
    .string()
    .trim()
    .min(1, 'Informe o nome da ferramenta.')
    .max(120, 'Use no máximo 120 caracteres.'),
  categoria: z.enum(obterValores(CATEGORIAS_FERRAMENTA), {
    error: 'Selecione uma categoria.',
  }),
  area: z.string().trim().max(80, 'Use no máximo 80 caracteres.').default(''),
  descricao: z.string().trim().max(1000, 'Use no máximo 1000 caracteres.'),
  documentacao_url: z
    .string()
    .trim()
    .refine((texto) => texto === '' || ehEnderecoWeb(texto), {
      error: 'Informe um endereço que comece com http:// ou https://.',
    }),
});

export const esquemaProjeto = z.object({
  nome: z
    .string()
    .trim()
    .min(1, 'Informe o nome do projeto.')
    .max(120, 'Use no máximo 120 caracteres.'),
  descricao: z.string().trim().max(2000, 'Use no máximo 2000 caracteres.'),
  status: z.enum(obterValores(STATUS_PROJETO), {
    error: 'Selecione um status.',
  }),
});

export const esquemaConteudoSpec = z.object({
  conteudo: z
    .string()
    .trim()
    .min(1, 'A spec não pode ficar vazia.')
    .max(200000, 'A spec é grande demais. Use no máximo 200000 caracteres.'),
});

export const esquemaIntuitoModelo = z.object({
  nome: z
    .string()
    .trim()
    .min(1, 'Informe um nome para o modelo.')
    .max(80, 'Use no máximo 80 caracteres.'),
  texto: z
    .string()
    .trim()
    .min(10, 'O texto do modelo precisa ter pelo menos 10 caracteres.')
    .max(10000, 'Use no máximo 10000 caracteres.'),
});

// Destino de uma movimentação: null significa a raiz do diretório.
export const esquemaDestinoMovimento = z.object({
  pasta_destino_id: esquemaId.nullable(),
});

export const esquemaGeracaoSpec = z.object({
  modelo: z.enum(MODELOS_GEMINI.map(({ valor }) => valor), { error: 'Escolha um modelo válido.' }).default(MODELO_PADRAO),
  projeto_id: z.string({ error: 'Selecione um projeto.' }).min(1, 'Selecione um projeto.'),
  titulo_spec: z
    .string()
    .trim()
    .min(1, 'Informe o título da spec.')
    .max(200, 'Use no máximo 200 caracteres.'),
  ferramenta_ids: z
    .array(z.string())
    .min(1, 'Selecione pelo menos uma ferramenta.'),
  arquivo_ids: z.array(esquemaId).default([]),
  intuito: z
    .string()
    .trim()
    .min(10, 'Descreva o seu objetivo com pelo menos 10 caracteres.')
    .max(10000, 'Use no máximo 10000 caracteres.'),
});
