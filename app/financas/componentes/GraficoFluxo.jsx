'use client';

import { useState } from 'react';
import { ChartColumn, Table } from 'lucide-react';
import { calcularMarcas } from '../eixo';
import { mesCurto, nomeDoMes } from '../meses';
import { Cartao, Vazio } from './Blocos';
import { useValores } from './Valores';

// As duas séries usam a cor de destaque: coluna cheia para entradas, vazada para saídas.
const SERIES = [
  { campo: 'entradas', rotulo: 'Entradas', classe: 'bg-destaque' },
  { campo: 'gastos', rotulo: 'Saídas', classe: 'border border-destaque bg-destaque-suave' },
];

function Legenda() {
  return (
    <ul className="mb-2 flex gap-4 text-xs text-texto-suave">
      {SERIES.map(({ campo, rotulo, classe }) => (
        <li key={campo} className="flex items-center gap-1.5">
          <span className={`size-2.5 rounded-[2px] ${classe}`} aria-hidden="true" />
          {rotulo}
        </li>
      ))}
    </ul>
  );
}

function Detalhe({ mes, posicao, total }) {
  const { dinheiro } = useValores();
  const alinhamento = posicao === 0 ? 'left-0' : posicao === total - 1 ? 'right-0' : 'left-1/2 -translate-x-1/2';
  return (
    <div
      className={`cartao pointer-events-none absolute top-0 z-10 w-max px-3 py-2 text-left ${alinhamento}`}
      style={{ boxShadow: 'var(--sombra-flutuante)' }}
    >
      <p className="text-sm font-semibold text-texto">{nomeDoMes(mes.mes)}</p>
      {[...SERIES, { campo: 'sobra', rotulo: 'Sobra' }].map(({ campo, rotulo }) => (
        <p key={campo} className="flex justify-between gap-4 text-xs text-texto-suave">
          {rotulo}
          <span className="tabular-nums">{dinheiro(mes[campo])}</span>
        </p>
      ))}
    </div>
  );
}

function Colunas({ fluxo }) {
  const { dinheiro, ocultos } = useValores();
  const [ativo, definirAtivo] = useState(null);
  const marcas = calcularMarcas(Math.max(...fluxo.flatMap(({ entradas, gastos }) => [entradas, gastos])));
  const topo = marcas.at(-1);

  return (
    <>
      <Legenda />
      <div className="grid grid-cols-[auto_1fr] gap-x-2 pt-2">
        <div className="relative h-52 w-16 text-right" aria-hidden="true">
          {!ocultos &&
            marcas.map((marca) => (
              <span
                key={marca}
                className="absolute right-0 translate-y-1/2 text-[0.6875rem] whitespace-nowrap text-texto-fraco tabular-nums"
                style={{ bottom: `${(marca / topo) * 100}%` }}
              >
                {dinheiro(marca, { semCentavos: true })}
              </span>
            ))}
        </div>
        <div className="relative h-52">
          {marcas.map((marca) => (
            <div
              key={marca}
              className={`absolute inset-x-0 border-t ${marca === 0 ? 'border-borda-forte' : 'border-borda'}`}
              style={{ bottom: `${(marca / topo) * 100}%` }}
            />
          ))}
          <ul className="absolute inset-0 flex">
            {fluxo.map((mes, i) => (
              <li
                key={mes.mes}
                tabIndex={0}
                aria-label={`${nomeDoMes(mes.mes)}: entradas ${dinheiro(mes.entradas)}, saídas ${dinheiro(mes.gastos)}, sobra ${dinheiro(mes.sobra)}`}
                className={`relative flex h-full flex-1 items-end justify-center gap-0.5 ${ativo === i ? 'bg-superficie-2/60' : ''}`}
                onPointerEnter={() => definirAtivo(i)}
                onPointerLeave={() => definirAtivo(null)}
                onFocus={() => definirAtivo(i)}
                onBlur={() => definirAtivo(null)}
              >
                {SERIES.map(({ campo, classe }) => (
                  <div
                    key={campo}
                    className={`w-1/4 max-w-6 rounded-t-[4px] border-b-0 ${classe}`}
                    style={{ height: `${(Math.max(mes[campo], 0) / topo) * 100}%` }}
                    hidden={mes[campo] <= 0}
                  />
                ))}
                {ativo === i && <Detalhe mes={mes} posicao={i} total={fluxo.length} />}
              </li>
            ))}
          </ul>
        </div>
        <div />
        <div className="mt-1.5 flex" aria-hidden="true">
          {fluxo.map(({ mes }) => (
            <span key={mes} className="flex-1 text-center text-[0.6875rem] whitespace-nowrap text-texto-fraco tabular-nums">
              {mesCurto(mes)}
            </span>
          ))}
        </div>
      </div>
    </>
  );
}

function Tabela({ fluxo }) {
  const { dinheiro } = useValores();
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-xs text-texto-fraco">
          <tr>
            <th scope="col" className="py-1.5 text-left font-medium">Mês</th>
            {['Entradas', 'Saídas', 'Sobra'].map((titulo) => (
              <th key={titulo} scope="col" className="py-1.5 pl-3 text-right font-medium">{titulo}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {fluxo.toReversed().map(({ mes, entradas, gastos, sobra }) => (
            <tr key={mes} className="border-t border-borda">
              <td className="py-1.5 whitespace-nowrap">{mesCurto(mes)}</td>
              {[entradas, gastos, sobra].map((valor, i) => (
                <td key={i} className={`py-1.5 pl-3 text-right whitespace-nowrap tabular-nums ${i === 2 ? 'text-texto' : ''}`}>
                  {dinheiro(valor)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function GraficoFluxo({ fluxo }) {
  const [emTabela, definirEmTabela] = useState(false);
  const semMovimento = fluxo.every(({ entradas, gastos }) => entradas === 0 && gastos === 0);
  const rotuloDoBotao = emTabela ? 'Ver como gráfico' : 'Ver como tabela';
  const Icone = emTabela ? ChartColumn : Table;

  return (
    <Cartao
      titulo="Entradas e saídas"
      apoio={`Últimos ${fluxo.length} meses, sem contar transferências entre contas suas, faturas pagas e aplicações`}
      acao={
        !semMovimento && (
          <button
            type="button"
            className="botao-icone"
            aria-label={rotuloDoBotao}
            title={rotuloDoBotao}
            onClick={() => definirEmTabela(!emTabela)}
          >
            <Icone className="size-4" aria-hidden="true" />
          </button>
        )
      }
    >
      {semMovimento && <Vazio>Nenhum lançamento neste período.</Vazio>}
      {!semMovimento && (emTabela ? <Tabela fluxo={fluxo} /> : <Colunas fluxo={fluxo} />)}
    </Cartao>
  );
}
