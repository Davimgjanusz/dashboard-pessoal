'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, LoaderCircle, Maximize2, Pencil, Save, Undo2, X } from 'lucide-react';
import { toast } from 'react-toastify';
import EditorRico from '@/app/componentes/EditorRico';
import VisualizadorRico from '@/app/componentes/VisualizadorRico';
import BotaoPdf from '@/app/componentes/BotaoPdf';
import LeitorTelaCheia from '@/app/componentes/LeitorTelaCheia';
import { useConfirmacao } from '@/app/componentes/ProvedorConfirmacao';
import { paraHtml, paraMarkdown } from '@/biblioteca/conteudoDocumento';
import { executarAcao } from '@/biblioteca/executarAcao';
import { atualizarConteudoSpec } from '../actions';
import { MODELOS_GEMINI, obterRotulo } from '../constantes';

// A spec é entregue a outro agente, então o arquivo sai sempre em Markdown,
// mesmo quando foi editada no editor visual.
export function baixarMarkdown(titulo, conteudo) {
  const nome = (titulo ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const arquivo = new Blob([paraMarkdown(conteudo)], { type: 'text/markdown;charset=utf-8' });
  const endereco = URL.createObjectURL(arquivo);
  const link = document.createElement('a');
  link.href = endereco;
  link.download = nome ? `spec-${nome}.md` : 'spec.md';
  link.click();
  URL.revokeObjectURL(endereco);
}

export default function ResultadoSpec({ spec, modo, aoEditar, aoConteudoSalvo, aoFechar, aoMudarRascunho }) {
  const confirmar = useConfirmacao();
  const conteudoInicial = useMemo(() => paraHtml(spec.conteudo), [spec.conteudo]);

  const [rascunho, definirRascunho] = useState(conteudoInicial);
  const [salvando, definirSalvando] = useState(false);
  const [copiou, definirCopiou] = useState(false);
  const [telaCheia, definirTelaCheia] = useState(false);
  const temporizadorCopia = useRef(null);

  const editando = modo === 'edicao';
  const rotuloDoModelo = spec.modelo ? obterRotulo(MODELOS_GEMINI, spec.modelo) : 'Modelo não registrado';
  const alterado = rascunho !== conteudoInicial;

  useEffect(() => {
    aoMudarRascunho?.(alterado);
  }, [alterado, aoMudarRascunho]);

  useEffect(
    () => () => {
      clearTimeout(temporizadorCopia.current);
      aoMudarRascunho?.(false);
    },
    [aoMudarRascunho],
  );

  useEffect(() => {
    if (!alterado) return undefined;
    function avisarSaida(evento) {
      evento.preventDefault();
    }
    window.addEventListener('beforeunload', avisarSaida);
    return () => window.removeEventListener('beforeunload', avisarSaida);
  }, [alterado]);

  async function salvar() {
    if (!spec.id) return;
    definirSalvando(true);
    const resultado = await executarAcao(atualizarConteudoSpec, spec.id, rascunho);
    definirSalvando(false);
    if (!resultado.sucesso) return;

    aoConteudoSalvo(spec.id, resultado.dados.spec_gerado);
    toast.success('Spec salva.');
  }

  async function descartar() {
    const confirmou = await confirmar({
      titulo: 'Descartar alterações?',
      mensagem: 'As mudanças feitas nesta spec que ainda não foram salvas serão perdidas.',
      textoConfirmar: 'Descartar',
      perigoso: true,
    });
    if (!confirmou) return;
    definirRascunho(conteudoInicial);
  }

  async function fechar() {
    if (alterado) {
      const confirmou = await confirmar({
        titulo: 'Fechar sem salvar?',
        mensagem: 'Há alterações nesta spec que ainda não foram salvas. Se fechar agora, elas serão perdidas.',
        textoConfirmar: 'Fechar',
        perigoso: true,
      });
      if (!confirmou) return;
    }
    aoFechar?.();
  }

  // Copia em Markdown: é o formato que outro agente consegue ler.
  async function copiar() {
    try {
      await navigator.clipboard.writeText(paraMarkdown(rascunho));
      definirCopiou(true);
      clearTimeout(temporizadorCopia.current);
      temporizadorCopia.current = setTimeout(() => definirCopiou(false), 2000);
    } catch {
      toast.error('Não foi possível copiar. Selecione o texto e copie manualmente.');
    }
  }

  return (
    <section className="cartao" aria-label={editando ? 'Editar spec' : 'Spec gerada'}>
      <div className="cartao-cabecalho">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold wrap-anywhere text-texto">{spec.titulo}</h2>
          <p className="meta mt-0.5">
            {rotuloDoModelo}
            {alterado && ' · alterações não salvas'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {editando ? (
            <>
              <button type="button" className="botao-primario" onClick={salvar} disabled={!alterado || !spec.id || salvando}>
                {salvando ? (
                  <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="size-3.5" aria-hidden="true" />
                )}
                Salvar
              </button>
              <button type="button" className="botao-secundario" onClick={descartar} disabled={!alterado}>
                <Undo2 className="size-3.5" aria-hidden="true" />
                Descartar
              </button>
            </>
          ) : (
            <>
              <button type="button" className="botao-secundario" onClick={() => definirTelaCheia(true)}>
                <Maximize2 className="size-3.5" aria-hidden="true" />
                Tela cheia
              </button>
              <BotaoPdf titulo={spec.titulo} conteudo={rascunho} subtitulo={rotuloDoModelo} />
              <button type="button" className="botao-secundario" onClick={() => aoEditar(spec.id)}>
                <Pencil className="size-3.5" aria-hidden="true" />
                Editar
              </button>
            </>
          )}

          <button type="button" className="botao-secundario" onClick={copiar}>
            {copiou ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
            {copiou ? 'Copiado' : 'Copiar'}
          </button>
          <button type="button" className="botao-secundario" onClick={() => baixarMarkdown(spec.titulo, rascunho)}>
            <Download className="size-3.5" aria-hidden="true" />
            Baixar Arquivo .md
          </button>
          {aoFechar && (
            <button type="button" className="botao-icone" aria-label="Fechar spec" onClick={fechar}>
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {telaCheia && (
        <LeitorTelaCheia
          titulo={spec.titulo}
          subtitulo={rotuloDoModelo}
          conteudo={rascunho}
          aoEditar={editando ? undefined : () => { definirTelaCheia(false); aoEditar(spec.id); }}
          aoFechar={() => definirTelaCheia(false)}
        />
      )}

      <div className="cartao-corpo">
        {editando ? (
          <>
            <EditorRico valor={rascunho} aoMudar={definirRascunho} placeholder="Conteúdo da spec…" />
            {!spec.id && (
              <p className="texto-apoio mt-2">Esta spec não foi salva no banco, então não é possível salvar as alterações.</p>
            )}
            <p className="texto-apoio mt-2">
              Copiar e baixar continuam saindo em Markdown, para outro agente conseguir ler. Cor, fonte e tamanho não
              sobrevivem a essa conversão.
            </p>
          </>
        ) : (
          <VisualizadorRico conteudo={rascunho} />
        )}
      </div>
    </section>
  );
}
