'use client';

import { useState } from 'react';
import { FileText, Plus } from 'lucide-react';
import { toast } from 'react-toastify';
import { atualizarDocumento, criarDocumento, excluirDocumento } from '../actions';
import { executarAcao } from '../executarAcao';
import EditorDocumento from './EditorDocumento';
import MensagemVazia from './MensagemVazia';

// Identifica, no estado, um documento que ainda não foi salvo.
const NOVO_DOCUMENTO = 'novo';

export default function SubpastaDocumentos({
  projetoId,
  tipo,
  documentos,
  definirDocumentos,
  confirmarDescarte,
  aoAlterarRascunho,
}) {
  const [idAberto, definirIdAberto] = useState(null);

  const documentosDoTipo = documentos.filter((documento) => documento.tipo === tipo);
  const documentoAberto = documentosDoTipo.find(({ id }) => id === idAberto) ?? null;
  const editorVisivel = idAberto === NOVO_DOCUMENTO || documentoAberto !== null;

  function abrirDocumento(id) {
    if (id !== idAberto && confirmarDescarte()) definirIdAberto(id);
  }

  async function aoSalvar(dados) {
    const resultado = documentoAberto
      ? await executarAcao(atualizarDocumento, documentoAberto.id, dados)
      : await executarAcao(criarDocumento, { ...dados, projeto_id: projetoId, tipo });
    if (!resultado.sucesso) return false;

    definirDocumentos((atuais) =>
      documentoAberto
        ? atuais.map((documento) =>
            documento.id === resultado.dados.id ? resultado.dados : documento,
          )
        : [resultado.dados, ...atuais],
    );
    definirIdAberto(resultado.dados.id);
    toast.success('Documento salvo.');
    return true;
  }

  async function aoExcluir() {
    if (!window.confirm(`Excluir o documento "${documentoAberto.titulo}"?`)) return;

    const resultado = await executarAcao(excluirDocumento, documentoAberto.id);
    if (!resultado.sucesso) return;

    definirDocumentos((atuais) => atuais.filter(({ id }) => id !== documentoAberto.id));
    definirIdAberto(null);
    toast.success('Documento excluído.');
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[15rem_1fr]">
      <div className="space-y-2">
        <button
          type="button"
          className="botao-secundario w-full"
          onClick={() => abrirDocumento(NOVO_DOCUMENTO)}
        >
          <Plus className="size-4" aria-hidden="true" />
          Novo documento
        </button>
        <ul className="space-y-1">
          {documentosDoTipo.map((documento) => (
            <li key={documento.id}>
              <button
                type="button"
                aria-current={documento.id === idAberto ? 'true' : undefined}
                onClick={() => abrirDocumento(documento.id)}
                className={`flex w-full cursor-pointer items-start gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                  documento.id === idAberto
                    ? 'bg-indigo-500/15 text-slate-50'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <FileText className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden="true" />
                <span className="min-w-0 wrap-anywhere">{documento.titulo}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {editorVisivel ? (
        <EditorDocumento
          key={documentoAberto?.id ?? NOVO_DOCUMENTO}
          documento={documentoAberto}
          aoSalvar={aoSalvar}
          aoExcluir={aoExcluir}
          aoAlterarRascunho={aoAlterarRascunho}
        />
      ) : (
        <MensagemVazia
          titulo={documentosDoTipo.length > 0 ? 'Selecione um documento' : 'Nenhum documento nesta pasta'}
          descricao={
            documentosDoTipo.length > 0
              ? 'Escolha um documento na lista para ler ou editar.'
              : 'Crie o primeiro documento para começar.'
          }
        />
      )}
    </div>
  );
}
