'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Menu, X } from 'lucide-react';
import { ToastContainer } from 'react-toastify';
import MarcaGlifo from './MarcaGlifo';
import { ProvedorConfirmacao } from './ProvedorConfirmacao';
import { ProvedorTema, SeletorTema, useTema } from './ProvedorTema';
import { DESCRICAO_APLICATIVO, MODULOS, NOME_APLICATIVO } from './modulos';

// Moldura de todas as páginas: barra lateral com os módulos, cabeçalho e avisos.
export default function LayoutApp({ titulo, subtitulo, acoes, children }) {
  return (
    <ProvedorTema>
      <ProvedorConfirmacao>
        <Moldura titulo={titulo} subtitulo={subtitulo} acoes={acoes}>
          {children}
        </Moldura>
      </ProvedorConfirmacao>
    </ProvedorTema>
  );
}

function Marca() {
  return (
    <Link href="/" className="flex items-center gap-2.5 rounded-md px-1 py-1 hover:bg-superficie-2">
      <MarcaGlifo className="size-7 shrink-0 text-destaque" />
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-sm font-semibold text-texto">{NOME_APLICATIVO}</span>
        <span className="meta block truncate">{DESCRICAO_APLICATIVO}</span>
      </span>
    </Link>
  );
}

function ItemNavegacao({ href, rotulo, Icone, ativo, aoNavegar }) {
  return (
    <Link
      href={href}
      onClick={aoNavegar}
      aria-current={ativo ? 'page' : undefined}
      className={`linha linha-clicavel ${ativo ? 'linha-ativa' : ''}`}
    >
      <Icone className={`size-4 shrink-0 ${ativo ? 'text-destaque' : 'text-texto-fraco'}`} aria-hidden="true" />
      <span className="truncate">{rotulo}</span>
    </Link>
  );
}

function ConteudoBarraLateral({ aoNavegar }) {
  const caminho = usePathname();

  return (
    <div className="flex h-full flex-col gap-5 px-3 py-4">
      <Marca />

      <nav aria-label="Módulos" className="min-h-0 flex-1 overflow-y-auto">
        <ItemNavegacao
          href="/"
          rotulo="Painel central"
          Icone={LayoutDashboard}
          ativo={caminho === '/'}
          aoNavegar={aoNavegar}
        />

        <p className="mt-4 mb-1.5 px-2 font-mono text-[0.6875rem] tracking-wider text-texto-fraco uppercase">Módulos</p>
        <ul className="space-y-0.5">
          {MODULOS.map((modulo) => (
            <li key={modulo.href}>
              <ItemNavegacao {...modulo} ativo={caminho.startsWith(modulo.href)} aoNavegar={aoNavegar} />
            </li>
          ))}
        </ul>
      </nav>

      <div className="space-y-2 border-t border-borda pt-3">
        <p className="px-2 font-mono text-[0.6875rem] tracking-wider text-texto-fraco uppercase">Tema</p>
        <SeletorTema />
        <p className="px-2 text-[0.6875rem] leading-snug text-texto-fraco">
          Uso local. Os dados ficam no seu Supabase; os de finanças, só neste computador.
        </p>
      </div>
    </div>
  );
}

function Moldura({ titulo, subtitulo, acoes, children }) {
  const { temaEfetivo } = useTema();
  const [menuAberto, definirMenuAberto] = useState(false);
  const caminho = usePathname();

  useEffect(() => {
    definirMenuAberto(false);
  }, [caminho]);

  useEffect(() => {
    if (!menuAberto) return undefined;
    function aoPressionar(evento) {
      if (evento.key === 'Escape') definirMenuAberto(false);
    }
    window.addEventListener('keydown', aoPressionar);
    return () => window.removeEventListener('keydown', aoPressionar);
  }, [menuAberto]);

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-56 shrink-0 border-r border-borda bg-superficie lg:block">
        <ConteudoBarraLateral />
      </aside>

      {menuAberto && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Fechar menu"
            className="absolute inset-0 w-full cursor-default bg-black/45"
            onClick={() => definirMenuAberto(false)}
          />
          <div
            className="absolute inset-y-0 left-0 w-60 max-w-[82vw] border-r border-borda bg-superficie"
            style={{ boxShadow: 'var(--sombra-flutuante)' }}
          >
            <ConteudoBarraLateral aoNavegar={() => definirMenuAberto(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-30 flex items-center gap-2 border-b border-borda bg-superficie px-3 py-2 lg:hidden">
          <button
            type="button"
            className="botao-icone"
            aria-label="Abrir menu de módulos"
            aria-expanded={menuAberto}
            onClick={() => definirMenuAberto(true)}
          >
            {menuAberto ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
          </button>
          <span className="truncate text-sm font-semibold text-texto">{titulo}</span>
        </div>

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[84rem]">
            <header className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-borda pb-4">
              <div className="min-w-0">
                <h1>{titulo}</h1>
                {subtitulo && <p className="mt-1 text-sm text-texto-fraco">{subtitulo}</p>}
              </div>
              {acoes}
            </header>

            {children}
          </div>
        </main>
      </div>

      <ToastContainer
        position="bottom-right"
        theme={temaEfetivo === 'escuro' ? 'dark' : 'light'}
        autoClose={4000}
        hideProgressBar
      />
    </div>
  );
}
