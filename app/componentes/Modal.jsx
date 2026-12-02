'use client';

import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

const LARGURAS = {
  pequeno: 'max-w-sm',
  medio: 'max-w-md',
  grande: 'max-w-2xl',
};

// Janela sobreposta com proporções fixas: cabeçalho e rodapé presos,
// rolagem só no corpo. Fecha no Esc e ao clicar fora.
export default function Modal({ titulo, descricao, tamanho = 'medio', aoFechar, rodape, children }) {
  const referenciaCaixa = useRef(null);

  useEffect(() => {
    function aoPressionar(evento) {
      if (evento.key === 'Escape') aoFechar();
    }
    window.addEventListener('keydown', aoPressionar);

    // Impede a página de rolar atrás da janela.
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', aoPressionar);
      document.body.style.overflow = overflowAnterior;
    };
  }, [aoFechar]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Fechar"
        tabIndex={-1}
        className="absolute inset-0 w-full cursor-default bg-black/45"
        onClick={aoFechar}
      />

      <div
        ref={referenciaCaixa}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-modal"
        aria-describedby={descricao ? 'descricao-modal' : undefined}
        className={`cartao relative flex max-h-[85vh] w-full ${LARGURAS[tamanho]} flex-col`}
        style={{ boxShadow: 'var(--sombra-flutuante)' }}
      >
        <header className="flex items-start justify-between gap-3 border-b border-borda px-4 py-3">
          <div className="min-w-0">
            <h2 id="titulo-modal" className="text-sm font-semibold text-texto">
              {titulo}
            </h2>
            {descricao && (
              <p id="descricao-modal" className="mt-1 text-sm whitespace-pre-line text-texto-suave">
                {descricao}
              </p>
            )}
          </div>
          <button type="button" className="botao-icone -mt-1 -mr-1 shrink-0" aria-label="Fechar janela" onClick={aoFechar}>
            <X className="size-4" aria-hidden="true" />
          </button>
        </header>

        {children && <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">{children}</div>}

        {rodape && <footer className="flex justify-end gap-2 border-t border-borda px-4 py-3">{rodape}</footer>}
      </div>
    </div>
  );
}
