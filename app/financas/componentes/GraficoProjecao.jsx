'use client';

import { useState } from 'react';
import { ChartSpline, Table } from 'lucide-react';
import { calcularMarcas } from '../eixo';
import { mesCurto, nomeDoMes } from '../meses';
import { Cartao } from './Blocos';
import { useValores } from './Valores';

// As duas linhas usam a cor de destaque: cheia para o cenário atual, tracejada para o simulado.
const ATUAL = { campo: 'atual', rotulo: 'Como está hoje' };
const SIMULADO = { campo: 'simulado', rotulo: 'Com as simulações', tracejado: '6 5' };

function Traco({ tracejado }) {
  return (
    <svg className="h-2 w-6 text-destaque" aria-hidden="true">
      <line x1="0" y1="4" x2="24" y2="4" stroke="currentColor" strokeWidth="2" strokeDasharray={tracejado} />
    </svg>
  );
}

function Detalhe({ ponto, series, posicao, total }) {
  const { dinheiro } = useValores();
  let alinhamento = 'left-1/2 -translate-x-1/2';
  if (posicao < total / 4) alinhamento = 'left-0';
  else if (posicao >= (total * 3) / 4) alinhamento = 'right-0';
  return (
    <div
      className={`cartao pointer-events-none absolute top-0 z-10 w-max px-3 py-2 text-left ${alinhamento}`}
      style={{ boxShadow: 'var(--sombra-flutuante)' }}
    >
      <p className="text-sm font-semibold text-texto">Fim de {nomeDoMes(ponto.mes)}</p>
      {series.map(({ campo, rotulo }) => (
        <p key={campo} className="flex justify-between gap-4 text-xs text-texto-suave">
          {rotulo}
          <span className="tabular-nums">{dinheiro(ponto[campo])}</span>
        </p>
      ))}
    </div>
  );
}

