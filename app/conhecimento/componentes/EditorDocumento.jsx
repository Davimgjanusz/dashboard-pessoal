'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, ImagePlus, LoaderCircle, Save, Trash2, X } from 'lucide-react';
import { toast } from 'react-toastify';
import SeletorImagemMarkdown from '@/app/componentes/SeletorImagemMarkdown';
import VisualizadorMarkdown from '@/app/componentes/VisualizadorMarkdown';
import { inserirNoCursor, marcacaoDeImagem } from '@/biblioteca/textoNoCursor';
import { useConfirmacao } from '@/app/componentes/ProvedorConfirmacao';
import { executarAcao } from '@/biblioteca/executarAcao';
import { atualizarDocumento, criarDocumento, excluirDocumento } from '../actions';

const MODOS = [
  { valor: 'editar', rotulo: 'Editar' },
  { valor: 'visualizar', rotulo: 'Visualizar' },
];

function baixarMarkdown(titulo, conteudo) {
  const nome = titulo
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const arquivo = new Blob([conteudo], { type: 'text/markdown;charset=utf-8' });
  const endereco = URL.createObjectURL(arquivo);
  const link = document.createElement('a');
  link.href = endereco;
  link.download = `${nome || 'documento'}.md`;
  link.click();
  URL.revokeObjectURL(endereco);
}

// Escreve um documento da matéria em Markdown. Quando `documento` é nulo, cria um novo.
export default function EditorDocumento({
  materiaId,
  documento,
  aoEnviarImagem,
  aoSalvar,
  aoExcluir,
  aoFechar,
  aoMudarRascunho,
}) {
  const confirmar = useConfirmacao();
  const [modo, definirModo] = useState('editar');
  const [titulo, definirTitulo] = useState(documento?.titulo ?? '');
  const [conteudo, definirConteudo] = useState(documento?.conteudo ?? '');
  const [salvando, definirSalvando] = useState(false);
  const [seletorAberto, definirSeletorAberto] = useState(false);
  const [colando, definirColando] = useState(false);
  const campoConteudo = useRef(null);

  function inserirMarcacao(marcacao) {
    definirConteudo((atual) => inserirNoCursor(campoConteudo.current, marcacao, atual));
  }

  // Envia a imagem para esta matéria e devolve o que o seletor precisa:
  // o nome e o endereço fixo que vai dentro do Markdown.
  async function enviarImagemNova(arquivo) {
    if (!aoEnviarImagem) return null;
    const criada = await aoEnviarImagem(arquivo);
    return criada ? { nome: criada.nome, url: `/conhecimento/arquivo/${criada.id}` } : null;
  }

  // Colar um print direto no texto: a imagem é enviada e já entra como Markdown.
  async function aoColar(evento) {
    const arquivo = [...(evento.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
    if (!arquivo || !aoEnviarImagem) return;

    evento.preventDefault();
    definirColando(true);
    const criada = await enviarImagemNova(arquivo);
    definirColando(false);
    if (criada) inserirMarcacao(marcacaoDeImagem(criada.nome, criada.url));
  }

  const alterado = titulo !== (documento?.titulo ?? '') || conteudo !== (documento?.conteudo ?? '');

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
          <div className="flex rounded-md border border-borda">
            {MODOS.map(({ valor, rotulo }) => (
              <button
                key={valor}
                type="button"
                aria-pressed={modo === valor}
                onClick={() => definirModo(valor)}
                className={`cursor-pointer px-2.5 py-1 text-xs font-medium transition-colors first:rounded-l-md last:rounded-r-md ${
                  modo === valor ? 'bg-destaque-suave text-texto' : 'text-texto-fraco hover:text-texto'
                }`}
              >
                {rotulo}
              </button>
            ))}
          </div>
          <button type="button" className="botao-secundario" onClick={() => definirSeletorAberto(true)} disabled={colando}>
            {colando ? (
              <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <ImagePlus className="size-3.5" aria-hidden="true" />
            )}
            Imagem
          </button>
          <button type="submit" className="botao-primario" disabled={salvando}>
            {salvando ? (
              <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="size-3.5" aria-hidden="true" />
            )}
            Salvar
          </button>
          <button type="button" className="botao-secundario" onClick={() => baixarMarkdown(titulo || 'documento', conteudo)}>
            <Download className="size-3.5" aria-hidden="true" />
            Baixar .md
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

      <div className="cartao-corpo space-y-4">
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

        <div>
          <label htmlFor="documento-conteudo" className={`rotulo-campo ${modo === 'editar' ? '' : 'sr-only'}`}>
            Conteúdo em Markdown
          </label>
          {/* O campo fica oculto, e não desmontado, para não perder o texto ao alternar o modo. */}
          <textarea
            id="documento-conteudo"
            ref={campoConteudo}
            onPaste={aoColar}
            rows={18}
            hidden={modo !== 'editar'}
            className="campo-entrada font-mono text-xs"
            placeholder="# Escreva aqui…"
            value={conteudo}
            onChange={(evento) => definirConteudo(evento.target.value)}
          />
          {modo === 'visualizar' &&
            (conteudo.trim() ? (
              <div className="min-h-80 rounded-md border border-borda p-4">
                <VisualizadorMarkdown conteudo={conteudo} />
              </div>
            ) : (
              <div className="estado-vazio text-center text-sm text-texto-fraco">Este documento ainda está vazio.</div>
            ))}
        </div>
      </div>

      {seletorAberto && (
        <SeletorImagemMarkdown
          aoEnviar={enviarImagemNova}
          aoInserir={inserirMarcacao}
          aoFechar={() => definirSeletorAberto(false)}
        />
      )}
    </form>
  );
}
