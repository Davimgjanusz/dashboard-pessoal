// O que o Celo diz sobre a rotina. São textos montados aqui, sem IA, feitos para a voz.
import {
  asHoras,
  ateAsHoras,
  chaveDoDia,
  contarDias,
  diaDaSemana,
  falarFalta,
  formatarChave,
  saudar,
} from './datas';
import { montarLinhaDoTempo } from './linhaDoTempo';

const EVENTOS_FALADOS = 5;
const EMAILS_FALADOS = 4;
const MANCHETES_FALADAS = 6;
const TITULOS_POR_DIA = 3;

// Limites do que o resumo do dia mostra na tela.
const EVENTOS_NO_DIGEST = 15;
const MANCHETES_NO_DIGEST = 3;

export const AJUDA =
  'Sei conversar com base no seu segundo cérebro e guardar o que você me contar. E respondo na hora a: minha agenda, próximo compromisso, agenda da semana, meus e-mails, tem e-mail importante, notícias, notícias de um assunto, previsão do tempo, atualizar e-mails e bom dia, que traz o resumo do dia.';

const contar = (quantidade, singular, plural) => `${quantidade} ${quantidade === 1 ? singular : plural}`;
const iniciarFrase = (texto) => `${texto[0].toUpperCase()}${texto.slice(1)}`;
const diaEMesPorExtenso = (chave) => formatarChave(chave, { day: 'numeric', month: 'long' });

// "a; b; e mais 3 na tela." O ponto no fim de um título viraria pausa dobrada na fala.
function juntar(itens, limite = itens.length) {
  const ditos = itens.slice(0, limite).map((item) => item.replace(/[\s.;,]+$/, ''));
  const resto = itens.length - ditos.length;
  return `${ditos.join('; ')}${resto > 0 ? `; e mais ${resto} na tela` : ''}.`;
}

export const NOMES_DAS_FONTES = {
  agenda: 'a agenda',
  emails: 'os e-mails',
  noticias: 'as notícias',
  tempo: 'a previsão do tempo',
};

// "a agenda, os e-mails e as notícias"
export const emLista = (itens) => new Intl.ListFormat('pt-BR').format(itens);

export function avisarProblemas(problemas = []) {
  const contas = [...new Set(problemas.map(({ apelido }) => apelido))];
  if (contas.length === 0) return '';
  return `Atenção: não consegui ler tudo ${contas.length === 1 ? 'da conta' : 'das contas'} ${emLista(contas)}.`;
}

/* ---- Agenda ---- */

function falarEvento({ titulo, diaInteiro, inicio, fim, emAndamento, ateODia }) {
  if (diaInteiro) return `o dia todo, ${titulo}`;
  if (emAndamento) return `agora, ${titulo}, ${ateODia ? `até ${diaEMesPorExtenso(ateODia)}` : ateAsHoras(fim)}`;
  return `${asHoras(inicio)}, ${titulo}`;
}

// "hoje", "amanhã" ou "na sexta-feira, dia 26"
function falarDia(chave, agora) {
  const distancia = contarDias(chaveDoDia(agora), chave);
  if (distancia < 2) return distancia === 0 ? 'hoje' : 'amanhã';
  const semana = diaDaSemana(chave);
  return `${semana.endsWith('feira') ? 'na' : 'no'} ${semana}, dia ${formatarChave(chave, { day: 'numeric' })}`;
}

export function falarAgendaDoDia(eventos, chave, agora) {
  const doDia = montarLinhaDoTempo(eventos, agora).dias.find((dia) => dia.chave === chave)?.eventos ?? [];
  const pendentes = doDia.filter(({ passou }) => !passou);
  const quando = iniciarFrase(falarDia(chave, agora));
  const virgula = quando.includes(',') ? ',' : '';

  if (doDia.length === 0) return `${quando}${virgula} não há compromissos.`;
  if (pendentes.length === 0) return 'Os compromissos de hoje já terminaram.';
  const quantos = `${contar(pendentes.length, 'compromisso', 'compromissos')}${pendentes.length < doDia.length ? ' pela frente' : ''}`;
  return `${quando}${virgula} há ${quantos}: ${juntar(pendentes.map(falarEvento), EVENTOS_FALADOS)}`;
}

