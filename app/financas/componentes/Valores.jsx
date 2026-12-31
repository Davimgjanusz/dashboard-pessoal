'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { formatarDinheiro } from '../dinheiro';

const CHAVE = 'financas-ocultar-valores';
const ContextoValores = createContext(null);

// Deixa esconder os valores da tela, para abrir o módulo perto de outras pessoas.
export function ProvedorValores({ children }) {
  const [ocultos, definirOcultos] = useState(false);

  useEffect(() => {
    definirOcultos(localStorage.getItem(CHAVE) === 'sim');
  }, []);

  const alternar = useCallback(() => {
    definirOcultos((atual) => {
      localStorage.setItem(CHAVE, atual ? 'nao' : 'sim');
      return !atual;
    });
  }, []);

  const valor = useMemo(
    () => ({
      ocultos,
      alternar,
      // Um valor que o banco não informou vira um traço.
      dinheiro(centavos, opcoes) {
        if (centavos === null || centavos === undefined) return '—';
        return ocultos ? 'R$ ••••' : formatarDinheiro(centavos, opcoes);
      },
    }),
    [ocultos, alternar],
  );
  return <ContextoValores.Provider value={valor}>{children}</ContextoValores.Provider>;
}

export const useValores = () => useContext(ContextoValores);
