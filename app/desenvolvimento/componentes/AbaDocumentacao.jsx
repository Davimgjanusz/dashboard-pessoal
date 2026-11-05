'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { FolderKanban, LoaderCircle, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'react-toastify';
import {
  atualizarProjeto,
  cadastrarProjeto,
  excluirProjeto,
  listarDocumentosDoProjeto,
  listarFerramentasDoProjeto,
} from '../actions';
import { STATUS_PROJETO, TIPOS_DOCUMENTO, obterRotulo } from '../constantes';
import { executarAcao } from '../executarAcao';
import FormularioProjeto from './FormularioProjeto';
import MensagemVazia from './MensagemVazia';
import SubpastaDocumentos from './SubpastaDocumentos';
import SubpastaFerramentas from './SubpastaFerramentas';

const ID_SUBPASTA_FERRAMENTAS = 'ferramentas_utilizadas';

// "Ferramentas Utilizadas" vem da tabela projeto_ferramentas; as demais, de projeto_documentos.
const SUBPASTAS = [
  { valor: 'detalhes', rotulo: 'Detalhes' },
  { valor: 'processo_desenvolvimento', rotulo: 'Processo de Desenvolvimento' },
  { valor: ID_SUBPASTA_FERRAMENTAS, rotulo: 'Ferramentas Utilizadas' },
  { valor: 'suporte', rotulo: 'Suporte' },
];