export function falarProximo(eventos, agora) {
  const { proximo } = montarLinhaDoTempo(eventos, agora);
  if (!proximo) return 'Não há mais compromissos com hora marcada nos próximos 7 dias.';

  const falta = new Date(proximo.inicio) - agora;
  // Um endereço inteiro ou um link de reunião não ajudam na voz.
  const local = /https?:/.test(proximo.local) ? '' : proximo.local.split(',').slice(0, 2).join(',');
  return [
    `O próximo compromisso é ${proximo.titulo}, ${falarDia(proximo.dia, agora)} ${asHoras(proximo.inicio)}, daqui a ${falarFalta(falta)}.`,
    local && ` Local: ${local}.`,
  ]
    .filter(Boolean)
    .join('');
}

export function falarSemana(eventos, agora) {
  const dias = montarLinhaDoTempo(eventos, agora)
    .dias.map(({ chave, eventos: doDia }) => ({ chave, titulos: doDia.filter(({ passou }) => !passou).map(({ titulo }) => titulo) }))
    .filter(({ titulos }) => titulos.length > 0);
  if (dias.length === 0) return 'Não há compromissos hoje nem nos próximos 7 dias.';

  const total = dias.reduce((soma, { titulos }) => soma + titulos.length, 0);
  const porDia = dias.map(({ chave, titulos }) => `${iniciarFrase(falarDia(chave, agora))}: ${juntar(titulos, TITULOS_POR_DIA)}`);
  return `Nos próximos 7 dias há ${contar(total, 'compromisso', 'compromissos')}. ${porDia.join(' ')}`;
}

/* ---- E-mails ---- */

const listarEmails = (emails) =>
  juntar(emails.map(({ remetente, assunto, resumo }) => `de ${remetente}, ${resumo ?? assunto}`), EMAILS_FALADOS);

export function falarEmailsDeAcao(emails) {
  const deAcao = emails.filter(({ balde }) => balde === 'acao');
  if (deAcao.length === 0) return 'Nenhum e-mail pede ação agora.';
  return `${contar(deAcao.length, 'e-mail pede', 'e-mails pedem')} ação: ${listarEmails(deAcao)}`;
}

export function falarEmails(emails) {
  if (emails.length === 0) return 'A caixa de entrada está vazia.';
  const quantos = (balde) => emails.filter((email) => email.balde === balde).length;
  return `Entre os e-mails mais recentes, ${contar(quantos('info'), 'é informativo', 'são informativos')} e ${contar(quantos('ruido'), 'é ruído', 'são ruído')}. ${falarEmailsDeAcao(emails)}`;
}

/* ---- Notícias e tempo ---- */

export function falarNoticias(assuntos) {
  const comManchetes = assuntos.filter(({ manchetes }) => manchetes.length > 0);
  if (comManchetes.length === 0) {
    const { assunto, problema } = assuntos[0];
    return problema ?? `Não encontrei notícias recentes sobre ${assunto}.`;
  }
  const porAssunto = Math.max(1, Math.floor(MANCHETES_FALADAS / comManchetes.length));
  return comManchetes
    .map(({ assunto, manchetes }) => `Em ${assunto}: ${juntar(manchetes.slice(0, porAssunto).map(({ titulo }) => titulo))}`)
    .join(' ');
}

function falarChuva(chance) {
  if (chance === null) return '';
  return chance < 10 ? ', sem previsão de chuva' : `, com ${chance} por cento de chance de chuva`;
}

