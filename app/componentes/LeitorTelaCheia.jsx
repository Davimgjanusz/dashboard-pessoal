'use client';

import { useEffect, useMemo, useRef } from 'react';
import { Minimize2, Pencil } from 'lucide-react';
import BotaoPdf from './BotaoPdf';
import VisualizadorRico from './VisualizadorRico';
import { conteudoJaTemOTitulo } from '@/biblioteca/impressao';

// Leitura em tela cheia: o documento vira uma folha centralizada, sem a
// interface do dashboard em volta. Fecha no Esc.
export default function LeitorTelaCheia({ titulo, subtitulo, conteudo, aoEditar, aoFechar }) {
  const botaoFechar = useRef(null);

  // Specs costumam começar com o próprio título dentro do texto: nesse caso a
  // folha não repete o título no alto.
  const repetiriaOTitulo = useMemo(() => conteudoJaTemOTitulo(conteudo, titulo), [conteudo, titulo]);

  useEffect(() => {
    function aoPressionar(evento) {
      if (evento.key === 'Escape') aoFechar();
    }
    window.addEventListener('keydown', aoPressionar);

    // Trava a rolagem do corpo e da raiz: se sobrar barra de rolagem atrás,
    // ela aparece como uma faixa na borda da tela cheia.
    const corpoAnterior = document.body.style.overflow;
    const raizAnterior = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    botaoFechar.current?.focus();

    return () => {
      window.removeEventListener('keydown', aoPressionar);
      document.body.style.overflow = corpoAnterior;
      document.documentElement.style.overflow = raizAnterior;
    };
  }, [aoFechar]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Leitura em tela cheia: ${titulo}`}
      className="fixed top-0 left-0 z-50 flex flex-col bg-fundo"
      style={{ width: '100vw', height: '100dvh' }}
    >
      <header className="flex items-center justify-between gap-3 border-b border-borda bg-superficie px-4 py-2.5">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold text-texto">{titulo}</h2>
          {subtitulo && <p className="meta mt-0.5 truncate">{subtitulo}</p>}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          <BotaoPdf titulo={titulo} conteudo={conteudo} subtitulo={subtitulo} />
          {aoEditar && (
            <button type="button" className="botao-secundario" onClick={aoEditar}>
              <Pencil className="size-3.5" aria-hidden="true" />
              Editar
            </button>
          )}
          <button type="button" className="botao-secundario" ref={botaoFechar} onClick={aoFechar}>
            <Minimize2 className="size-3.5" aria-hidden="true" />
            Sair da tela cheia
          </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6">
        <article className="folha-leitura">
          {!repetiriaOTitulo && (
            <>
              <h1 className="folha-titulo">{titulo}</h1>
              {subtitulo && <p className="folha-apoio">{subtitulo}</p>}
            </>
          )}
          <VisualizadorRico conteudo={conteudo} />
        </article>
      </div>
    </div>
  );
}
