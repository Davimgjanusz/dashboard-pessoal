'use client';

import { useState } from 'react';
import {
  ChartSpline,
  CreditCard,
  Eye,
  EyeOff,
  LayoutDashboard,
  LoaderCircle,
  PiggyBank,
  ReceiptText,
  RefreshCw,
  Target,
  TrendingUp,
  TriangleAlert,
} from 'lucide-react';
import { chaveDoDia, diaEMes, formatarHora } from '@/app/celo/rotina/datas';
import LayoutApp from '@/app/componentes/LayoutApp';
import AbaCartoes from './componentes/AbaCartoes';
import AbaExtrato from './componentes/AbaExtrato';
import AbaInvestimentos from './componentes/AbaInvestimentos';
import AbaMetas from './componentes/AbaMetas';
import AbaOrcamento from './componentes/AbaOrcamento';
import AbaProjecao from './componentes/AbaProjecao';
import AbaVisaoGeral from './componentes/AbaVisaoGeral';
import { ProvedorValores, useValores } from './componentes/Valores';
import { useFinancas } from './componentes/useFinancas';

const ABAS = [
  { valor: 'geral', rotulo: 'Visão geral', Icone: LayoutDashboard, Conteudo: AbaVisaoGeral },
  { valor: 'extrato', rotulo: 'Extrato', Icone: ReceiptText, Conteudo: AbaExtrato },
  { valor: 'cartoes', rotulo: 'Cartões e assinaturas', Icone: CreditCard, Conteudo: AbaCartoes },
  { valor: 'investimentos', rotulo: 'Investimentos', Icone: TrendingUp, Conteudo: AbaInvestimentos },
  { valor: 'orcamento', rotulo: 'Orçamento', Icone: PiggyBank, Conteudo: AbaOrcamento },
  { valor: 'projecao', rotulo: 'Projeção', Icone: ChartSpline, Conteudo: AbaProjecao },
  { valor: 'metas', rotulo: 'Metas', Icone: Target, Conteudo: AbaMetas },
];

export default function PaginaFinancas() {
  return (
    <ProvedorValores>
      <Financas />
    </ProvedorValores>
  );
}

function Acoes({ lidoEm, atualizando, aoAtualizar }) {
  const { ocultos, alternar } = useValores();
  const Icone = ocultos ? EyeOff : Eye;
  const rotulo = ocultos ? 'Mostrar valores' : 'Ocultar valores';

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="meta">
        Lido em {diaEMes(chaveDoDia(lidoEm))}, {formatarHora(lidoEm)}
      </span>
      <button type="button" className="botao-icone" aria-label={rotulo} title={rotulo} onClick={alternar}>
        <Icone className="size-4" aria-hidden="true" />
      </button>
      <button type="button" className="botao-secundario" disabled={atualizando} onClick={aoAtualizar}>
        <RefreshCw className={`size-4 ${atualizando ? 'animate-spin' : ''}`} aria-hidden="true" />
        {atualizando ? 'Atualizando…' : 'Atualizar'}
      </button>
    </div>
  );
}

function Avisos({ avisos }) {
  if (avisos.length === 0) return null;
  return (
    <ul role="status" className="cartao mb-5 space-y-1 px-4 py-3">
      {avisos.map((aviso) => (
        <li key={aviso} className="flex items-start gap-2 text-sm text-texto-suave">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-alerta" aria-hidden="true" />
          {aviso}
        </li>
      ))}
    </ul>
  );
}

function Financas() {
  const { financas, erro, atualizando, carregar, atualizar, salvar } = useFinancas();
  const [abaAtiva, definirAbaAtiva] = useState('geral');
  const { Conteudo } = ABAS.find(({ valor }) => valor === abaAtiva);

  return (
    <LayoutApp
      titulo="Finanças"
      subtitulo="Os números do seu banco e as metas que você quer alcançar."
      acoes={financas && <Acoes lidoEm={financas.lidoEm} atualizando={atualizando} aoAtualizar={atualizar} />}
    >
      {!financas && !erro && (
        <div role="status" className="flex items-center justify-center gap-2 py-24 text-texto-fraco">
          <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
          Lendo o banco…
        </div>
      )}

      {!financas && erro && (
        <div role="alert" className="cartao flex flex-col items-center gap-4 px-6 py-16 text-center">
          <p className="max-w-md text-sm text-texto-suave">{erro}</p>
          <button type="button" className="botao-secundario" onClick={carregar}>
            <RefreshCw className="size-4" aria-hidden="true" />
            Tentar novamente
          </button>
        </div>
      )}

      {financas && (
        <>
          <nav aria-label="Seções de finanças" className="mb-5 max-w-full">
            <div role="tablist" className="barra-abas">
              {ABAS.map(({ valor, rotulo, Icone }) => (
                <button
                  key={valor}
                  type="button"
                  role="tab"
                  aria-selected={abaAtiva === valor}
                  className={`aba ${abaAtiva === valor ? 'aba-ativa' : ''}`}
                  onClick={() => definirAbaAtiva(valor)}
                >
                  <Icone className="size-4" aria-hidden="true" />
                  {rotulo}
                </button>
              ))}
            </div>
          </nav>
          <Avisos avisos={financas.avisos} />
          <Conteudo financas={financas} salvar={salvar} />
        </>
      )}
    </LayoutApp>
  );
}