export function falarTempo({ cidade, agora: temperatura, dias }, chave, agora) {
  const previsao = dias.find(({ dia }) => dia === chave);
  if (!previsao) return 'A previsão vai só até daqui a 7 dias.';
  const { condicao, minima, maxima, chuva } = previsao;
  const faixa = `entre ${minima} e ${maxima} graus${falarChuva(chuva)}.`;
  if (chave !== chaveDoDia(agora)) return `${iniciarFrase(falarDia(chave, agora))}, em ${cidade}: ${condicao}, ${faixa}`;
  return `Em ${cidade} faz ${temperatura} graus agora. Hoje, ${condicao}, ${faixa}`;
}

/* ---- Resumo do dia ---- */

// Junta as leituras ({ dados, erro }) de agenda, emails, noticias e tempo. O que falta, por não
// ter conta nem cidade ou por estar fora do ar, não impede o resto. "texto" é o que a voz lê;
// as listas são para a tela.
export function montarDigest({ agora, tratamento, leituras }) {
  const semConta = ({ dados }) => !dados || dados.semConta;
  const agenda = semConta(leituras.agenda) ? null : leituras.agenda.dados;
  const caixa = semConta(leituras.emails) ? null : leituras.emails.dados;
  const noticias = leituras.noticias.dados;
  const tempo = leituras.tempo.dados;
  const falhas = Object.keys(NOMES_DAS_FONTES).filter((fonte) => leituras[fonte].erro);

  const hoje = chaveDoDia(agora);
  const { hoje: doDia } = montarLinhaDoTempo(agenda?.eventos ?? [], agora);
  const eventos = doDia.filter(({ passou }) => !passou).slice(0, EVENTOS_NO_DIGEST);
  const emails = (caixa?.emails ?? []).filter(({ balde }) => balde === 'acao');
  const assuntos = (noticias?.assuntos ?? [])
    .filter(({ manchetes }) => manchetes.length > 0)
    .map(({ assunto, manchetes }) => ({ assunto, manchetes: manchetes.slice(0, MANCHETES_NO_DIGEST) }));
  const previsao = tempo?.dias.find(({ dia }) => dia === hoje);

  const semEventos = doDia.length > 0 ? 'Os compromissos de hoje já terminaram.' : 'A agenda de hoje está livre.';
  const frases = [
    `${saudar(agora)}, ${tratamento}. Hoje é ${diaDaSemana(hoje)}, ${diaEMesPorExtenso(hoje)}.`,
    previsao &&
      `Em ${tempo.cidade}, ${previsao.condicao}, entre ${previsao.minima} e ${previsao.maxima} graus${falarChuva(previsao.chuva)}.`,
    agenda &&
      (eventos.length > 0
        ? `Na agenda, ${contar(eventos.length, 'compromisso', 'compromissos')}: ${juntar(eventos.map(falarEvento), EVENTOS_FALADOS)}`
        : semEventos),
    caixa && falarEmailsDeAcao(emails),
    assuntos.length > 0 &&
      `Nas notícias: ${juntar(assuntos.map(({ assunto, manchetes }) => `em ${assunto}, ${manchetes[0].titulo}`))}`,
    falhas.length > 0 && `Não consegui atualizar ${emLista(falhas.map((fonte) => NOMES_DAS_FONTES[fonte]))}.`,
    avisarProblemas([...(agenda?.problemas ?? []), ...(caixa?.problemas ?? [])]),
  ];

  return {
    texto: frases.filter(Boolean).join(' '),
    quando: agora.toISOString(),
    cidade: tempo?.cidade ?? null,
    previsao: previsao ?? null,
    eventos: agenda && eventos,
    emails: caixa && emails,
    assuntos,
    falhas,
  };
}

// Usada quando a IA não responde. Muda de meta a cada dia.
export function focoDeReserva(metas, agora) {
  if (metas.length === 0) return null;
  const { titulo } = metas[contarDias('2026-01-01', chaveDoDia(agora)) % metas.length];
  return `Para hoje, um passo na meta: ${titulo}.`;
}
