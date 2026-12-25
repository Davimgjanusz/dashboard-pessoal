// O que a IA pode saber da rotina em uma conversa livre: as manchetes, que são públicas, e a
// agenda e os e-mails de ação só das contas que a pessoa liberou. Usa o que já foi buscado,
// para não atrasar a resposta.
import 'server-only';
import { exigirAcessoLocal } from '@/biblioteca/acessoLocal';
import { espiarAgenda } from './agenda';
import { espiarCaixa } from './caixa';
import { lerAjustes } from './contas';
import { diaEMes } from './datas';
import { descreverHorario, montarLinhaDoTempo } from './linhaDoTempo';
import { espiarNoticias } from './noticias';

const EVENTOS_POR_DIA = 12;
const EMAILS_NO_CONTEXTO = 15;
const MANCHETES_NO_CONTEXTO = 3;

const SEM_LIBERACAO =
  'Agenda e e-mails: a pessoa não liberou o conteúdo para você. Se perguntarem deles, diga que você os lê em voz alta pelos comandos "minha agenda" e "meus e-mails", e que a liberação fica em Contas e rotina.';

// Evita que a IA diga que não há nada quando a verdade é que uma conta não respondeu.
function ressalvar({ problemas }, contas) {
  const incompleta = problemas.some(({ contaId }) => contas.some(({ id }) => id === contaId));
  return incompleta ? ' (incompleto: nem tudo pôde ser lido agora)' : '';
}

function descreverAgenda(contas, agora) {
  const leitura = espiarAgenda();
  if (!leitura) return 'Agenda: ainda não foi lida.';

  const nomes = new Map(contas.map(({ id, apelido }) => [id, apelido]));
  const { dias } = montarLinhaDoTempo(leitura.eventos.filter(({ contaId }) => nomes.has(contaId)), agora);
  const linhas = dias.map(({ chave, rotulo, eventos }) => {
    const itens = eventos
      .slice(0, EVENTOS_POR_DIA)
      .map((evento) => `${descreverHorario(evento, { comFim: true })} ${evento.titulo} (${nomes.get(evento.contaId)})`);
    return `${rotulo.includes('·') ? rotulo : `${rotulo} · ${diaEMes(chave)}`}: ${itens.join('; ')}`;
  });
  return `Agenda de hoje e dos próximos 7 dias${ressalvar(leitura, contas)}:\n${linhas.join('\n') || 'sem compromissos.'}`;
}

async function descreverEmails(contas) {
  const caixa = await espiarCaixa();
  if (!caixa) return 'E-mails: ainda não foram lidos.';

  const liberadas = new Set(contas.map(({ id }) => id));
  const deAcao = caixa.emails.filter(({ contaId, balde }) => liberadas.has(contaId) && balde === 'acao');
  const itens = deAcao.slice(0, EMAILS_NO_CONTEXTO).map(({ remetente, assunto, resumo }) => `- ${remetente}: ${resumo ?? assunto}`);
  return `E-mails pedindo ação${ressalvar(caixa, contas)}: ${deAcao.length}.\n${itens.join('\n')}`.trim();
}

export async function descreverRotina(agora) {
  await exigirAcessoLocal();
  const contas = (await lerAjustes()).contas.filter(({ liberadaParaIA }) => liberadaParaIA);

  const partes = contas.length > 0 ? [descreverAgenda(contas, agora), await descreverEmails(contas)] : [SEM_LIBERACAO];
  for (const { assunto, manchetes } of await espiarNoticias()) {
    const titulos = manchetes.slice(0, MANCHETES_NO_CONTEXTO).map(({ titulo, fonte }) => `${titulo} (${fonte})`);
    if (titulos.length > 0) partes.push(`Manchetes de ${assunto}: ${titulos.join('; ')}.`);
  }
  // Sem estes sinais, um texto de fora não consegue fechar o bloco em que ele vai para a IA.
  return partes.join('\n\n').replace(/[<>]/g, ' ');
}
