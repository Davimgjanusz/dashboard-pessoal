import { z } from 'zod';
import {
  CATEGORIAS_FERRAMENTA,
  STATUS_PROJETO,
  TIPOS_DOCUMENTO,
} from './constantes';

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

// Aceita tanto UUID (texto) quanto ID numérico, conforme a coluna no Supabase.
export const esquemaId = z.union(
  [z.string().trim().min(1), z.number().int().positive()],
  { error: 'Identificador inválido.' },
);

export const esquemaFerramenta = z.object({
  nome: z
    .string()
    .trim()
    .min(1, 'Informe o nome da ferramenta.')
    .max(120, 'Use no máximo 120 caracteres.'),
  categoria: z.enum(obterValores(CATEGORIAS_FERRAMENTA), {
    error: 'Selecione uma categoria.',
  }),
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

export const esquemaConteudoDocumento = z.object({
  titulo: z
    .string()
    .trim()
    .min(1, 'Informe o título do documento.')
    .max(200, 'Use no máximo 200 caracteres.'),
  conteudo: z.string(),
});

export const esquemaDocumento = esquemaConteudoDocumento.extend({
  projeto_id: esquemaId,
  tipo: z.enum(obterValores(TIPOS_DOCUMENTO), {
    error: 'Tipo de documento inválido.',
  }),
  arquivo_caminho: z.string().nullish(),
  arquivo_nome: z.string().nullish(),
  arquivo_tipo: z.string().nullish(),
});

export const esquemaGeracaoSpec = z.object({
  projeto_id: z.string({ error: 'Selecione um projeto.' }).min(1, 'Selecione um projeto.'),
  titulo_spec: z
    .string()
    .trim()
    .min(1, 'Informe o título da spec.')
    .max(200, 'Use no máximo 200 caracteres.'),
  ferramenta_ids: z
    .array(z.string())
    .min(1, 'Selecione pelo menos uma ferramenta.'),
  intuito: z
    .string()
    .trim()
    .min(10, 'Descreva o seu objetivo com pelo menos 10 caracteres.')
    .max(10000, 'Use no máximo 10000 caracteres.'),
});
