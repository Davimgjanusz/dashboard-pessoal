// Organiza os eventos para a tela, para a voz e para o resumo do dia.
import { DIAS_SEGUINTES } from './constantes';
import { chaveDoDia, diaEMes, formatarHora, rotularDia, somarDias } from './datas';

const DIA_MS = 24 * 60 * 60 * 1000;

function situar(evento, agora) {
  const { diaInteiro, inicio, fim } = evento;
  const hoje = chaveDoDia(agora);
  const primeiroDia = diaInteiro ? inicio : chaveDoDia(inicio);
  // Um evento que acaba à meia-noite não ocupa o dia seguinte.
  const ultimoDia = diaInteiro ? fim : chaveDoDia(new Date(fim).getTime() - 1);
  const duraDias = diaInteiro ? ultimoDia > primeiroDia : new Date(fim) - new Date(inicio) > DIA_MS;
  return {
    ...evento,
    dia: primeiroDia < hoje ? hoje : primeiroDia,
    ultimoDia,
    comecouAntes: primeiroDia < hoje,
    ateODia: duraDias ? ultimoDia : null,
    passou: !diaInteiro && new Date(fim) <= agora,
    emAndamento: !diaInteiro && new Date(inicio) <= agora && new Date(fim) > agora,
  };
}

// Devolve { hoje, dias, proximo }. Em dias entram só os que têm eventos, em ordem. Um evento
// que dura vários dias aparece uma vez, no primeiro que ainda interessa.
export function montarLinhaDoTempo(eventos, agora) {
  const hoje = chaveDoDia(agora);
  const limite = somarDias(hoje, DIAS_SEGUINTES);
  const visiveis = eventos
    .map((evento) => situar(evento, agora))
    .filter(({ dia, ultimoDia }) => ultimoDia >= hoje && dia <= limite)
    .sort(
      (a, b) =>
        a.dia.localeCompare(b.dia) || Number(b.diaInteiro) - Number(a.diaInteiro) || a.inicio.localeCompare(b.inicio),
    );

  const porDia = Map.groupBy(visiveis, ({ dia }) => dia);
  return {
    hoje: porDia.get(hoje) ?? [],
    dias: [...porDia].map(([chave, doDia]) => ({ chave, rotulo: rotularDia(chave, hoje), eventos: doDia })),
    proximo: visiveis.find(({ diaInteiro, inicio }) => !diaInteiro && new Date(inicio) > agora) ?? null,
  };
}

// "09:00", "09:00 às 10:00", "Dia todo", "Dia todo até 27/12", "até 18:00"
export function descreverHorario({ diaInteiro, inicio, fim, ateODia, comecouAntes, ultimoDia, dia }, { comFim = false } = {}) {
  if (diaInteiro) return ateODia ? `Dia todo até ${diaEMes(ateODia)}` : 'Dia todo';
  if (ateODia && ultimoDia !== dia) return `${comecouAntes ? '' : `${formatarHora(inicio)} `}até ${diaEMes(ateODia)}`;
  if (comecouAntes) return `até ${formatarHora(fim)}`;
  return comFim ? `${formatarHora(inicio)} às ${formatarHora(fim)}` : formatarHora(inicio);
}

const DIAS_DA_SEMANA = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];

// "hoje", "amanha", "depois de amanha" ou o dia da semana, já sem acentos, viram a chave do dia.
export function resolverDia(nome, agora) {
  const hoje = chaveDoDia(agora);
  const distancia = { hoje: 0, amanha: 1, 'depois de amanha': 2 }[nome];
  if (distancia !== undefined) return somarDias(hoje, distancia);
  const diaDeHoje = new Date(`${hoje}T12:00:00Z`).getUTCDay();
  return somarDias(hoje, (DIAS_DA_SEMANA.indexOf(nome) - diaDeHoje + 7) % 7);
}
