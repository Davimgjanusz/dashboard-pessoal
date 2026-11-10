'use client';

import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'react-toastify';
import { atualizarProjeto, cadastrarProjeto, excluirProjeto } from '../actions';
import { STATUS_PROJETO, obterRotulo } from '../constantes';
import { chaveDeId } from '../diretorioUtils';
import { executarAcao } from '../executarAcao';
import FormularioProjeto from './FormularioProjeto';
import { useConfirmacao } from './ProvedorConfirmacao';

// Fica fora do formulário de geração: o FormularioProjeto é um <form> próprio.
export default function GerenciadorProjetos({
  projetos,
  definirProjetos,
  projetoSelecionadoId,
  aoSelecionar,
  erro,
}) {
  const [modo, definirModo] = useState(null); // null | 'criar' | 'editar'
  const confirmar = useConfirmacao();
  const projetoSelecionado =
    projetos.find((projeto) => chaveDeId(projeto.id) === chaveDeId(projetoSelecionadoId)) ?? null;

  async function aoCriar(dados) {
    const resultado = await executarAcao(cadastrarProjeto, dados);
    if (!resultado.sucesso) return;

    definirProjetos((atuais) => [resultado.dados, ...atuais]);
    aoSelecionar(resultado.dados.id);
    definirModo(null);
    toast.success('Projeto criado.');
  }

  async function aoEditar(dados) {
    const resultado = await executarAcao(atualizarProjeto, projetoSelecionado.id, dados);
    if (!resultado.sucesso) return;

    definirProjetos((atuais) =>
      atuais.map((projeto) => (chaveDeId(projeto.id) === chaveDeId(resultado.dados.id) ? resultado.dados : projeto)),
    );
    definirModo(null);
    toast.success('Projeto atualizado.');
  }

  async function aoExcluir() {
    const confirmou = await confirmar({
      titulo: 'Excluir projeto?',
      mensagem: `O projeto "${projetoSelecionado.nome}" será excluído, junto com as specs geradas para ele. Essa ação não pode ser desfeita.`,
      textoConfirmar: 'Excluir',
      perigoso: true,
    });
    if (!confirmou) return;

    const resultado = await executarAcao(excluirProjeto, projetoSelecionado.id);
    if (!resultado.sucesso) return;

    definirProjetos((atuais) =>
      atuais.filter((projeto) => chaveDeId(projeto.id) !== chaveDeId(projetoSelecionado.id)),
    );
    aoSelecionar('');
    definirModo(null);
    toast.success('Projeto excluído.');
  }

  return (
    <div className="space-y-4">
      {projetos.length === 0 ? (
        <p className="text-sm text-slate-500">Nenhum projeto ainda. Crie o primeiro para começar.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {projetos.map((projeto) => {
            const selecionado = chaveDeId(projeto.id) === chaveDeId(projetoSelecionadoId);
            return (
              <button
                key={projeto.id}
                type="button"
                aria-pressed={selecionado}
                onClick={() => aoSelecionar(projeto.id)}
                className={`cursor-pointer rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
                  selecionado
                    ? 'border-indigo-500 bg-indigo-500/15 text-slate-50'
                    : 'border-slate-800 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <span className="block font-medium wrap-anywhere">{projeto.nome}</span>
                <span className="block text-xs text-slate-500">{obterRotulo(STATUS_PROJETO, projeto.status)}</span>
              </button>
            );
          })}
        </div>
      )}

      {erro && (
        <p role="alert" className="text-xs text-red-400">
          {erro}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="button" className="botao-secundario" onClick={() => definirModo('criar')}>
          <Plus className="size-4" aria-hidden="true" />
          Novo projeto
        </button>
        {projetoSelecionado && (
          <>
            <button type="button" className="botao-secundario" onClick={() => definirModo('editar')}>
              <Pencil className="size-4" aria-hidden="true" />
              Editar
            </button>
            <button
              type="button"
              className="botao-perigo"
              aria-label={`Excluir ${projetoSelecionado.nome}`}
              onClick={aoExcluir}
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {modo === 'criar' && (
        <div className="rounded-lg border border-slate-800 p-4">
          <h3 className="mb-4 text-sm font-semibold text-slate-200">Novo projeto</h3>
          <FormularioProjeto aoSalvar={aoCriar} aoCancelar={() => definirModo(null)} />
        </div>
      )}

      {modo === 'editar' && projetoSelecionado && (
        <div className="rounded-lg border border-slate-800 p-4">
          <h3 className="mb-4 text-sm font-semibold text-slate-200">Editar projeto</h3>
          <FormularioProjeto
            key={projetoSelecionado.id}
            projeto={projetoSelecionado}
            aoSalvar={aoEditar}
            aoCancelar={() => definirModo(null)}
          />
        </div>
      )}
    </div>
  );
}
