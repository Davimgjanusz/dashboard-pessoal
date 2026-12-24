'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

const CHAVE_ARMAZENAMENTO = 'dashboard-tema';
const TEMA_PADRAO = 'claro';
const OPCOES_TEMA = [
  { valor: 'claro', rotulo: 'Claro', Icone: Sun },
  { valor: 'escuro', rotulo: 'Escuro', Icone: Moon },
];

const ContextoTema = createContext(null);

// Guarda a escolha de tema (claro ou escuro) e aplica no <html>.
// A escolha fica no navegador deste computador: é só uma conveniência de exibição.
export function ProvedorTema({ children }) {
  const [tema, definirTemaInterno] = useState(TEMA_PADRAO);

  useEffect(() => {
    try {
      const salvo = localStorage.getItem(CHAVE_ARMAZENAMENTO);
      if (salvo === 'claro' || salvo === 'escuro') definirTemaInterno(salvo);
    } catch {
      // Sem acesso ao armazenamento local (navegação privada, por exemplo), usa o padrão.
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = tema;
  }, [tema]);

  const definirTema = useCallback((valor) => {
    definirTemaInterno(valor);
    try {
      localStorage.setItem(CHAVE_ARMAZENAMENTO, valor);
    } catch {
      // Se não for possível salvar, a escolha vale só para esta visita.
    }
  }, []);

  const valor = useMemo(() => ({ temaEfetivo: tema, definirTema }), [tema, definirTema]);

  return <ContextoTema.Provider value={valor}>{children}</ContextoTema.Provider>;
}

export function useTema() {
  const contexto = useContext(ContextoTema);
  if (!contexto) throw new Error('useTema precisa estar dentro de ProvedorTema.');
  return contexto;
}

export function SeletorTema() {
  const { temaEfetivo, definirTema } = useTema();

  return (
    <div role="group" aria-label="Tema da interface" className="flex gap-1">
      {OPCOES_TEMA.map(({ valor, rotulo, Icone }) => {
        const ativo = temaEfetivo === valor;
        return (
          <button
            key={valor}
            type="button"
            aria-pressed={ativo}
            aria-label={`Tema ${rotulo.toLowerCase()}`}
            onClick={() => definirTema(valor)}
            className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 text-xs font-medium transition-colors ${
              ativo
                ? 'border-destaque bg-destaque-suave text-texto'
                : 'border-borda text-texto-fraco hover:bg-superficie-2 hover:text-texto'
            }`}
          >
            <Icone className="size-3.5" aria-hidden="true" />
            {rotulo}
          </button>
        );
      })}
    </div>
  );
}
