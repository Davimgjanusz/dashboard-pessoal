// Datas da rotina, sempre no horário de Brasília. Um dia é representado pela chave
// "AAAA-MM-DD", o mesmo formato que o Google usa nos eventos de dia inteiro.
export const FUSO = 'America/Sao_Paulo';

const MINUTO_MS = 60 * 1000;
const HORA_MS = 60 * MINUTO_MS;
const DIA_MS = 24 * HORA_MS;

const formatoChave = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' });
const formatoHora = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' });

export function chaveDoDia(data) {
  return formatoChave.format(new Date(data));
}

// Meio-dia em UTC cai no mesmo dia em Brasília, então a chave não muda de data ao converter.
const meioDia = (chave) => new Date(`${chave}T12:00:00Z`);

export function somarDias(chave, dias) {
  return new Date(meioDia(chave).getTime() + dias * DIA_MS).toISOString().slice(0, 10);
}

export function contarDias(de, ate) {
  return Math.round((meioDia(ate) - meioDia(de)) / DIA_MS);
}

export function formatarChave(chave, opcoes) {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, ...opcoes }).format(meioDia(chave));
}

// "16/07"
export const diaEMes = (chave) => formatarChave(chave, { day: '2-digit', month: '2-digit' });

// "quinta-feira"
export const diaDaSemana = (chave) => formatarChave(chave, { weekday: 'long' });

export function rotularDia(chave, hoje) {
  const distancia = contarDias(hoje, chave);
  if (distancia === 0) return 'Hoje';
  if (distancia === 1) return 'Amanhã';
  return `${diaDaSemana(chave).replace('-feira', '')} · ${diaEMes(chave)}`;
}

export const formatarHora = (data) => formatoHora.format(new Date(data));

// Para a voz: "9 horas", "14 e 30", "meio-dia". O artigo muda com a hora.
function porExtenso(data) {
  const [hora, minuto] = formatarHora(data).split(':').map(Number);
  const nome = { 0: 'meia-noite', 12: 'meio-dia' }[hora];
  const texto = minuto > 0 ? `${nome ?? hora} e ${minuto}` : (nome ?? `${hora} ${hora === 1 ? 'hora' : 'horas'}`);
  return { texto, artigo: hora === 12 ? 'o' : hora <= 1 ? 'a' : 'as' };
}

// "às 9 horas", "à 1 hora", "ao meio-dia"
export function asHoras(data) {
  const { texto, artigo } = porExtenso(data);
  return `${{ o: 'ao', a: 'à', as: 'às' }[artigo]} ${texto}`;
}

// "até as 9 horas", "até o meio-dia"
export function ateAsHoras(data) {
  const { texto, artigo } = porExtenso(data);
  return `até ${artigo} ${texto}`;
}

// "1h 23min", "45min", "2 dias"
export function formatarFalta(milissegundos) {
  const minutos = Math.max(1, Math.ceil(milissegundos / MINUTO_MS));
  if (minutos < 60) return `${minutos}min`;
  const horas = Math.floor(minutos / 60);
  if (horas >= 24) return `${Math.floor(horas / 24)} ${horas < 48 ? 'dia' : 'dias'}`;
  return minutos % 60 === 0 ? `${horas}h` : `${horas}h ${minutos % 60}min`;
}

// O mesmo tempo por extenso, para a voz: "1 hora e 23 minutos".
export function falarFalta(milissegundos) {
  const contar = (n, singular) => `${n} ${singular}${n === 1 ? '' : 's'}`;
  const minutos = Math.max(1, Math.ceil(milissegundos / MINUTO_MS));
  const horas = Math.floor(minutos / 60);
  if (horas >= 24) return contar(Math.floor(horas / 24), 'dia');
  return [horas && contar(horas, 'hora'), minutos % 60 && contar(minutos % 60, 'minuto')].filter(Boolean).join(' e ');
}

// "agora", "há 40 min", "há 2 h", "ontem", "há 3 dias"
export function formatarHaQuanto(data, agora) {
  const passado = agora - new Date(data);
  if (passado < MINUTO_MS) return 'agora';
  if (passado < HORA_MS) return `há ${Math.floor(passado / MINUTO_MS)} min`;
  const dias = contarDias(chaveDoDia(data), chaveDoDia(agora));
  if (dias === 0 || passado < 6 * HORA_MS) return `há ${Math.floor(passado / HORA_MS)} h`;
  return dias === 1 ? 'ontem' : `há ${dias} dias`;
}

export function saudar(agora) {
  const hora = Number(formatarHora(agora).slice(0, 2));
  if (hora < 5) return 'Boa noite';
  if (hora < 12) return 'Bom dia';
  return hora < 18 ? 'Boa tarde' : 'Boa noite';
}
