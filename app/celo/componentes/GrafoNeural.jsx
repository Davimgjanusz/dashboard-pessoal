'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Brain } from 'lucide-react';
import { caminhoDaCurva, montarGrafo, pontoNaCurva, quebrarRotulo } from '../grafo';

const QUANTIDADE_DE_PULSOS = 12;

const sortear = (lista) => lista[Math.floor(Math.random() * lista.length)];

// Faz pontos de luz correrem pelas linhas. Mexe direto no SVG, sem passar pelo React,
// porque são dezenas de mudanças por segundo. Para quando o grafo sai da tela.
function animarPulsos(caixa, circulos, trilhas) {
  const pulsos = circulos.map(() => ({ trilha: sortear(trilhas), t: Math.random(), duracao: 1500 + Math.random() * 1700 }));
  let quadro = 0;
  let anterior = 0;

  function animar(agora) {
    const passou = Math.min(agora - anterior, 100);
    anterior = agora;
    pulsos.forEach((pulso, i) => {
      pulso.t += passou / pulso.duracao;
      if (pulso.t >= 1) {
        pulso.trilha = sortear(trilhas);
        pulso.t = 0;
      }
      const { x, y } = pontoNaCurva(pulso.trilha, pulso.t);
      circulos[i].setAttribute('transform', `translate(${x} ${y})`);
      circulos[i].setAttribute('opacity', Math.sin(Math.PI * pulso.t));
    });
    quadro = requestAnimationFrame(animar);
  }

  const observador = new IntersectionObserver(([{ isIntersecting: naTela }]) => {
    cancelAnimationFrame(quadro);
    if (!naTela) return;
    anterior = performance.now();
    quadro = requestAnimationFrame(animar);
  });
  observador.observe(caixa);
  return () => {
    observador.disconnect();
    cancelAnimationFrame(quadro);
  };
}

