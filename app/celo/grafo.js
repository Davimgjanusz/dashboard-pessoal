// Geometria do grafo do segundo cérebro: quem se liga a quem, onde cada nota fica
// e por onde passam as linhas. Só contas, sem nada de tela.
import { normalizarTexto } from '@/biblioteca/arquivos';
import { AREAS, obterArea } from './constantes';

// Espaço que uma nota ocupa ao lado e acima de outra: o rótulo é largo e baixo.
const ESPACO_HORIZONTAL = 116;
const ESPACO_VERTICAL = 74;
const MARGEM_HORIZONTAL = 62;
const MARGEM_VERTICAL = 62;
const LETRAS_POR_LINHA = 16;

const ALTURA_MINIMA = 460;
const LARGURA_PARA_DOIS_ANEIS = 640;
const ESCALA_DO_ANEL_INTERNO = 0.55;

// Quanto a linha entre duas notas é puxada na direção do núcleo.
const CURVATURA = 0.35;

export function idsLigados(ligacoes, notaId) {
  return ligacoes.filter((par) => par.includes(notaId)).map(([a, b]) => (a === notaId ? b : a));
}

// Texto só com palavras, cercado de espaços, para procurar um título inteiro dentro de outro.
const comoPalavras = (texto) => ` ${normalizarTexto(texto).replace(/[^a-z0-9]+/g, ' ').trim()} `;

// Junta as ligações feitas à mão ou pelo Celo com as que dá para deduzir: uma nota
// que cita o título de outra, e as notas da mesma área em sequência.
export function calcularArestas(notas, ligacoes) {
  const existentes = new Set(notas.map(({ id }) => id));
  const pares = new Map();
  function ligar(a, b) {
    if (a === b || !existentes.has(a) || !existentes.has(b)) return;
    const par = a < b ? [a, b] : [b, a];
    pares.set(par.join('-'), par);
  }

  ligacoes.forEach(([a, b]) => ligar(a, b));

  const textos = notas.map(({ id, titulo, conteudo }) => ({
    id,
    titulo: comoPalavras(titulo),
    conteudo: comoPalavras(conteudo),
  }));
  for (const citada of textos) {
    if (citada.titulo.trim().length < 4) continue;
    for (const { id, conteudo } of textos) {
      if (conteudo.includes(citada.titulo)) ligar(id, citada.id);
    }
  }

  for (const { valor } of AREAS) {
    const daArea = notas.filter(({ area }) => area === valor);
    daArea.slice(1).forEach((nota, i) => ligar(daArea[i].id, nota.id));
  }
  return [...pares.values()];
}

// Quebra o título em até duas linhas que cabem embaixo da nota.
export function quebrarRotulo(titulo) {
  const linhas = [''];
  for (const palavra of titulo.split(/\s+/)) {
    const junto = `${linhas.at(-1)} ${palavra}`.trim();
    if (junto.length <= LETRAS_POR_LINHA || linhas.at(-1) === '') linhas[linhas.length - 1] = junto;
    else linhas.push(palavra);
  }
  const [primeira, segunda] = linhas;
  const cortar = (linha, continua) =>
    linha.length > LETRAS_POR_LINHA || continua ? `${linha.slice(0, LETRAS_POR_LINHA - 1)}…` : linha;
  return segunda ? [cortar(primeira), cortar(segunda, linhas.length > 2)] : [cortar(primeira)];
}

// Mede uma elipse em "vagas": uma vaga é o espaço de uma nota, contado conforme a direção.
function medirElipse(raioX, raioY) {
  const AMOSTRAS = 360;
  const pontoNoAngulo = (i) => {
    const angulo = (i / AMOSTRAS) * 2 * Math.PI - Math.PI / 2;
    return { x: raioX * Math.cos(angulo), y: raioY * Math.sin(angulo) };
  };

  const acumulado = [0];
  for (let i = 1; i <= AMOSTRAS; i += 1) {
    const a = pontoNoAngulo(i - 1);
    const b = pontoNoAngulo(i);
    acumulado.push(
      acumulado[i - 1] + Math.hypot((b.x - a.x) / ESPACO_HORIZONTAL, (b.y - a.y) / ESPACO_VERTICAL),
    );
  }
  const total = acumulado[AMOSTRAS];
  return {
    vagas: Math.max(1, Math.floor(total)),
    pontoNaFracao: (fracao) => pontoNoAngulo(acumulado.findIndex((valor) => valor >= fracao * total)),
  };
}

