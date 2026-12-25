// Agenda de hoje e dos próximos dias, juntando todas as agendas de todas as contas.
import 'server-only';
import { ErroAmigavel } from '@/biblioteca/ErroAmigavel';
import { espiar, lembrar } from './cache';
import { DIAS_SEGUINTES, validadeDe } from './constantes';
import { consultarContas } from './contas';
import { chaveDoDia, somarDias } from './datas';
import { consultarGoogle } from './google';

const API = 'https://www.googleapis.com/calendar/v3';

// O Brasil não tem horário de verão desde 2019: Brasília fica sempre em -03:00.
const inicioDoDia = (chave) => `${chave}T00:00:00-03:00`;

// As agendas que a pessoa deixa visíveis no Google, com o nome e a cor que ela deu.
async function listarAgendas(conta) {
  const { items: agendas = [] } = await consultarGoogle(conta, `${API}/users/me/calendarList`, {
    minAccessRole: 'reader',
    maxResults: '250',
    fields: 'items(id,summary,summaryOverride,backgroundColor,selected,primary)',
  });
  return agendas
    .filter(({ selected, primary }) => selected || primary)
    .map(({ id, summary, summaryOverride, backgroundColor, primary }) => ({
      id,
      // A agenda principal tem o endereço de e-mail como nome; o apelido da conta diz mais.
      nome: summaryOverride ?? (primary ? conta.apelido : summary),
      cor: backgroundColor,
    }));
}

function converterEvento({ id, iCalUID, summary, location, htmlLink, start, end }, agenda, contaId) {
  const diaInteiro = Boolean(start.date);
  return {
    id: `${contaId}:${agenda.id}:${id}`,
    contaId,
    titulo: summary?.trim() || 'Sem título',
    local: location?.trim() ?? '',
    link: htmlLink,
    diaInteiro,
    inicio: diaInteiro ? start.date : new Date(start.dateTime).toISOString(),
    // O Google informa o dia seguinte ao fim nos eventos de dia inteiro.
    fim: diaInteiro ? somarDias(end.date, -1) : new Date(end.dateTime).toISOString(),
    agenda: agenda.nome,
    cor: agenda.cor,
    uid: iCalUID,
  };
}

async function lerEventos(conta, agenda, hoje) {
  const { items: eventos = [] } = await consultarGoogle(
    conta,
    `${API}/calendars/${encodeURIComponent(agenda.id)}/events`,
    {
      singleEvents: 'true',
      orderBy: 'startTime',
      timeMin: inicioDoDia(hoje),
      timeMax: inicioDoDia(somarDias(hoje, DIAS_SEGUINTES + 1)),
      maxResults: '250',
      fields: 'items(id,iCalUID,status,summary,location,htmlLink,start,end,eventType,attendees(self,responseStatus))',
    },
  );
  return eventos
    .filter(
      ({ status, eventType, attendees }) =>
        status !== 'cancelled' &&
        eventType !== 'workingLocation' &&
        !attendees?.some(({ self: souEu, responseStatus }) => souEu && responseStatus === 'declined'),
    )
    .map((evento) => converterEvento(evento, agenda, conta.id));
}

async function lerConta(conta, avisar) {
  const hoje = chaveDoDia(new Date());
  const agendas = await listarAgendas(conta);
  const leituras = await Promise.allSettled(agendas.map((agenda) => lerEventos(conta, agenda, hoje)));

  const falhas = leituras.flatMap(({ reason: erro }, i) => (erro ? [{ erro, nome: agendas[i].nome }] : []));
  // Se nenhuma respondeu, o problema é da conta inteira.
  if (falhas.length > 0 && falhas.length === agendas.length) throw falhas[0].erro;
  for (const { erro, nome } of falhas) {
    avisar(`Agenda "${nome}": ${erro instanceof ErroAmigavel ? erro.message : 'não foi possível ler agora.'}`);
  }
  return leituras.flatMap(({ value: eventos = [] }) => eventos);
}

// O mesmo compromisso aparece em duas contas quando a pessoa foi convidada nas duas.
function tirarRepetidos(eventos) {
  return [...new Map(eventos.map((evento) => [`${evento.uid ?? evento.id}|${evento.inicio}`, evento]).toReversed()).values()].toReversed();
}

// { eventos, problemas, semConta, atualizadoEm }
export function lerAgenda({ forcar = false } = {}) {
  return lembrar('agenda', { validade: validadeDe('agenda'), forcar }, async (anterior) => {
    const { itens, ...leitura } = await consultarContas('agenda', {
      buscar: lerConta,
      itensAnteriores: anterior?.eventos,
      lidosEm: anterior?.atualizadoEm,
    });
    return { eventos: tirarRepetidos(itens), ...leitura };
  });
}

export const espiarAgenda = () => espiar('agenda');
