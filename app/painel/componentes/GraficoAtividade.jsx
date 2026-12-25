'use client';

import { useMemo, useState } from 'react';
import { ChartColumn, Table } from 'lucide-react';
import { SEMANAS_NO_GRAFICO, agruparPorSemana, calcularMarcas } from '../semanas';
import { TIPOS_DE_ATIVIDADE } from '../tiposDeAtividade';

const formatarDia = (data) => data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const formatarPeriodo = ({ inicio, fim }) => `${formatarDia(inicio)} a ${formatarDia(fim)}`;

function listarTipos({ porTipo }) {
  return Object.entries(TIPOS_DE_ATIVIDADE)
    .filter(([tipo]) => porTipo[tipo])
    .map(([tipo, { singular, plural }]) => `${porTipo[tipo]} ${porTipo[tipo] === 1 ? singular : plural}`);
}

function Detalhe({ semana, posicao }) {
  // Nas pontas o cartão encosta na borda do gráfico em vez de sair dele.
  const alinhamento = posicao < 3 ? 'left-0' : posicao > SEMANAS_NO_GRAFICO - 4 ? 'right-0' : 'left-1/2 -translate-x-1/2';
  return (
    <div
      className={`cartao pointer-events-none absolute bottom-full z-10 mb-1 w-max max-w-56 px-3 py-2 text-left ${alinhamento}`}
      style={{ boxShadow: 'var(--sombra-flutuante)' }}
    >
      <p className="text-sm font-semibold text-texto">
        {semana.total} {semana.total === 1 ? 'item' : 'itens'}
      </p>
      <p className="text-xs text-texto-fraco">{formatarPeriodo(semana)}</p>
      {listarTipos(semana).map((texto) => (
        <p key={texto} className="text-xs text-texto-suave">
          {texto}
        </p>
      ))}
    </div>
  );
}

function Colunas({ semanas }) {
  const [ativa, definirAtiva] = useState(null);
  const marcas = calcularMarcas(Math.max(...semanas.map(({ total }) => total)));
  const topo = marcas.at(-1);

  return (
    <div className="grid grid-cols-[auto_1fr] gap-x-2 pt-2">
      <div className="relative h-44 w-6 text-right" aria-hidden="true">
        {marcas.map((marca) => (
          <span
            key={marca}
            className="absolute right-0 translate-y-1/2 text-[0.6875rem] text-texto-fraco tabular-nums"
            style={{ bottom: `${(marca / topo) * 100}%` }}
          >
            {marca}
          </span>
        ))}
      </div>

      <div className="relative h-44">
        {marcas.map((marca) => (
          <div
            key={marca}
            className={`absolute inset-x-0 border-t ${marca === 0 ? 'border-borda-forte' : 'border-borda'}`}
            style={{ bottom: `${(marca / topo) * 100}%` }}
          />
        ))}
        <ul className="absolute inset-0 flex">
          {semanas.map((semana, i) => (
            <li
              key={semana.inicio.getTime()}
              tabIndex={0}
              aria-label={`Semana de ${formatarPeriodo(semana)}: ${semana.total} ${semana.total === 1 ? 'item' : 'itens'}. ${listarTipos(semana).join(', ')}`}
              className="flex h-full flex-1 items-end justify-center"
              onPointerEnter={() => definirAtiva(i)}
              onPointerLeave={() => definirAtiva(null)}
              onFocus={() => definirAtiva(i)}
              onBlur={() => definirAtiva(null)}
            >
              <div className="relative flex w-3/5 max-w-6 justify-center" style={{ height: `${(semana.total / topo) * 100}%` }}>
                <div className={`w-full rounded-t-[4px] ${ativa === i ? 'bg-destaque-forte' : 'bg-destaque'}`} />
                {ativa === i && <Detalhe semana={semana} posicao={i} />}
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div />
      <div className="mt-1.5 flex" aria-hidden="true">
        {semanas.map((semana, i) => (
          <span key={semana.inicio.getTime()} className="flex-1 text-center text-[0.6875rem] whitespace-nowrap text-texto-fraco tabular-nums">
            {/* Uma data a cada três semanas; a última é sempre a atual. */}
            {(SEMANAS_NO_GRAFICO - 1 - i) % 3 === 0 && <span className="-mx-4">{formatarDia(semana.inicio)}</span>}
          </span>
        ))}
      </div>
    </div>
  );
}

function Tabela({ semanas }) {
  return (
    <table className="w-full text-sm">
      <thead className="text-left text-xs text-texto-fraco">
        <tr>
          <th scope="col" className="py-1.5 font-medium">Semana</th>
          <th scope="col" className="py-1.5 font-medium">O que foi criado</th>
          <th scope="col" className="py-1.5 text-right font-medium">Total</th>
        </tr>
      </thead>
      <tbody>
        {semanas.toReversed().map((semana) => (
          <tr key={semana.inicio.getTime()} className="border-t border-borda">
            <td className="py-1.5 pr-3 whitespace-nowrap tabular-nums">{formatarPeriodo(semana)}</td>
            <td className="py-1.5 pr-3 text-texto-fraco">{listarTipos(semana).join(', ') || 'nada'}</td>
            <td className="py-1.5 text-right text-texto tabular-nums">{semana.total}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// Quantos itens foram criados por semana, somando todos os módulos.
export default function GraficoAtividade({ movimento }) {
  const [emTabela, definirEmTabela] = useState(false);
  const semanas = useMemo(() => agruparPorSemana(movimento, new Date()), [movimento]);
  const semMovimento = semanas.every(({ total }) => total === 0);

  return (
    <section className="cartao">
      <header className="cartao-cabecalho">
        <div className="min-w-0 flex-1">
          <h2 className="titulo-cartao">Atividade por semana</h2>
          <p className="texto-apoio">Itens criados em todos os módulos nas últimas {SEMANAS_NO_GRAFICO} semanas</p>
        </div>
        {!semMovimento && (
          <button
            type="button"
            className="botao-icone"
            aria-label={emTabela ? 'Ver como gráfico' : 'Ver como tabela'}
            title={emTabela ? 'Ver como gráfico' : 'Ver como tabela'}
            onClick={() => definirEmTabela(!emTabela)}
          >
            {emTabela ? <ChartColumn className="size-4" aria-hidden="true" /> : <Table className="size-4" aria-hidden="true" />}
          </button>
        )}
      </header>
      <div className="cartao-corpo">
        {semMovimento && <p className="text-sm text-texto-fraco">Nada foi criado nas últimas {SEMANAS_NO_GRAFICO} semanas.</p>}
        {!semMovimento && (emTabela ? <Tabela semanas={semanas} /> : <Colunas semanas={semanas} />)}
      </div>
    </section>
  );
}