// Distribui as notas em um ou dois anéis em volta do núcleo. Quando não cabem, o grafo cresce para baixo.
export function posicionarNotas(quantidade, largura) {
  const raioX = Math.max(80, largura / 2 - MARGEM_HORIZONTAL);
  let altura = ALTURA_MINIMA;
  let externo;
  let interno;
  for (;;) {
    const raioY = altura / 2 - MARGEM_VERTICAL;
    externo = medirElipse(raioX, raioY);
    interno =
      largura >= LARGURA_PARA_DOIS_ANEIS
        ? medirElipse(raioX * ESCALA_DO_ANEL_INTERNO, raioY * ESCALA_DO_ANEL_INTERNO)
        : null;
    if (quantidade <= externo.vagas + (interno?.vagas ?? 0)) break;
    altura += 60;
  }

  const noInterno =
    quantidade <= externo.vagas
      ? 0
      : Math.max(
          quantidade - externo.vagas,
          Math.floor((quantidade * interno.vagas) / (externo.vagas + interno.vagas)),
        );

  // Um pouco acima do meio, porque os rótulos ficam embaixo das notas.
  const centro = { x: largura / 2, y: altura / 2 - 14 };
  const contagem = { externo: 0, interno: 0 };
  const posicoes = Array.from({ length: quantidade }, (_, i) => {
    // As vagas de dentro são espalhadas pela sequência, para uma área ocupar a mesma direção nos dois anéis.
    const dentro = Math.floor(((i + 1) * noInterno) / quantidade) > Math.floor((i * noInterno) / quantidade);
    const [anel, nome, total] = dentro
      ? [interno, 'interno', noInterno]
      : [externo, 'externo', quantidade - noInterno];
    const { x, y } = anel.pontoNaFracao(contagem[nome] / total);
    contagem[nome] += 1;
    return { x: centro.x + x, y: centro.y + y };
  });
  return { altura, centro, posicoes };
}

function criarCurva(a, b, centro) {
  const meio = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  return {
    a,
    b,
    c: { x: meio.x + (centro.x - meio.x) * CURVATURA, y: meio.y + (centro.y - meio.y) * CURVATURA },
  };
}

// Posição na curva de Bézier quadrática, com t de 0 a 1.
export function pontoNaCurva({ a, b, c }, t) {
  const peso = (eixo) => (1 - t) ** 2 * a[eixo] + 2 * (1 - t) * t * c[eixo] + t ** 2 * b[eixo];
  return { x: peso('x'), y: peso('y') };
}

export function caminhoDaCurva({ a, b, c }) {
  return `M${a.x} ${a.y}Q${c.x} ${c.y} ${b.x} ${b.y}`;
}

export function montarGrafo(notas, ligacoes, largura) {
  const ordemDasAreas = AREAS.map(({ valor }) => valor);
  const ordenadas = notas.toSorted(
    (a, b) => ordemDasAreas.indexOf(a.area) - ordemDasAreas.indexOf(b.area) || a.id - b.id,
  );
  const pares = calcularArestas(ordenadas, ligacoes);
  const { altura, centro, posicoes } = posicionarNotas(ordenadas.length, largura);

  const nos = ordenadas.map((nota, i) => {
    const vizinhas = idsLigados(pares, nota.id);
    return {
      nota,
      area: obterArea(nota.area),
      ...posicoes[i],
      vizinhas: new Set(vizinhas),
      raio: 9 + Math.min(10, vizinhas.length * 1.4),
    };
  });
  const noPorId = new Map(nos.map((no) => [no.nota.id, no]));

  return {
    largura,
    altura,
    centro,
    nos,
    arestas: pares.map(([a, b]) => ({ a, b, curva: criarCurva(noPorId.get(a), noPorId.get(b), centro) })),
    raios: nos.map((no) => ({ id: no.nota.id, cor: no.area.cor, curva: criarCurva(centro, no, centro) })),
  };
}
