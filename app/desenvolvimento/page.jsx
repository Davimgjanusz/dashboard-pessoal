'use client';

import { useCallback, useEffect, useState } from 'react';
import { BookOpen, LoaderCircle, RefreshCw, Sparkles, Wrench } from 'lucide-react';
import { ToastContainer } from 'react-toastify';
import { listarFerramentas, listarProjetos } from './actions';
import AbaDocumentacao from './componentes/AbaDocumentacao';
import AbaFerramentas from './componentes/AbaFerramentas';
import AbaProducao from './componentes/AbaProducao';
import { executarAcao } from './executarAcao';

const ABAS = [
  { id: 'documentacao', rotulo: 'Documentação', Icone: BookOpen },
  { id: 'ferramentas', rotulo: 'Ferramentas', Icone: Wrench },
  { id: 'producao', rotulo: 'Produção', Icone: Sparkles },
];

export default function PaginaDesenvolvimento() {
  const [abaAtiva, definirAbaAtiva] = useState(ABAS[0].id);
  const [ferramentas, definirFerramentas] = useState([]);
  const [projetos, definirProjetos] = useState([]);
  const [carregando, definirCarregando] = useState(true);
  const [falhouAoCarregar, definirFalhouAoCarregar] = useState(false);

  const carregarDados = useCallback(async () => {
    definirCarregando(true);
    const [resultadoFerramentas, resultadoProjetos] = await Promise.all([
      executarAcao(listarFerramentas),
      executarAcao(listarProjetos),
    ]);

    if (resultadoFerramentas.sucesso) definirFerramentas(resultadoFerramentas.dados);
    if (resultadoProjetos.sucesso) definirProjetos(resultadoProjetos.dados);
    definirFalhouAoCarregar(!resultadoFerramentas.sucesso || !resultadoProjetos.sucesso);
    definirCarregando(false);
  }, []);

  useEffect(() => {
    carregarDados();
  }, [carregarDados]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold text-slate-50">Desenvolvimento</h1>
        <p className="mt-1 text-sm text-slate-400">
          Documente projetos, organize tecnologias e gere specs com IA.
        </p>
      </header>

      <div role="tablist" aria-label="Seções do módulo" className="mb-6 flex gap-1 overflow-x-auto border-b border-slate-800">
        {ABAS.map(({ id, rotulo, Icone }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`aba-${id}`}
            aria-selected={abaAtiva === id}
            aria-controls={`painel-${id}`}
            onClick={() => definirAbaAtiva(id)}
            className={`-mb-px flex shrink-0 cursor-pointer items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              abaAtiva === id
                ? 'border-indigo-500 text-slate-50'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Icone className="size-4" aria-hidden="true" />
            {rotulo}
          </button>
        ))}
      </div>

      {carregando && (
        <div className="flex items-center justify-center gap-2 py-20 text-slate-400">
          <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
          Carregando…
        </div>
      )}

      {!carregando && falhouAoCarregar && (
        <div className="cartao flex flex-col items-center gap-4 px-6 py-16 text-center">
          <p className="max-w-md text-sm text-slate-300">
            Não foi possível carregar os dados do Supabase. Confira as variáveis do arquivo
            .env.local e tente novamente.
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
          <section role="tabpanel" id="painel-documentacao" aria-labelledby="aba-documentacao" hidden={abaAtiva !== 'documentacao'}>
            <AbaDocumentacao
              projetos={projetos}
              definirProjetos={definirProjetos}
              ferramentas={ferramentas}
            />
          </section>
          <section role="tabpanel" id="painel-ferramentas" aria-labelledby="aba-ferramentas" hidden={abaAtiva !== 'ferramentas'}>
            <AbaFerramentas ferramentas={ferramentas} definirFerramentas={definirFerramentas} />
          </section>
          <section role="tabpanel" id="painel-producao" aria-labelledby="aba-producao" hidden={abaAtiva !== 'producao'}>
            <AbaProducao projetos={projetos} ferramentas={ferramentas} />
          </section>
        </>
      )}

      <ToastContainer position="bottom-right" theme="dark" autoClose={5000} />
    </div>
  );
}
