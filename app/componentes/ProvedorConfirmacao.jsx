'use client';

import { createContext, useCallback, useContext, useState } from 'react';
import Modal from './Modal';

const ContextoConfirmacao = createContext(null);

// Mostra uma confirmação e devolve uma Promise que resolve com true ou false.
// Uso: const confirmou = await confirmar({ titulo, mensagem, textoConfirmar, perigoso });
export function ProvedorConfirmacao({ children }) {
  const [pendente, definirPendente] = useState(null);

  const confirmar = useCallback(
    (opcoes) => new Promise((resolver) => definirPendente({ ...opcoes, resolver })),
    [],
  );

  const responder = useCallback((valor) => {
    definirPendente((atual) => {
      atual?.resolver(valor);
      return null;
    });
  }, []);

  return (
    <ContextoConfirmacao.Provider value={confirmar}>
      {children}

      {pendente && (
        <Modal
          titulo={pendente.titulo}
          descricao={pendente.mensagem}
          tamanho="pequeno"
          aoFechar={() => responder(false)}
          rodape={
            <>
              <button type="button" className="botao-secundario" autoFocus onClick={() => responder(false)}>
                Cancelar
              </button>
              <button
                type="button"
                className={pendente.perigoso ? 'botao-destrutivo' : 'botao-primario'}
                onClick={() => responder(true)}
              >
                {pendente.textoConfirmar ?? 'Confirmar'}
              </button>
            </>
          }
        />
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
