import { z } from 'zod';
import { CORES } from '../constantes';
import { BALDES, LIMITE_ASSUNTOS } from './constantes';

const cor = z.enum(CORES.map(({ valor }) => valor), { error: 'Selecione uma cor.' });

export const esquemaIdDaConta = z.string({ error: 'Conta inválida.' }).min(1).max(40);

const apelido = z.string().trim().min(1, 'Dê um apelido à conta.').max(30, 'Use no máximo 30 caracteres.');

export const esquemaDadosDaConta = z.object({ apelido, cor, liberadaParaIA: z.boolean().default(false) });

export const esquemaNovaConta = z.object({
  apelido,
  cor,
  clienteId: z
    .string()
    .trim()
    .regex(/^[\w-]+\.apps\.googleusercontent\.com$/, 'Cole o ID do cliente inteiro. Ele termina com .apps.googleusercontent.com.'),
  clienteSegredo: z
    .string()
    .trim()
    .regex(/^[\w-]{16,100}$/, 'Cole a chave secreta do cliente, sem espaços. Ela costuma começar com GOCSPX-.'),
});

// O formulário recebe os assuntos separados por vírgula.
export const esquemaAjustesDaRotina = z.object({
  cidade: z.string().trim().max(80, 'Use no máximo 80 caracteres.'),
  assuntos: z
    .string()
    .transform((texto) => [...new Set(texto.split(',').map((assunto) => assunto.trim()).filter(Boolean))])
    .pipe(
      z
        .array(z.string().max(60, 'Use no máximo 60 caracteres por assunto.'))
        .min(1, 'Informe pelo menos um assunto.')
        .max(LIMITE_ASSUNTOS, `Use no máximo ${LIMITE_ASSUNTOS} assuntos.`),
    ),
  digestAutomatico: z.boolean(),
});

// Formato do arquivo deste computador. É o único lugar com credenciais das contas.
export const esquemaArquivo = z.object({
  contas: z
    .array(
      z.object({
        id: esquemaIdDaConta,
        apelido,
        cor,
        cliente: z.object({ id: z.string(), segredo: z.string() }),
        // Preenchidos quando a pessoa entra com o Google.
        email: z.string().nullable().default(null),
        tokenDeRenovacao: z.string().nullable().default(null),
        permissoes: z.array(z.enum(['agenda', 'emails'])).default([]),
        // Sem isto, nada da conta vai para o modelo de IA.
        liberadaParaIA: z.boolean().default(false),
      }),
    )
    .default([]),
  cidade: z.object({ nome: z.string(), latitude: z.number(), longitude: z.number() }).nullable().default(null),
  assuntos: z.array(z.string()).default(['tecnologia', 'economia']),
  digestAutomatico: z.boolean().default(true),
});

/* ---- Formatos que o modelo é obrigado a devolver ---- */

export const esquemaTriagem = z.object({
  emails: z.array(
    z.object({
      numero: z.number(),
      resumo: z.string().describe('Uma frase curta com o que o e-mail diz ou pede.'),
      balde: z.enum(BALDES.map(({ valor }) => valor)),
    }),
  ),
});

export const esquemaFoco = z.object({
  frase: z.string().describe('Uma única frase de foco para o dia, para ser lida em voz alta.'),
});
