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

// Barra com "Anterior", "Próxima" e o intervalo mostrado (ex.: 1–5 de 12).
export default function Paginacao({ nomeLista, paginaAtual, totalPaginas, inicio, total, tamanho = TAMANHO_PAGINA, irPara }) {
  if (total === 0) return null;

  const primeiro = inicio + 1;
  const ultimo = Math.min(inicio + tamanho, total);

  return (
    <nav aria-label={`Paginação de ${nomeLista}`} className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-500">
      <span aria-live="polite">
        {primeiro}–{ultimo} de {total}
      </span>
      {totalPaginas > 1 && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={`Página anterior de ${nomeLista}`}
            disabled={paginaAtual === 1}
            onClick={() => irPara(paginaAtual - 1)}
            className="botao-perigo p-1.5"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          <span className="min-w-14 text-center text-slate-400">
            {paginaAtual} / {totalPaginas}
          </span>
          <button
            type="button"
            aria-label={`Próxima página de ${nomeLista}`}
            disabled={paginaAtual === totalPaginas}
            onClick={() => irPara(paginaAtual + 1)}
            className="botao-perigo p-1.5"
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </nav>
  );
}