function Linhas({ pontos, series }) {
  const { dinheiro, ocultos } = useValores();
  const [ativo, definirAtivo] = useState(null);
  const valores = pontos.flatMap((ponto) => series.map(({ campo }) => ponto[campo]));
  const marcas = calcularMarcas(Math.max(...valores), Math.min(...valores));
  const base = marcas[0];
  const alturaDe = (valor) => ((valor - base) / (marcas.at(-1) - base)) * 100;
  const posicaoDe = (i) => ((i + 0.5) / pontos.length) * 100;

  return (
    <>
      {series.length > 1 && (
        <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-texto-suave">
          {series.map(({ campo, rotulo, tracejado }) => (
            <li key={campo} className="flex items-center gap-1.5">
              <Traco tracejado={tracejado} />
              {rotulo}
            </li>
          ))}
        </ul>
      )}
      <div className="grid grid-cols-[auto_1fr] gap-x-2 pt-2">
        <div className="relative h-52 w-16 text-right" aria-hidden="true">
          {!ocultos &&
            marcas.map((marca) => (
              <span
                key={marca}
                className="absolute right-0 translate-y-1/2 text-[0.6875rem] whitespace-nowrap text-texto-fraco tabular-nums"
                style={{ bottom: `${alturaDe(marca)}%` }}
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
              style={{ bottom: `${alturaDe(marca)}%` }}
            />
          ))}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible text-destaque" aria-hidden="true">
            {series.map(({ campo, tracejado }) => (
              <polyline
                key={campo}
                points={pontos.map((ponto, i) => `${posicaoDe(i)},${100 - alturaDe(ponto[campo])}`).join(' ')}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeDasharray={tracejado}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
          <ul className="absolute inset-0 flex">
            {pontos.map((ponto, i) => (
              <li
                key={ponto.mes}
                tabIndex={0}
                aria-label={`Fim de ${nomeDoMes(ponto.mes)}: ${series.map(({ campo, rotulo }) => `${rotulo}, ${dinheiro(ponto[campo])}`).join('; ')}`}
                className="relative h-full flex-1"
                onPointerEnter={() => definirAtivo(i)}
                onPointerLeave={() => definirAtivo(null)}
                onFocus={() => definirAtivo(i)}
                onBlur={() => definirAtivo(null)}
              >
                {ativo === i && (
                  <>
                    <span className="absolute inset-y-0 left-1/2 border-l border-borda-forte" aria-hidden="true" />
                    {series.map(({ campo }) => (
                      <span
                        key={campo}
                        aria-hidden="true"
                        className="absolute left-1/2 size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-superficie bg-destaque"
                        style={{ bottom: `${alturaDe(ponto[campo])}%` }}
                      />
                    ))}
                    <Detalhe ponto={ponto} series={series} posicao={i} total={pontos.length} />
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
        <div />
        <div className="mt-1.5 flex" aria-hidden="true">
          {pontos.map(({ mes }, i) => (
            <span
              key={mes}
              // Com muitos meses, a tela estreita mostra um rótulo sim, outro não.
              className={`flex-1 text-center text-[0.6875rem] whitespace-nowrap text-texto-fraco tabular-nums ${pontos.length > 6 && i % 2 === 1 ? 'invisible sm:visible' : ''}`}
            >
              {mesCurto(mes)}
            </span>
          ))}
        </div>
      </div>
    </>
  );
}

function Tabela({ linhas, simuladas }) {
  const { dinheiro } = useValores();
  const colunas = [
    { titulo: 'Entradas', de: ({ entradas }) => entradas },
    { titulo: 'Gastos', de: ({ gastos }) => -gastos },
    { titulo: 'Parcelas', de: ({ parcelas }) => -parcelas },
    { titulo: 'Anuais', de: ({ anuais }) => -anuais },
    { titulo: 'Aplicações', de: ({ aplicacoes }) => -aplicacoes },
    { titulo: 'Saldo', de: ({ saldo }) => saldo },
    ...(simuladas ? [{ titulo: 'Saldo simulado', de: (_, i) => simuladas[i].saldo }] : []),
  ];
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-xs text-texto-fraco">
          <tr>
            <th scope="col" className="py-1.5 text-left font-medium">Mês</th>
            {colunas.map(({ titulo }) => (
              <th key={titulo} scope="col" className="py-1.5 pl-3 text-right font-medium whitespace-nowrap">{titulo}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((linha, i) => (
            <tr key={linha.mes} className="border-t border-borda">
              <td className="py-1.5 whitespace-nowrap">{mesCurto(linha.mes)}</td>
              {colunas.map(({ titulo, de }) => (
                <td
                  key={titulo}
                  className={`py-1.5 pl-3 text-right whitespace-nowrap tabular-nums ${titulo.startsWith('Saldo') ? 'text-texto' : ''}`}
                >
                  {/* Somar zero troca o -0 por 0. */}
                  {dinheiro(de(linha, i) + 0)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// simuladas: null quando não há simulação.
export default function GraficoProjecao({ linhas, simuladas }) {
  const [emTabela, definirEmTabela] = useState(false);
  const rotuloDoBotao = emTabela ? 'Ver como gráfico' : 'Ver como tabela';
  const Icone = emTabela ? ChartSpline : Table;
  const pontos = linhas.map(({ mes, saldo }, i) => ({ mes, atual: saldo, simulado: simuladas?.[i].saldo }));

  return (
    <Cartao
      titulo="Saldo no fim de cada mês"
      apoio="Conta corrente e poupança, já sem a fatura em aberto"
      acao={
        <button type="button" className="botao-icone" aria-label={rotuloDoBotao} title={rotuloDoBotao} onClick={() => definirEmTabela(!emTabela)}>
          <Icone className="size-4" aria-hidden="true" />
        </button>
      }
    >
      {emTabela ? (
        <Tabela linhas={linhas} simuladas={simuladas} />
      ) : (
        <Linhas pontos={pontos} series={simuladas ? [ATUAL, SIMULADO] : [ATUAL]} />
      )}
    </Cartao>
  );
}
