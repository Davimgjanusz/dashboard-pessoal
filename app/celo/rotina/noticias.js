// Manchetes do Google Notícias por assunto, em português e do Brasil. É de graça e sem chave;
// o Google permite o uso em um leitor pessoal, sem fins comerciais.
import 'server-only';
import { normalizarTexto } from '@/biblioteca/arquivos';
import { ErroAmigavel } from '@/biblioteca/ErroAmigavel';
import { espiar, lembrar } from './cache';
import { MANCHETES_POR_ASSUNTO, validadeDe } from './constantes';
import { lerAjustes } from './contas';
import { buscarNaInternet } from './internet';
import { decodificarEntidades, limparTexto } from './textos';

const ENDERECO = 'https://news.google.com/rss';

// Assuntos que já são uma seção do Google Notícias, com as manchetes escolhidas por ele. Buscar
// só a palavra traria qualquer texto que a cita, como notas de prefeituras.
const SECOES = new Map([
  ['brasil', 'NATION'],
  ['mundo', 'WORLD'],
  ['economia', 'BUSINESS'],
  ['negocios', 'BUSINESS'],
  ['tecnologia', 'TECHNOLOGY'],
  ['ciencia', 'SCIENCE'],
  ['saude', 'HEALTH'],
  ['esporte', 'SPORTS'],
  ['esportes', 'SPORTS'],
  ['entretenimento', 'ENTERTAINMENT'],
]);

function lerCampo(item, nome) {
  const conteudo = item.match(new RegExp(`<${nome}(?:\\s[^>]*)?>([\\s\\S]*?)</${nome}>`))?.[1] ?? '';
  return limparTexto(decodificarEntidades(conteudo.replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, '$1')));
}

// Lê as manchetes do RSS, sem repetir título e sem o " - Fonte" que o Google põe no fim.
export function lerManchetes(xml) {
  const manchetes = new Map();
  for (const [, item] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const fonte = lerCampo(item, 'source');
    const sufixo = ` - ${fonte}`;
    const tituloCompleto = lerCampo(item, 'title');
    const titulo = fonte && tituloCompleto.endsWith(sufixo) ? tituloCompleto.slice(0, -sufixo.length) : tituloCompleto;
    const link = lerCampo(item, 'link');
    const data = new Date(lerCampo(item, 'pubDate'));

    const chave = normalizarTexto(titulo);
    // O link vira um endereço clicável na tela, então só entra o que for mesmo da web.
    if (!titulo || !link.startsWith('https://') || Number.isNaN(data.getTime()) || manchetes.has(chave)) continue;
    manchetes.set(chave, { titulo, fonte, link, data: data.toISOString() });
  }
  return [...manchetes.values()];
}

async function consultar(caminho, parametros = {}) {
  const regiao = { hl: 'pt-BR', gl: 'BR', ceid: 'BR:pt-419' };
  const endereco = `${ENDERECO}/${caminho}?${new URLSearchParams({ ...parametros, ...regiao })}`;
  const resposta = await buscarNaInternet('O Google Notícias', endereco);
  if (resposta.status === 429) {
    throw new ErroAmigavel('O Google Notícias pediu uma pausa nas consultas. Tente de novo mais tarde.');
  }
  if (!resposta.ok) throw new ErroAmigavel(`O Google Notícias recusou a consulta (código ${resposta.status}).`);
  return lerManchetes(await resposta.text());
}

// A busca dá preferência ao último dia; um assunto parado completa a lista com a última semana.
async function buscarManchetes(assunto) {
  const secao = SECOES.get(normalizarTexto(assunto));
  if (secao) return (await consultar(`headlines/section/topic/${secao}`)).slice(0, MANCHETES_POR_ASSUNTO);

  const buscar = (periodo) => consultar('search', { q: `${assunto} when:${periodo}` });
  const doDia = await buscar('1d');
  if (doDia.length >= MANCHETES_POR_ASSUNTO) return doDia.slice(0, MANCHETES_POR_ASSUNTO);
  const titulos = new Set(doDia.map(({ titulo }) => titulo));
  const daSemana = (await buscar('7d')).filter(({ titulo }) => !titulos.has(titulo));
  return [...doDia, ...daSemana].slice(0, MANCHETES_POR_ASSUNTO);
}

const chaveDoAssunto = (assunto) => `noticias:${normalizarTexto(assunto)}`;

// Sem informar assuntos, usa os dos ajustes: { assuntos: [{ assunto, manchetes, problema }], atualizadoEm }
export async function lerNoticias({ assuntos, forcar = false } = {}) {
  const pedidos = assuntos ?? (await lerAjustes()).assuntos;
  const leituras = await Promise.all(
    pedidos.map(async (assunto) => {
      const chave = chaveDoAssunto(assunto);
      try {
        return await lembrar(chave, { validade: validadeDe('noticias'), forcar }, async () => ({
          assunto,
          manchetes: await buscarManchetes(assunto),
          atualizadoEm: new Date().toISOString(),
        }));
      } catch (erro) {
        if (!(erro instanceof ErroAmigavel)) console.error('Rotina: falha ao ler as notícias.', erro);
        const problema = erro instanceof ErroAmigavel ? erro.message : 'Não foi possível ler este assunto agora.';
        return { assunto, manchetes: [], ...espiar(chave), problema };
      }
    }),
  );
  const semNada = leituras.filter(({ manchetes, problema }) => problema && manchetes.length === 0);
  if (semNada.length > 0 && semNada.length === leituras.length) throw new ErroAmigavel(semNada[0].problema);
  return {
    assuntos: leituras.map(({ assunto, manchetes, problema = null }) => ({ assunto, manchetes, problema })),
    atualizadoEm: leituras.map(({ atualizadoEm }) => atualizadoEm).filter(Boolean).sort()[0] ?? null,
  };
}

export async function espiarNoticias() {
  return (await lerAjustes()).assuntos.map((assunto) => espiar(chaveDoAssunto(assunto))).filter(Boolean);
}
