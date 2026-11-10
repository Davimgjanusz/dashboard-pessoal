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

// Dois botões em grupo: Claro e Escuro.
export function SeletorTema() {
  const { temaEfetivo, definirTema } = useTema();

  return (
    <div role="group" aria-label="Tema da interface" className="inline-flex rounded-xl border border-slate-800 bg-slate-900 p-1">
      {OPCOES_TEMA.map(({ valor, rotulo, Icone }) => {
        const ativa = temaEfetivo === valor;
        return (
          <button
            key={valor}
            type="button"
            aria-pressed={ativa}
            aria-label={`Tema ${rotulo.toLowerCase()}`}
            onClick={() => definirTema(valor)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
              ativa ? 'bg-indigo-500 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Icone className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{rotulo}</span>
          </button>
        );
      })}
    </div>
  );
}
