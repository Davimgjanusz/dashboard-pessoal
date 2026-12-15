'use client';

import { useEffect, useMemo, useState } from 'react';
import { Download, LoaderCircle, Save, Trash2, X } from 'lucide-react';
import { toast } from 'react-toastify';
import EditorRico from '@/app/componentes/EditorRico';
import BotaoPdf from '@/app/componentes/BotaoPdf';
import { useConfirmacao } from '@/app/componentes/ProvedorConfirmacao';
import { montarArquivoHtml, paraHtml } from '@/biblioteca/conteudoDocumento';
import { executarAcao } from '@/biblioteca/executarAcao';
import { atualizarDocumento, criarDocumento, excluirDocumento } from '../actions';

function baixarHtml(titulo, conteudoHtml) {
  const nome =
    titulo
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'documento';

  const arquivo = new Blob([montarArquivoHtml(titulo || 'Documento', conteudoHtml)], {
    type: 'text/html;charset=utf-8',
  });
  const endereco = URL.createObjectURL(arquivo);
  const link = document.createElement('a');
  link.href = endereco;
  link.download = `${nome}.html`;
  link.click();
  URL.revokeObjectURL(endereco);
}

// Escreve um documento da matéria em um editor visual. Quando `documento` é
// nulo, cria um novo.
export default function EditorDocumento({ materiaId, documento, aoEnviarImagem, aoSalvar, aoExcluir, aoFechar, aoMudarRascunho }) {
  const confirmar = useConfirmacao();
  const conteudoInicial = useMemo(() => paraHtml(documento?.conteudo), [documento?.conteudo]);

  const [titulo, definirTitulo] = useState(documento?.titulo ?? '');
  const [conteudo, definirConteudo] = useState(conteudoInicial);
  const [salvando, definirSalvando] = useState(false);

  const alterado = titulo !== (documento?.titulo ?? '') || conteudo !== conteudoInicial;

  useEffect(() => {
    aoMudarRascunho?.(alterado);
  }, [alterado, aoMudarRascunho]);

  useEffect(() => () => aoMudarRascunho?.(false), [aoMudarRascunho]);

  useEffect(() => {
    if (!alterado) return undefined;
    function avisarSaida(evento) {
      evento.preventDefault();
    }
    window.addEventListener('beforeunload', avisarSaida);
    return () => window.removeEventListener('beforeunload', avisarSaida);
  }, [alterado]);

  // Envia a imagem para esta matéria e devolve o que o editor precisa.
  async function enviarImagem(arquivo) {
    if (!aoEnviarImagem) return null;
    const criada = await aoEnviarImagem(arquivo);
    return criada ? { nome: criada.nome, url: `/conhecimento/arquivo/${criada.id}` } : null;
  }

  async function salvar(evento) {
    evento.preventDefault();
    definirSalvando(true);
    const resultado = documento
      ? await executarAcao(atualizarDocumento, documento.id, { titulo, conteudo })
      : await executarAcao(criarDocumento, materiaId, { titulo, conteudo });
    definirSalvando(false);
    if (!resultado.sucesso) return;

    aoSalvar(resultado.dados);
    toast.success('Documento salvo.');
  }

  async function excluir() {
    const confirmou = await confirmar({
      titulo: 'Excluir documento?',
      mensagem: `O documento "${documento.titulo}" será excluído. Essa ação não pode ser desfeita.`,
      textoConfirmar: 'Excluir',
      perigoso: true,
    });
    if (!confirmou) return;

    const resultado = await executarAcao(excluirDocumento, documento.id);
    if (!resultado.sucesso) return;

    aoExcluir(documento.id);
    toast.success('Documento excluído.');
  }

  async function fechar() {
    if (alterado) {
      const confirmou = await confirmar({
        titulo: 'Fechar sem salvar?',
        mensagem: 'Há alterações neste documento que ainda não foram salvas. Se fechar agora, elas serão perdidas.',
        textoConfirmar: 'Fechar',
        perigoso: true,
      });
      if (!confirmou) return;
    }
    aoFechar();
  }

  return (
    <form onSubmit={salvar} noValidate className="cartao">
      <div className="cartao-cabecalho">
        <div className="min-w-0">
          <h3 className="titulo-cartao">{documento ? 'Editar documento' : 'Novo documento'}</h3>
          {alterado && <p className="meta mt-0.5">alterações não salvas</p>}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button type="submit" className="botao-primario" disabled={salvando}>
            {salvando ? (
              <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="size-3.5" aria-hidden="true" />
            )}
            Salvar
          </button>
          <BotaoPdf titulo={titulo || 'Documento'} conteudo={conteudo} rotulo="PDF" />
          <button type="button" className="botao-secundario" onClick={() => baixarHtml(titulo || 'documento', conteudo)}>
            <Download className="size-3.5" aria-hidden="true" />
            Baixar .html
          </button>
          {documento && (
            <button type="button" className="botao-perigo" aria-label={`Excluir ${documento.titulo}`} onClick={excluir}>
              <Trash2 className="size-4" aria-hidden="true" />
            </button>
          )}
          <button type="button" className="botao-icone" aria-label="Fechar editor" onClick={fechar}>
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="cartao-corpo space-y-3">
        <div>
          <label htmlFor="documento-titulo" className="rotulo-campo">
            Título
          </label>
          <input
            id="documento-titulo"
            className="campo-entrada"
            maxLength={200}
            placeholder="Ex.: Resumo da aula 3"
            value={titulo}
            onChange={(evento) => definirTitulo(evento.target.value)}
          />
        </div>

        <EditorRico
          valor={conteudo}
          aoMudar={definirConteudo}
          aoEnviarImagem={aoEnviarImagem ? enviarImagem : undefined}
          placeholder="Escreva aqui. Cole imagens e trechos de código à vontade."
        />
      </div>
    </form>
  );
}