// Grafo do segundo cérebro: o núcleo no centro, uma bola por nota na cor da área e as
// ligações entre elas. Clicar em uma nota abre o editor.
export default function GrafoNeural({ notas, ligacoes, idsNovos, aoAbrirNota }) {
  const id = useId().replace(/\W/g, '');
  const caixa = useRef(null);
  const pulsos = useRef(null);
  const [largura, definirLargura] = useState(0);
  const [idEmFoco, definirIdEmFoco] = useState(null);

  useEffect(() => {
    const observador = new ResizeObserver(([{ contentRect }]) => definirLargura(Math.round(contentRect.width)));
    observador.observe(caixa.current);
    return () => observador.disconnect();
  }, []);

  const grafo = useMemo(() => (largura > 0 ? montarGrafo(notas, ligacoes, largura) : null), [notas, ligacoes, largura]);

  useEffect(() => {
    const trilhas = grafo ? [...grafo.arestas, ...grafo.raios].map(({ curva }) => curva) : [];
    const semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (trilhas.length === 0 || semMovimento) return undefined;
    return animarPulsos(caixa.current, Array.from(pulsos.current.children), trilhas);
  }, [grafo]);

  // Com uma nota em foco, só ela e as vizinhas ficam acesas.
  const noEmFoco = grafo?.nos.find(({ nota }) => nota.id === idEmFoco);
  const estaApagada = (notaId) => Boolean(noEmFoco) && notaId !== idEmFoco && !noEmFoco.vizinhas.has(notaId);

  return (
    <div ref={caixa} className="min-h-[28.75rem]">
      {grafo && (
        <svg
          width={grafo.largura}
          height={grafo.altura}
          viewBox={`0 0 ${grafo.largura} ${grafo.altura}`}
          role="group"
          aria-label="Grafo das notas"
          className="block"
        >
          <defs>
            <linearGradient id={`${id}-aresta`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={grafo.largura} y2={grafo.altura}>
              <stop offset="0" stopColor="#a855f7" />
              <stop offset="1" stopColor="#22d3ee" />
            </linearGradient>
            <radialGradient id={`${id}-nucleo`}>
              <stop offset="0" stopColor="#c4b5fd" />
              <stop offset="1" stopColor="#6d28d9" />
            </radialGradient>
            <filter id={`${id}-brilho`} x="-100%" y="-100%" width="300%" height="300%">
              <feGaussianBlur stdDeviation="14" />
            </filter>
          </defs>

          <g fill="none" strokeWidth="1">
            {grafo.raios.map(({ id: notaId, cor, curva }) => (
              <path
                key={notaId}
                d={caminhoDaCurva(curva)}
                stroke={cor}
                strokeOpacity={estaApagada(notaId) ? 0.06 : 0.28}
              />
            ))}
          </g>

          <g fill="none" stroke={`url(#${id}-aresta)`}>
            {grafo.arestas.map(({ a, b, curva }) => {
              const tocaOFoco = a === idEmFoco || b === idEmFoco;
              return (
                <path
                  key={`${a}-${b}`}
                  d={caminhoDaCurva(curva)}
                  className="grafo-aresta"
                  strokeWidth={tocaOFoco ? 2.2 : 1.4}
                  opacity={!noEmFoco ? 0.7 : tocaOFoco ? 1 : 0.12}
                />
              );
            })}
          </g>

          <g ref={pulsos} aria-hidden="true">
            {Array.from({ length: QUANTIDADE_DE_PULSOS }, (_, i) => (
              <g key={i} opacity="0">
                <circle r="6" fill="#ffffff" fillOpacity="0.16" />
                <circle r="2" fill="#ffffff" />
              </g>
            ))}
          </g>

          <g transform={`translate(${grafo.centro.x} ${grafo.centro.y})`} aria-hidden="true">
            <circle r="36" fill="#7c3aed" opacity="0.7" filter={`url(#${id}-brilho)`} />
            <g className="grafo-nucleo">
              <circle r="32" fill={`url(#${id}-nucleo)`} stroke="#ddd6fe" strokeOpacity="0.6" />
              <Brain x="-15" y="-15" width="30" height="30" color="#ffffff" strokeWidth={1.6} />
            </g>
          </g>

          {grafo.nos.map(({ nota, area, x, y, raio }) => (
            <g
              key={nota.id}
              transform={`translate(${x} ${y})`}
              role="button"
              tabIndex={0}
              aria-label={`Abrir a nota ${nota.titulo}, área ${area.rotulo}`}
              className={`grafo-no ${idsNovos.has(nota.id) ? 'grafo-no-novo' : ''}`}
              opacity={estaApagada(nota.id) ? 0.3 : 1}
              onClick={() => aoAbrirNota(nota)}
              onKeyDown={(evento) => {
                if (evento.key !== 'Enter' && evento.key !== ' ') return;
                evento.preventDefault();
                aoAbrirNota(nota);
              }}
              onPointerEnter={() => definirIdEmFoco(nota.id)}
              onPointerLeave={() => definirIdEmFoco(null)}
              onFocus={() => definirIdEmFoco(nota.id)}
              onBlur={() => definirIdEmFoco(null)}
            >
              <title>{`${nota.titulo} (${area.rotulo})${nota.conteudo ? `\n${nota.conteudo.slice(0, 160)}` : ''}`}</title>
              {/* Área de clique maior que a bola. */}
              <circle r={raio + 12} fill="transparent" />
              <circle r={raio + 5} fill="none" stroke={area.cor} strokeWidth="1.5" className="grafo-anel" />
              <circle r={raio} fill={area.cor} fillOpacity="0.92" className="grafo-bola" />
              <circle r={raio * 0.42} fill="#ffffff" fillOpacity="0.55" />
              <text y={raio + 20} textAnchor="middle" className="grafo-rotulo">
                {quebrarRotulo(nota.titulo).map((linha, i) => (
                  <tspan key={i} x="0" dy={i * 14}>
                    {linha}
                  </tspan>
                ))}
              </text>
            </g>
          ))}
        </svg>
      )}
    </div>
  );
}
