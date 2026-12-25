// Reconhece os pedidos comuns sem gastar IA. A regra é rígida de propósito: a frase inteira
// precisa ser o comando. "Como organizo melhor minha agenda?" é conversa e vai para o modelo.
import { normalizarTexto } from '@/biblioteca/arquivos';
import { NOME_ASSISTENTE } from '../constantes';

// Palavras que não mudam o pedido e podem estar em qualquer lugar da frase.
const ENCHIMENTO = new Set(
  `${normalizarTexto(NOME_ASSISTENTE)} ok oi ola ei por favor me mim pra pras pro pros para a as o os um uma e de do da dos das no na
  nos nas em meu minha meus minhas eu que qual quais quando quanto quantos quantas falta sao esta estao ta como foi tem
  tenho ha algum alguma alguns algumas algo mostra mostre mostrar abre abra abrir ver veja ler leia diga diz dizer fala
  fale falar conta conte contar lista liste passa passe quero queria gostaria pode poderia saber agora ai entao so ainda
  marcado marcada marcados marcadas esse essa este`.split(/\s+/),
);

const AGENDA = '(?:agenda|compromissos?|eventos?|reuniao|reunioes)';
const DIA = '(?<dia>hoje|depois amanha|amanha|segunda|terca|quarta|quinta|sexta|sabado|domingo)(?: feira)?';
// "e-mails" perde o "e", que sozinho é enchimento.
const EMAIL = '(?:emails?|mails?|caixa entrada)';

const REGRAS = Object.entries({
  digest: '(?:bom dia(?: tudo bem)?|(?:morning )?digest|briefing(?: dia)?|resumo (?:dia|hoje))',
  'agenda-semana': `${AGENDA} (?:semana|(?:proximos )?(?:7 |sete )?dias)`,
  proximo: 'proxim[oa]s? (?:compromissos?|reuniao|reunioes|eventos?)',
  'agenda-dia': `${AGENDA}(?: dia| ${DIA})?`,
  'emails-acao': `(?:${EMAIL} (?:importantes?|urgentes?|pendentes?|responder|(?:pedem |pedindo )?acao)|responder ${EMAIL})`,
  emails: `(?:chegou |chegaram )?${EMAIL}(?: novos?| hoje| chegaram| chegou)?`,
  noticias: '(?:principais )?(?:noticias?|manchetes?|novidades?)(?: principais)?(?: hoje| dia)?',
  tempo: `(?:tempo|clima|temperatura|previsao(?: tempo)?|vai chover|chover|chove)(?: la fora| ${DIA})?`,
  atualizar: `(?:atualiz|recarreg)[a-z]* (?<fonte>${EMAIL}|noticias?|agenda|tudo)`,
  ajuda: '(?:voce (?:(?:sabe|consegue) )?(?:fazer|faz)|sabe fazer|(?:seus |todos )?comandos)',
}).map(([tipo, padrao]) => [tipo, new RegExp(`^${padrao}$`)]);

const SO_O_DIA = new RegExp(`^${DIA}$`);

// Quando o Celo acabou de fazer uma pergunta, "sexta" ou "notícias" pode ser a resposta.
// Nesse momento só valem os comandos que não têm outro sentido.
const SEM_DUPLO_SENTIDO = /\b(?:minha agenda|agenda da semana|meus e ?mails|proxim[oa] (?:compromisso|reuniao)|bom dia|atualiz\w+)\b/;

const NOTICIAS_DE = /(?:not[ií]cias?|manchetes?)\s+(?:sobre|de|do|da|dos|das|a respeito de)\s+(.+?)[\s?.!]*$/i;
const FIM_DISPENSAVEL = /[\s,]+(?:por favor|de hoje|hoje|agora|de agora)$/i;
const ASSUNTO_PESSOAL = /\b(?:me|mim|meu|minha|meus|minhas|nosso|nossa|voce)\b/;

const nomearDia = (dia = 'hoje') => dia.replace('depois amanha', 'depois de amanha');

function limpar(palavras) {
  return palavras
    // "Quanto tempo falta para a reunião" não é sobre a previsão do tempo.
    .replace(/\bquanto tempo\b/, 'quanto')
    .split(' ')
    .filter((palavra) => !ENCHIMENTO.has(palavra))
    .join(' ');
}

const separarPalavras = (texto) => (normalizarTexto(texto).match(/[a-z0-9]+/g) ?? []).join(' ');

// O assunto sai da frase original, para manter os acentos. "Notícias do meu projeto" não é
// uma busca: vai para a conversa, e não para o Google.
function lerAssunto(texto) {
  const [antes] = texto.split(/not[ií]cias?|manchetes?/i);
  if (limpar(separarPalavras(antes)) !== '') return null;
  const assunto = texto.match(NOTICIAS_DE)?.[1].replace(FIM_DISPENSAVEL, '').trim();
  return assunto && !ASSUNTO_PESSOAL.test(normalizarTexto(assunto)) ? assunto : null;
}

// "O que eu tenho amanhã?" é sobre a agenda. "E amanhã?" segue o assunto do comando anterior.
function lerSoODia(palavras, frase, anterior) {
  const dia = frase.match(SO_O_DIA)?.groups.dia;
  if (!dia) return null;
  if (/\b(?:tenho|tem)\b/.test(palavras)) return { tipo: 'agenda-dia', dia: nomearDia(dia) };
  if (anterior === 'tempo') return { tipo: 'tempo', dia: nomearDia(dia) };
  return /^(?:agenda|proximo|digest)/.test(anterior ?? '') ? { tipo: 'agenda-dia', dia: nomearDia(dia) } : null;
}

// Devolve { tipo, ... } ou null quando a frase é para o modelo.
// - respondendo: a última fala do Celo foi uma pergunta feita pelo modelo.
// - anterior: tipo do comando atendido logo antes.
export function reconhecerComando(texto, { respondendo = false, anterior = null } = {}) {
  const palavras = separarPalavras(texto);
  if (respondendo && !SEM_DUPLO_SENTIDO.test(palavras)) return null;

  const frase = limpar(palavras);
  if (frase === 'semana' && /\b(?:tenho|tem|minha)\b/.test(palavras)) return { tipo: 'agenda-semana' };
  const soODia = lerSoODia(palavras, frase, anterior);
  if (soODia) return soODia;

  for (const [tipo, regra] of REGRAS) {
    const achado = frase.match(regra);
    if (!achado) continue;
    if (tipo === 'agenda-dia') return { tipo, dia: nomearDia(achado.groups.dia) };
    if (tipo === 'atualizar') {
      const { fonte } = achado.groups;
      if (fonte === 'tudo') return { tipo, fontes: ['agenda', 'emails', 'noticias'] };
      return { tipo, fontes: [fonte === 'agenda' ? 'agenda' : fonte.startsWith('n') ? 'noticias' : 'emails'] };
    }
    if (tipo !== 'tempo') return { tipo };
    // "Eu tenho tempo hoje?" é sobre a vida, não sobre a chuva.
    return /\b(?:tenho|tem|temos|sobra\w*) tempo\b/.test(palavras) ? null : { tipo, dia: nomearDia(achado.groups.dia) };
  }

  const assunto = lerAssunto(texto);
  return assunto ? { tipo: 'noticias', assunto } : null;
}
