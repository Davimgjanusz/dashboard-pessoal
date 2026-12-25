import { normalizarTexto } from '@/biblioteca/arquivos';

// O reconhecimento de voz escreve o mesmo nome de vários jeitos: Celo, Cello, Zelo, Selo.
// Esta forma aproximada do som faz todos virarem a mesma coisa.
export function aproximarSom(palavra) {
  return normalizarTexto(palavra)
    .replace(/y/g, 'i')
    .replace(/w/g, 'v')
    .replace(/c(?=[ei])/g, 's')
    .replace(/[kq]/g, 'c')
    .replace(/z/g, 's')
    .replace(/h/g, '')
    .replace(/u$/, 'o')
    .replace(/(.)\1+/g, '$1');
}

// Palavras que deixam claro que alguém está sendo chamado.
const CHAMADAS_CLARAS = ['ok', 'oi', 'ola', 'alo', 'ei', 'hei', 'hey', 'fala'].map(aproximarSom);

// "Ei" costuma ser ouvido só como uma vogal.
const VOGAIS_NO_LUGAR_DE_EI = ['e', 'a', 'o', 'ai'].map(aproximarSom);

// Quantos sons do começo precisam bater para um nome parecido valer. Com um nome curto
// como Celo, sem isso "ok, cedo" e "oi, seu João" também acordariam o assistente.
const SONS_INICIAIS = 3;

function dividirEmPalavras(frase) {
  return Array.from(frase.matchAll(/[\p{L}\p{N}]+/gu), (trecho) => ({
    escrita: normalizarTexto(trecho[0]),
    som: aproximarSom(trecho[0]),
    fim: trecho.index + trecho[0].length,
  }));
}

// Indica se as palavras diferem por no máximo uma letra trocada, a mais ou a menos.
function saoQuaseIguais(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1;
  if (i === a.length && i === b.length) return true;
  return (
    a.slice(i + 1) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || a.slice(i) === b.slice(i + 1)
  );
}

function soaComo(som, nome) {
  return som.slice(0, SONS_INICIAIS) === nome.slice(0, SONS_INICIAIS) && saoQuaseIguais(som, nome);
}

// Procura a palavra de ativação na frase. Devolve o que foi dito depois dela
// ('' se nada) ou null se o assistente não foi chamado.
export function extrairComando(frase, palavraAtivacao) {
  const [chamadaPedida, nome] = [undefined, ...dividirEmPalavras(palavraAtivacao)].slice(-2);
  if (!nome) return null;

  const claras = chamadaPedida ? [...CHAMADAS_CLARAS, chamadaPedida.som] : CHAMADAS_CLARAS;
  const vogais = chamadaPedida?.som === 'ei' ? VOGAIS_NO_LUGAR_DE_EI : [];
  const palavras = dividirEmPalavras(frase);

  const posicao = palavras.findIndex((palavra, i) => {
    const anterior = palavras[i - 1]?.som;
    if (claras.includes(anterior)) return soaComo(palavra.som, nome.som);
    // Sem uma chamada clara, "o selo da carta" soaria igual ao nome: só vale a escrita exata.
    return palavra.escrita === nome.escrita && (i === 0 || vogais.includes(anterior));
  });
  if (posicao === -1) return null;

  return frase.slice(palavras[posicao].fim).replace(/^[\s\p{P}]+/u, '').trim();
}
