'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';

const ContextoConfirmacao = createContext(null);

// Mostra um pop-up de confirmação e devolve uma Promise que resolve com true ou false.
// Uso: const confirmou = await confirmar({ titulo, mensagem, textoConfirmar, perigoso });
export function ProvedorConfirmacao({ children }) {
  const [pendente, definirPendente] = useState(null);

  const confirmar = useCallback(
    (opcoes) =>
      new Promise((resolver) => {
        definirPendente({ ...opcoes, resolver });
      }),
    [],
  );

  const responder = useCallback(
    (valor) => {
      definirPendente((atual) => {
        atual?.resolver(valor);
        return null;
      });
    },
    [],
  );

  // Esc fecha o pop-up como "cancelar".
  useEffect(() => {
    if (!pendente) return undefined;

    function aoPressionarTecla(evento) {
      if (evento.key === 'Escape') responder(false);
    }
    window.addEventListener('keydown', aoPressionarTecla);
    return () => window.removeEventListener('keydown', aoPressionarTecla);
  }, [pendente, responder]);

  return (
    <ContextoConfirmacao.Provider value={confirmar}>
      {children}

      {pendente && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-confirmacao"
            aria-describedby="mensagem-confirmacao"
            className="cartao w-full max-w-md space-y-4 p-6 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              {pendente.perigoso && (
                <AlertTriangle className="mt-0.5 size-5 shrink-0 text-red-400" aria-hidden="true" />
              )}
              <div className="min-w-0 space-y-1">
                <h2 id="titulo-confirmacao" className="text-base font-semibold text-slate-50">
                  {pendente.titulo}
                </h2>
                <p id="mensagem-confirmacao" className="text-sm wrap-anywhere whitespace-pre-line text-slate-400">
                  {pendente.mensagem}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" className="botao-secundario" autoFocus onClick={() => responder(false)}>
                Cancelar
              </button>
              <button
                type="button"
                className={
                  pendente.perigoso
                    ? 'inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-red-500 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400'
                    : 'botao-primario'
                }
                onClick={() => responder(true)}
              >
                {pendente.textoConfirmar ?? 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ContextoConfirmacao.Provider>
  );
}

export function useConfirmacao() {
  const confirmar = useContext(ContextoConfirmacao);
  if (!confirmar) {
    throw new Error('useConfirmacao precisa estar dentro de ProvedorConfirmacao.');
  }
  return confirmar;
}
