'use client';

import { useRef, useState } from 'react';
import { FileText, Paperclip, Plus, Upload } from 'lucide-react';
import { toast } from 'react-toastify';
import {
  atualizarDocumento,
  criarDocumento,
  excluirDocumento,
  obterLinkArquivoDocumento,
} from '../actions';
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
  const inputImportarRef = useRef(null);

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

  async function aoImportarArquivo(evento) {
    const arquivo = evento.target.files?.[0];
    if (!arquivo) return;

    const extensao = arquivo.name.split('.').pop().toLowerCase();
    const extensoesPermitidas = ['md', 'txt', 'markdown', 'pdf', 'docx', 'xlsx', 'xls', 'csv', 'zip'];

    if (!extensoesPermitidas.includes(extensao)) {
      toast.error('Tipos permitidos: .md, .txt, .pdf, .docx, .xlsx, .csv, .zip');
      return;
    }

    if (arquivo.size > 50 * 1024 * 1024) {
      toast.error('O arquivo não pode ter mais de 50MB.');
      return;
    }

    try {
      const formulario = new FormData();
      formulario.append('arquivo', arquivo);
      formulario.append('projeto_id', String(projetoId));

      const resposta = await fetch('/api/processar-arquivo', { method: 'POST', body: formulario });
      const dados = await resposta.json();
      if (!resposta.ok) {
        toast.error(dados.erro || 'Erro ao processar arquivo.');
        return;
      }

      if (dados.documentos) {
        let criadosComSucesso = 0;
        for (const doc of dados.documentos) {
          const resultado = await executarAcao(criarDocumento, {
            titulo: doc.titulo,
            conteudo: doc.conteudo,
            projeto_id: projetoId,
            tipo,
          });
          if (resultado.sucesso) {
            criadosComSucesso++;
            definirDocumentos((atuais) => [resultado.dados, ...atuais]);
          }
        }
        toast.success(`${criadosComSucesso} documentos importados do ZIP.`);
        return;
      }

      const nomeSemExtensao = arquivo.name.replace(/\.[^.]+$/, '');
      const resultado = await executarAcao(criarDocumento, {
        titulo: nomeSemExtensao,
        conteudo: dados.conteudo,
        projeto_id: projetoId,
        tipo,
        arquivo_caminho: dados.arquivo.caminho,
        arquivo_nome: dados.arquivo.nome,
        arquivo_tipo: dados.arquivo.tipo,
      });

      if (resultado.sucesso) {
        definirDocumentos((atuais) => [resultado.dados, ...atuais]);
        definirIdAberto(resultado.dados.id);
        toast.success(`Documento "${nomeSemExtensao}" importado com sucesso.`);
      }
    } catch (erro) {
      console.error('Erro ao processar arquivo:', erro);
      toast.error('Erro ao processar o arquivo.');
    } finally {
      if (inputImportarRef.current) inputImportarRef.current.value = '';
    }
  }

  async function abrirArquivoOriginal() {
    const resultado = await executarAcao(obterLinkArquivoDocumento, documentoAberto.id);
    if (resultado.sucesso) window.open(resultado.dados, '_blank', 'noopener');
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
        <button
          type="button"
          className="botao-secundario w-full"
          onClick={() => inputImportarRef.current?.click()}
        >
          <Upload className="size-4" aria-hidden="true" />
          Importar arquivo
        </button>
        <input
          ref={inputImportarRef}
          type="file"
          accept=".md,.txt,.markdown,.pdf,.docx,.xlsx,.xls,.csv,.zip"
          onChange={aoImportarArquivo}
          style={{ display: 'none' }}
          aria-label="Importar arquivo de documentação"
        />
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

      <div className="min-w-0 space-y-4">
        {documentoAberto?.arquivo_caminho && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950 p-3">
            <span className="flex min-w-0 items-center gap-2 text-sm text-slate-300">
              <Paperclip className="size-4 shrink-0 text-slate-500" aria-hidden="true" />
              <span className="wrap-anywhere">{documentoAberto.arquivo_nome}</span>
            </span>
            <button type="button" className="botao-secundario shrink-0" onClick={abrirArquivoOriginal}>
              Abrir original
            </button>
          </div>
        )}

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
    </div>
  );
}