export default function AbaDocumentacao({ projetos, definirProjetos, ferramentas }) {
  const [projetoSelecionadoId, definirProjetoSelecionadoId] = useState(null);
  const [subpastaAtiva, definirSubpastaAtiva] = useState(SUBPASTAS[0].valor);
  const [criandoProjeto, definirCriandoProjeto] = useState(false);
  const [editandoProjeto, definirEditandoProjeto] = useState(false);
  const [documentos, definirDocumentos] = useState([]);
  const [idsVinculados, definirIdsVinculados] = useState([]);
  const [carregandoProjeto, definirCarregandoProjeto] = useState(false);
  const temRascunho = useRef(false);

  const projetoSelecionado = projetos.find(({ id }) => id === projetoSelecionadoId) ?? null;

  useEffect(() => {
    if (projetoSelecionadoId === null) return undefined;

    // Evita que a resposta de um projeto anterior sobrescreva a do atual.
    let cancelado = false;

    async function carregarConteudoDoProjeto() {
      definirCarregandoProjeto(true);
      const [resultadoDocumentos, resultadoVinculos] = await Promise.all([
        executarAcao(listarDocumentosDoProjeto, projetoSelecionadoId),
        executarAcao(listarFerramentasDoProjeto, projetoSelecionadoId),
      ]);
      if (cancelado) return;

      definirDocumentos(resultadoDocumentos.sucesso ? resultadoDocumentos.dados : []);
      definirIdsVinculados(resultadoVinculos.sucesso ? resultadoVinculos.dados : []);
      definirCarregandoProjeto(false);
    }

    carregarConteudoDoProjeto();
    return () => {
      cancelado = true;
    };
  }, [projetoSelecionadoId]);

  const aoAlterarRascunho = useCallback((existeRascunho) => {
    temRascunho.current = existeRascunho;
  }, []);

  function confirmarDescarte() {
    return (
      !temRascunho.current ||
      window.confirm('Existem alterações não salvas neste documento. Deseja descartá-las?')
    );
  }

  function selecionarProjeto(id) {
    if (id === projetoSelecionadoId || !confirmarDescarte()) return;

    definirCarregandoProjeto(true);
    definirProjetoSelecionadoId(id);
    definirSubpastaAtiva(SUBPASTAS[0].valor);
    definirCriandoProjeto(false);
    definirEditandoProjeto(false);
  }

  function selecionarSubpasta(valor) {
    if (valor !== subpastaAtiva && confirmarDescarte()) definirSubpastaAtiva(valor);
  }

  async function aoCriarProjeto(dados) {
    if (!confirmarDescarte()) return;

    const resultado = await executarAcao(cadastrarProjeto, dados);
    if (!resultado.sucesso) return;

    definirProjetos((atuais) => [resultado.dados, ...atuais]);
    definirCriandoProjeto(false);
    definirEditandoProjeto(false);
    definirCarregandoProjeto(true);
    definirProjetoSelecionadoId(resultado.dados.id);
    definirSubpastaAtiva(SUBPASTAS[0].valor);
    toast.success('Projeto criado.');
  }

  async function aoEditarProjeto(dados) {
    const resultado = await executarAcao(atualizarProjeto, projetoSelecionado.id, dados);
    if (!resultado.sucesso) return;

    definirProjetos((atuais) =>
      atuais.map((projeto) => (projeto.id === resultado.dados.id ? resultado.dados : projeto)),
    );
    definirEditandoProjeto(false);
    toast.success('Projeto atualizado.');
  }

  async function aoExcluirProjeto() {
    const confirmou = window.confirm(
      `Excluir "${projetoSelecionado.nome}"? Os documentos, vínculos e specs geradas deste projeto também serão apagados.`,
    );
    if (!confirmou) return;

    const resultado = await executarAcao(excluirProjeto, projetoSelecionado.id);
    if (!resultado.sucesso) return;

    definirProjetos((atuais) => atuais.filter(({ id }) => id !== projetoSelecionado.id));
    definirProjetoSelecionadoId(null);
    definirEditandoProjeto(false);
    toast.success('Projeto excluído.');
  }

  const tipoDocumentoAtivo = TIPOS_DOCUMENTO.find(({ valor }) => valor === subpastaAtiva);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[18rem_1fr]">
      <aside className="cartao p-3">
        <button
          type="button"
          className="botao-primario mb-3 w-full"
          onClick={() => definirCriandoProjeto(true)}
        >
          <Plus className="size-4" aria-hidden="true" />
          Novo projeto
        </button>

        {projetos.length === 0 ? (
          <p className="px-2 py-4 text-center text-sm text-slate-500">Nenhum projeto ainda.</p>
        ) : (
          <ul className="space-y-1">
            {projetos.map((projeto) => (
              <li key={projeto.id}>
                <button
                  type="button"
                  aria-current={projeto.id === projetoSelecionadoId ? 'true' : undefined}
                  onClick={() => selecionarProjeto(projeto.id)}
                  className={`w-full cursor-pointer rounded-lg px-3 py-2 text-left transition-colors ${
                    projeto.id === projetoSelecionadoId
                      ? 'bg-indigo-500/15 text-slate-50'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <span className="block text-sm font-medium wrap-anywhere">{projeto.nome}</span>
                  <span className="block text-xs text-slate-500">
                    {obterRotulo(STATUS_PROJETO, projeto.status)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>

      <div className="min-w-0 space-y-6">
        {criandoProjeto && (
          <section className="cartao p-5">
            <h2 className="mb-4 text-base font-semibold text-slate-100">Novo projeto</h2>
            <FormularioProjeto
              aoSalvar={aoCriarProjeto}
              aoCancelar={() => definirCriandoProjeto(false)}
            />
          </section>
        )}

        {!projetoSelecionado && !criandoProjeto && (
          <div className="cartao flex flex-col items-center px-6 py-16 text-center">
            <FolderKanban className="mb-3 size-8 text-slate-600" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-300">
              {projetos.length > 0 ? 'Selecione um projeto' : 'Crie o seu primeiro projeto'}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              A documentação do projeto aparecerá aqui.
            </p>
          </div>
        )}

        {projetoSelecionado && (
          <section className="cartao min-w-0 p-5">
            {editandoProjeto ? (
              <div className="mb-5">
                <h2 className="mb-4 text-base font-semibold text-slate-100">Editar projeto</h2>
                <FormularioProjeto
                  key={projetoSelecionado.id}
                  projeto={projetoSelecionado}
                  aoSalvar={aoEditarProjeto}
                  aoCancelar={() => definirEditandoProjeto(false)}
                />
              </div>
            ) : (
              <div className="mb-5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold wrap-anywhere text-slate-50">
                    {projetoSelecionado.nome}
                  </h2>
                  <p className="text-xs font-medium text-indigo-400">
                    {obterRotulo(STATUS_PROJETO, projetoSelecionado.status)}
                  </p>
                  {projetoSelecionado.descricao && (
                    <p className="mt-2 text-sm wrap-anywhere whitespace-pre-line text-slate-400">
                      {projetoSelecionado.descricao}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    className="botao-secundario"
                    onClick={() => definirEditandoProjeto(true)}
                  >
                    <Pencil className="size-4" aria-hidden="true" />
                    Editar
                  </button>
                  <button
                    type="button"
                    className="botao-perigo"
                    aria-label={`Excluir ${projetoSelecionado.nome}`}
                    onClick={aoExcluirProjeto}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            <div role="tablist" aria-label="Subpastas do projeto" className="mb-5 flex gap-1 overflow-x-auto border-b border-slate-800">
              {SUBPASTAS.map(({ valor, rotulo }) => (
                <button
                  key={valor}
                  type="button"
                  role="tab"
                  aria-selected={subpastaAtiva === valor}
                  onClick={() => selecionarSubpasta(valor)}
                  className={`-mb-px shrink-0 cursor-pointer border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
                    subpastaAtiva === valor
                      ? 'border-indigo-500 text-slate-50'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {rotulo}
                </button>
              ))}
            </div>

            {carregandoProjeto && (
              <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-400">
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                Carregando…
              </div>
            )}

            {!carregandoProjeto && subpastaAtiva === ID_SUBPASTA_FERRAMENTAS && (
              <SubpastaFerramentas
                projetoId={projetoSelecionado.id}
                ferramentas={ferramentas}
                idsVinculados={idsVinculados}
                definirIdsVinculados={definirIdsVinculados}
              />
            )}

            {!carregandoProjeto && tipoDocumentoAtivo && (
              <SubpastaDocumentos
                key={`${projetoSelecionado.id}-${subpastaAtiva}`}
                projetoId={projetoSelecionado.id}
                tipo={tipoDocumentoAtivo.valor}
                documentos={documentos}
                definirDocumentos={definirDocumentos}
                confirmarDescarte={confirmarDescarte}
                aoAlterarRascunho={aoAlterarRascunho}
              />
            )}
          </section>
        )}
      </div>
    </div>
  );
}
