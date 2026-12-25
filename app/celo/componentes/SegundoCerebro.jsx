'use client';

import { useState } from 'react';
import { Brain, Check, List, Plus, RefreshCw, Share2 } from 'lucide-react';
import { AREAS, AVISO_DE_PRIVACIDADE, NOME_ASSISTENTE } from '../constantes';
import GrafoNeural from './GrafoNeural';

const VISOES = [
  { valor: 'grafo', rotulo: 'Grafo', Icone: Share2 },
  { valor: 'lista', rotulo: 'Lista', Icone: List },
];

function contar(quantidade, singular, plural) {
  return `${quantidade} ${quantidade === 1 ? singular : plural}`;
}

function PontoDaArea({ cor }) {
  return <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: cor }} aria-hidden="true" />;
}

function ListaDeNotas({ notas, areas, aoAbrirNota }) {
  return (
    <div className="grid gap-x-8 gap-y-6 px-4 py-5 sm:grid-cols-2 sm:px-6 xl:grid-cols-3">
      {areas.map(({ valor, rotulo, cor }) => (
        <section key={valor}>
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <PontoDaArea cor={cor} />
            {rotulo}
          </h3>
          <ul className="mt-1.5">
            {notas
              .filter((nota) => nota.area === valor)
              .map((nota) => (
                <li key={nota.id}>
                  <button type="button" className="linha linha-clicavel -mx-2.5 block" onClick={() => aoAbrirNota(nota)}>
                    <span className="block truncate font-medium text-texto">{nota.titulo}</span>
                    <span className="line-clamp-2 text-[0.8125rem] leading-snug text-texto-fraco">
                      {nota.conteudo || 'Sem conteúdo.'}
                    </span>
                  </button>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

// O que o Celo sabe sobre a pessoa, como grafo ou como lista.
export default function SegundoCerebro({
  notas,
  ligacoes,
  idsNovos,
  recarregando,
  aoRecarregar,
  aoCriarNota,
  aoAbrirNota,
  aoPedirEntrevista,
}) {
  const [visao, definirVisao] = useState('grafo');
  const areas = AREAS.filter(({ valor }) => notas.some((nota) => nota.area === valor));

  return (
    <>
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-borda px-4 py-3 sm:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <Brain className="size-5 shrink-0 text-[#c4b5fd]" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="titulo-cartao">Segundo cérebro</h2>
            <p className="texto-apoio">O que o {NOME_ASSISTENTE} sabe sobre você</p>
          </div>
        </div>

        <p className="meta">
          {contar(notas.length, 'nota', 'notas')} · {contar(areas.length, 'área', 'áreas')}
        </p>

        <div className="flex items-center gap-1">
          <div role="group" aria-label="Forma de ver as notas" className="mr-1 flex gap-1">
            {VISOES.map(({ valor, rotulo, Icone }) => (
              <button
                key={valor}
                type="button"
                aria-pressed={visao === valor}
                className={`chip ${visao === valor ? 'chip-ativo' : ''}`}
                onClick={() => definirVisao(valor)}
              >
                <Icone className="size-3.5" aria-hidden="true" />
                {rotulo}
              </button>
            ))}
          </div>
          <button type="button" className="botao-icone" aria-label="Nova nota" title="Nova nota" onClick={aoCriarNota}>
            <Plus className="size-4.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="botao-icone"
            aria-label="Recarregar as notas"
            title="Recarregar"
            disabled={recarregando}
            onClick={aoRecarregar}
          >
            <RefreshCw className={`size-4 ${recarregando ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>
        </div>
      </header>

      {visao === 'grafo' && (
        <GrafoNeural notas={notas} ligacoes={ligacoes} idsNovos={idsNovos} aoAbrirNota={aoAbrirNota} />
      )}
      {visao === 'lista' && notas.length > 0 && <ListaDeNotas notas={notas} areas={areas} aoAbrirNota={aoAbrirNota} />}

      {notas.length === 0 && (
        <div className="flex flex-col items-center gap-3 px-4 pb-6 text-center">
          <p className="max-w-md text-sm text-texto-suave">
            Ainda não há notas. Deixe o {NOME_ASSISTENTE} entrevistar você, uma pergunta por vez, ou crie a primeira à mão.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" className="botao-primario" onClick={aoPedirEntrevista}>
              Começar a entrevista
            </button>
            <button type="button" className="botao-secundario" onClick={aoCriarNota}>
              Criar nota
            </button>
          </div>
          <p className="texto-apoio max-w-md">{AVISO_DE_PRIVACIDADE}</p>
        </div>
      )}

      <footer className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-borda px-4 py-3 sm:px-6">
        <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
          {areas.map(({ valor, rotulo, cor }) => (
            <li key={valor} className="flex items-center gap-1.5 text-xs text-texto-suave">
              <PontoDaArea cor={cor} />
              {rotulo}
            </li>
          ))}
        </ul>
        <p className="flex items-center gap-1.5 text-xs text-sucesso">
          <Check className="size-3.5" aria-hidden="true" />
          contexto injetado em todos os comandos do {NOME_ASSISTENTE}
        </p>
      </footer>
    </>
  );
}
