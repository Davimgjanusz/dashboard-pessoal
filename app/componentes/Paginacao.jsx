'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export const TAMANHO_PAGINA = 5;

// Controla a página atual de uma lista. Quando a lista encolhe, a página é ajustada sozinha.
export function usePaginacao(itens, tamanho = TAMANHO_PAGINA) {
  const [pagina, definirPagina] = useState(1);
  const totalPaginas = Math.max(1, Math.ceil(itens.length / tamanho));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const inicio = (paginaAtual - 1) * tamanho;

  return {
    itensPagina: itens.slice(inicio, inicio + tamanho),
    paginaAtual,
    totalPaginas,
    inicio,
    total: itens.length,
    irPara: (numero) => definirPagina(Math.min(Math.max(1, numero), totalPaginas)),
  };
}

export default function Paginacao({ nomeLista, paginaAtual, totalPaginas, inicio, total, tamanho = TAMANHO_PAGINA, irPara }) {
  if (total === 0) return null;

  const primeiro = inicio + 1;
  const ultimo = Math.min(inicio + tamanho, total);

  return (
    <nav aria-label={`Paginação de ${nomeLista}`} className="flex items-center justify-between gap-2 border-t border-borda pt-2">
      <span className="meta" aria-live="polite">
        {primeiro}–{ultimo} de {total}
      </span>
      {totalPaginas > 1 && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={`Página anterior de ${nomeLista}`}
            disabled={paginaAtual === 1}
            onClick={() => irPara(paginaAtual - 1)}
            className="botao-icone"
          >
            <ChevronLeft className="size-3.5" aria-hidden="true" />
          </button>
          <span className="meta min-w-10 text-center">
            {paginaAtual}/{totalPaginas}
          </span>
          <button
            type="button"
            aria-label={`Próxima página de ${nomeLista}`}
            disabled={paginaAtual === totalPaginas}
            onClick={() => irPara(paginaAtual + 1)}
            className="botao-icone"
          >
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </nav>
  );
}
