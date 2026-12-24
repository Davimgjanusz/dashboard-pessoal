'use client';

import { useCallback, useEffect, useState } from 'react';
import { Code2, Folder, LoaderCircle, RefreshCw, Sparkles, Wrench } from 'lucide-react';
import LayoutApp from '@/app/componentes/LayoutApp';
import { executarAcao } from '@/biblioteca/executarAcao';
import { listarDiretorio, listarFerramentas, listarProjetos } from './actions';
import AbaDiretorio from './componentes/AbaDiretorio';
import AbaFerramentas from './componentes/AbaFerramentas';
import AbaProducao from './componentes/AbaProducao';

const ABAS = [
  { id: 'diretorio', rotulo: 'Diretório', Icone: Folder },
  { id: 'ferramentas', rotulo: 'Ferramentas', Icone: Wrench },
  { id: 'producao', rotulo: 'Produção', Icone: Sparkles },
];

export default function PaginaDesenvolvimento() {
  return (
    <LayoutApp
      titulo="Desenvolvimento"
      subtitulo="Arquivos de referência, tecnologias e specs geradas com IA."
    >
      <ConteudoDesenvolvimento />
    </LayoutApp>
  );
}

function ConteudoDesenvolvimento() {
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
    <>
      <nav aria-label="Seções do módulo" className="mb-5 max-w-full">
        <div role="tablist" className="barra-abas">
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
                className={`aba ${ativa ? 'aba-ativa' : ''}`}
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
    </>
  );
}
