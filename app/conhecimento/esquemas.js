import { z } from 'zod';
import { DIVISOES } from './constantes';

// Aceita tanto texto (UUID) quanto número, conforme o tipo do id.
export const esquemaId = z.union([z.string().trim().min(1), z.number().int().positive()], {
  error: 'Identificador inválido.',
});

export const esquemaMateria = z.object({
  divisao: z.enum(
    DIVISOES.map(({ valor }) => valor),
    { error: 'Selecione uma divisão válida.' },
  ),
  nome: z
    .string()
    .trim()
    .min(1, 'Informe o nome da matéria.')
    .max(120, 'Use no máximo 120 caracteres.'),
  descricao: z.string().trim().max(500, 'Use no máximo 500 caracteres.').default(''),
});

export const esquemaNomeItem = z.object({
  nome: z.string().trim().min(1, 'Informe um nome.').max(200, 'Use no máximo 200 caracteres.'),
});

export const esquemaDocumento = z.object({
  titulo: z
    .string()
    .trim()
    .min(1, 'Informe o título do documento.')
    .max(200, 'Use no máximo 200 caracteres.'),
  conteudo: z.string().max(200000, 'O documento é grande demais. Use no máximo 200000 caracteres.'),
});
