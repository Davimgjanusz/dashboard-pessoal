'use client';

import { useCallback, useEffect, useState } from 'react';
import { Coffee, Folder, LoaderCircle, RefreshCw, Sparkles, Wrench } from 'lucide-react';
import { ToastContainer } from 'react-toastify';
import { listarDiretorio, listarFerramentas, listarProjetos } from './actions';
import AbaDiretorio from './componentes/AbaDiretorio';
import AbaFerramentas from './componentes/AbaFerramentas';
import AbaProducao from './componentes/AbaProducao';
import { ProvedorConfirmacao } from './componentes/ProvedorConfirmacao';
import { ProvedorTema, SeletorTema, useTema } from './componentes/ProvedorTema';
import { executarAcao } from './executarAcao';

const ABAS = [
  { id: 'diretorio', rotulo: 'Diretório', Icone: Folder },
  { id: 'ferramentas', rotulo: 'Ferramentas', Icone: Wrench },
  { id: 'producao', rotulo: 'Produção', Icone: Sparkles },
];

export default function PaginaDesenvolvimento() {
  return (
    <ProvedorTema>
      <ProvedorConfirmacao>
        <PaginaConteudo />
      </ProvedorConfirmacao>
    </ProvedorTema>
  );
}

function PaginaConteudo() {
  const { temaEfetivo } = useTema();
  const [abaAtiva, definirAbaAtiva] = useState(ABAS[0].id);
  const [ferramentas, definirFerramentas] = useState([]);
  const [projetos, definirProjetos] = useState([]);
  const [pastas, definirPastas] = useState([]);
  const [arquivos, definirArquivos] = useState([]);
  const [carregando, definirCarregando] = useState(true);
  const [falhouAoCarregar, definirFalhouAoCarregar] = useState(false);

  const carregarDados = useCallback(async () => {
    definirCarregando(true);
    const [resultadoFerramentas, resultadoProjetos, resultadoDiretorio] = await Promise.all([
      executarAcao(listarFerramentas),
      executarAcao(listarProjetos),
      executarAcao(listarDiretorio),
    ]);

    if (resultadoFerramentas.sucesso) definirFerramentas(resultadoFerramentas.dados);
    if (resultadoProjetos.sucesso) definirProjetos(resultadoProjetos.dados);
    if (resultadoDiretorio.sucesso) {
      definirPastas(resultadoDiretorio.dados.pastas);
      definirArquivos(resultadoDiretorio.dados.arquivos);
    }
    definirFalhouAoCarregar(
      !resultadoFerramentas.sucesso || !resultadoProjetos.sucesso || !resultadoDiretorio.sucesso,
    );
    definirCarregando(false);
  }, []);

  useEffect(() => {
    carregarDados();
  }, [carregarDados]);

  return (
    <div className="relative mx-auto min-h-screen max-w-[90rem] px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-indigo-500 to-violet-500 text-white shadow-lg shadow-indigo-500/30">
            <Coffee className="size-6" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium tracking-wider text-indigo-400 uppercase">Dashboard pessoal</p>
            <h1 className="text-2xl font-semibold text-slate-50">Desenvolvimento</h1>
            <p className="mt-0.5 text-sm text-slate-400">Arquivos de referência, tecnologias e specs geradas com IA.</p>
          </div>
        </div>
        <SeletorTema />
      </header>

      <nav aria-label="Seções do módulo" className="mb-8 max-w-full">
        <div role="tablist" className="inline-flex max-w-full gap-1 overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900 p-1.5">
          {ABAS.map(({ id, rotulo, Icone }) => {
            const ativa = abaAtiva === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                id={`aba-${id}`}
                aria-selected={ativa}
                aria-controls={`painel-${id}`}
                onClick={() => definirAbaAtiva(id)}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-all ${
                  ativa
                    ? 'bg-indigo-500 text-white shadow-md shadow-indigo-500/25'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
                }`}
              >
                <Icone className="size-4" aria-hidden="true" />
                {rotulo}
              </button>
            );
          })}
        </div>
      </nav>

      {carregando && (
        <div className="flex items-center justify-center gap-2 py-24 text-slate-400">
          <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
          Carregando…
        </div>
      )}

      {!carregando && falhouAoCarregar && (
        <div className="cartao flex flex-col items-center gap-4 px-6 py-16 text-center">
          <p className="max-w-md text-sm text-slate-300">
            Não foi possível carregar os dados do Supabase. Confira as variáveis do arquivo
            .env.local e a migração SQL, depois tente novamente.
          </p>
          <button type="button" className="botao-secundario" onClick={carregarDados}>
            <RefreshCw className="size-4" aria-hidden="true" />
            Tentar novamente
          </button>
        </div>
      )}

      {/* As abas ficam montadas e só são ocultadas, para que rascunhos e a spec
          gerada não se percam ao trocar de aba. */}
      {!carregando && !falhouAoCarregar && (
        <>
          <section role="tabpanel" id="painel-diretorio" aria-labelledby="aba-diretorio" hidden={abaAtiva !== 'diretorio'}>
            <AbaDiretorio
              pastas={pastas}
              arquivos={arquivos}
              definirPastas={definirPastas}
              definirArquivos={definirArquivos}
            />
          </section>
          <section role="tabpanel" id="painel-ferramentas" aria-labelledby="aba-ferramentas" hidden={abaAtiva !== 'ferramentas'}>
            <AbaFerramentas ferramentas={ferramentas} definirFerramentas={definirFerramentas} />
          </section>
          <section role="tabpanel" id="painel-producao" aria-labelledby="aba-producao" hidden={abaAtiva !== 'producao'}>
            <AbaProducao
              projetos={projetos}
              definirProjetos={definirProjetos}
              ferramentas={ferramentas}
              pastas={pastas}
              arquivos={arquivos}
            />
          </section>
        </>
      )}

      <ToastContainer position="bottom-right" theme={temaEfetivo === 'escuro' ? 'dark' : 'light'} autoClose={5000} />
    </div>
  );
}
