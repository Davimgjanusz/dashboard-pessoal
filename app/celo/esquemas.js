import { z } from 'zod';
import { MODELOS_CLAUDE, MODELOS_GEMINI } from '@/biblioteca/modelosIA';
import {
  AREAS,
  CORES,
  LIMITE_CONTEUDO_NOTA,
  LIMITE_MENSAGENS_HISTORICO,
  LIMITE_PERGUNTA,
  LIMITE_TITULO_NOTA,
  PERSONALIDADES,
  VOZES,
} from './constantes';

const valoresDe = (opcoes) => opcoes.map(({ valor }) => valor);

export const esquemaId = z.number({ error: 'Identificador inválido.' }).int().positive();

export const esquemaNota = z.object({
  area: z.enum(valoresDe(AREAS), { error: 'Selecione uma área.' }),
  titulo: z
    .string()
    .trim()
    .min(1, 'Informe o título da nota.')
    .max(LIMITE_TITULO_NOTA, `Use no máximo ${LIMITE_TITULO_NOTA} caracteres.`),
  conteudo: z
    .string()
    .trim()
    .max(LIMITE_CONTEUDO_NOTA, `Use no máximo ${LIMITE_CONTEUDO_NOTA} caracteres.`)
    .default(''),
  ligacoes: z.array(esquemaId).max(200).default([]),
});

export const esquemaConfiguracao = z.object({
  tratamento: z
    .string()
    .trim()
    .min(1, 'Informe como o Celo deve chamar você.')
    .max(40, 'Use no máximo 40 caracteres.'),
  personalidade: z.enum(valoresDe(PERSONALIDADES), { error: 'Selecione uma personalidade.' }),
  cor: z.enum(valoresDe(CORES), { error: 'Selecione uma cor.' }),
  palavra_ativacao: z
    .string()
    .trim()
    .max(40, 'Use no máximo 40 caracteres.')
    // A última palavra é a que identifica a chamada; curta demais, dispararia à toa.
    .regex(/\p{L}{4,}$/u, 'Termine com um nome de pelo menos 4 letras, como "Ok Celo".'),
  voz: z.enum(valoresDe(VOZES), { error: 'Selecione uma voz.' }),
  modelo: z.enum(valoresDe([...MODELOS_GEMINI, ...MODELOS_CLAUDE]), { error: 'Escolha um modelo válido.' }),
});

export const esquemaConversa = z.object({
  pergunta: z
    .string()
    .trim()
    .min(1, 'Escreva ou fale uma pergunta.')
    .max(LIMITE_PERGUNTA, `Use no máximo ${LIMITE_PERGUNTA} caracteres.`),
  historico: z
    .array(z.object({ papel: z.enum(['pessoa', 'assistente']), texto: z.string().min(1) }))
    .max(LIMITE_MENSAGENS_HISTORICO)
    .default([]),
});

// Formato que o modelo é obrigado a devolver: a fala e o que guardar na memória.
export const esquemaRespostaModelo = z.object({
  resposta: z.string().describe('Texto que será lido em voz alta para a pessoa.'),
  memorias: z
    .array(
      z.object({
        area: z.enum(valoresDe(AREAS)),
        // Antes do título, porque o Flash-Lite tirava os acentos do título quando ele vinha primeiro.
        texto: z.string().describe('Conteúdo completo da nota, já com o que mudou.'),
        titulo: z
          .string()
          .describe('Título curto, tirado do texto acima e com os mesmos acentos. Para atualizar, o título exato da nota existente.'),
        relacionadas: z.array(z.string()).describe('Títulos exatos de outras notas ligadas a esta.'),
      }),
    )
    .describe('Notas a criar ou atualizar. Lista vazia quando não há nada novo e duradouro.'),
});
