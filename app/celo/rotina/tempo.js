// Previsão do tempo pela Open-Meteo: de graça, sem chave, para uso não comercial. Os dados
// são CC BY 4.0, por isso a tela mostra o crédito.
import 'server-only';
import { ErroAmigavel } from '@/biblioteca/ErroAmigavel';
import { lembrar } from './cache';
import { DIAS_SEGUINTES, validadeDe } from './constantes';
import { lerAjustes } from './contas';
import { FUSO } from './datas';
import { buscarNaInternet } from './internet';

const ENDERECO_DAS_CIDADES = 'https://geocoding-api.open-meteo.com/v1/search';
const ENDERECO_DA_PREVISAO = 'https://api.open-meteo.com/v1/forecast';

// Códigos da Organização Meteorológica Mundial. Cada linha vale até o código indicado.
const CONDICOES = [
  [0, 'céu limpo'],
  [1, 'poucas nuvens'],
  [2, 'céu parcialmente nublado'],
  [3, 'céu nublado'],
  [48, 'neblina'],
  [57, 'garoa'],
  [67, 'chuva'],
  [77, 'neve'],
  [82, 'pancadas de chuva'],
  [86, 'pancadas de neve'],
  [99, 'tempestade com raios'],
];

const descrever = (codigo) => CONDICOES.find(([limite]) => codigo <= limite)?.[1] ?? 'tempo instável';

async function consultar(endereco, parametros) {
  const resposta = await buscarNaInternet('O serviço de previsão do tempo', `${endereco}?${new URLSearchParams(parametros)}`);
  if (!resposta.ok) throw new ErroAmigavel(`O serviço de previsão do tempo recusou a consulta (código ${resposta.status}).`);
  return resposta.json();
}

// Acha as coordenadas da cidade, dando preferência ao Brasil quando o nome se repete.
export async function localizarCidade(nome) {
  const { results: cidades = [] } = await consultar(ENDERECO_DAS_CIDADES, { name: nome, count: '10', language: 'pt' });
  const cidade = cidades.find(({ country_code }) => country_code === 'BR') ?? cidades[0];
  if (!cidade) throw new ErroAmigavel(`Não encontrei a cidade "${nome}". Escreva só o nome, sem o estado.`);
  return { nome: cidade.name, latitude: cidade.latitude, longitude: cidade.longitude };
}

// { cidade, agora, dias: [{ dia, condicao, minima, maxima, chuva }], atualizadoEm }, com hoje
// em primeiro. Devolve null se a pessoa não informou a cidade.
export async function lerTempo({ forcar = false } = {}) {
  const { cidade } = await lerAjustes();
  if (!cidade) return null;

  return lembrar(`tempo:${cidade.nome}`, { validade: validadeDe('tempo'), forcar }, async () => {
    const { current: agora, daily: porDia } = await consultar(ENDERECO_DA_PREVISAO, {
      latitude: cidade.latitude,
      longitude: cidade.longitude,
      current: 'temperature_2m',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      timezone: FUSO,
      forecast_days: DIAS_SEGUINTES + 1,
    });
    return {
      cidade: cidade.nome,
      agora: Math.round(agora.temperature_2m),
      dias: porDia.time.map((dia, i) => ({
        dia,
        condicao: descrever(porDia.weather_code[i]),
        minima: Math.round(porDia.temperature_2m_min[i]),
        maxima: Math.round(porDia.temperature_2m_max[i]),
        chuva: porDia.precipitation_probability_max[i],
      })),
      atualizadoEm: new Date().toISOString(),
    };
  });
}
