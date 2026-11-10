'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, LoaderCircle, Save, Undo2, X } from 'lucide-react';
import { toast } from 'react-toastify';
import { atualizarConteudoSpec } from '../actions';
import { MODELOS_GEMINI, obterRotulo } from '../constantes';
import { executarAcao } from '../executarAcao';
import { useConfirmacao } from './ProvedorConfirmacao';
import VisualizadorMarkdown from './VisualizadorMarkdown';

function gerarNomeArquivo(titulo) {
  const tituloNormalizado = (titulo ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return tituloNormalizado ? `spec-${tituloNormalizado}.md` : 'spec.md';
}

export function baixarMarkdown(titulo, conteudo) {
  const arquivo = new Blob([conteudo], { type: 'text/markdown;charset=utf-8' });
  const endereco = URL.createObjectURL(arquivo);
  const link = document.createElement('a');
  link.href = endereco;
  link.download = gerarNomeArquivo(titulo);
  link.click();
  URL.revokeObjectURL(endereco);
}

// Mostra uma spec com modo de leitura e modo de edição. Quem usa o componente
// recebe aviso (aoMudarRascunho) para proteger as alterações não salvas.
export default function ResultadoSpec({ spec, aoConteudoSalvo, aoFechar, aoMudarRascunho }) {
  const confirmar = useConfirmacao();
  const [editando, definirEditando] = useState(false);
  const [rascunho, definirRascunho] = useState(spec.conteudo);
  const [salvando, definirSalvando] = useState(false);
  const [copiou, definirCopiou] = useState(false);
  const temporizadorCopia = useRef(null);
  const alterado = rascunho !== spec.conteudo;

  useEffect(() => {
    aoMudarRascunho?.(alterado);
  }, [alterado, aoMudarRascunho]);

  useEffect(() => () => {
    clearTimeout(temporizadorCopia.current);
    aoMudarRascunho?.(false);
  }, [aoMudarRascunho]);

  // Avisa o navegador antes de fechar a aba com alterações não salvas.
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
    definirEditando(false);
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
    definirRascunho(spec.conteudo);
    definirEditando(false);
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

  async function copiar() {
    try {
      await navigator.clipboard.writeText(rascunho);
      definirCopiou(true);
      clearTimeout(temporizadorCopia.current);
      temporizadorCopia.current = setTimeout(() => definirCopiou(false), 2000);
    } catch {
      toast.error('Não foi possível copiar. Selecione o texto e copie manualmente.');
    }
  }

  return (
    <section className="cartao p-5" aria-label="Spec gerada">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold wrap-anywhere text-slate-100">{spec.titulo}</h2>
          {spec.modelo && (
            <p className="text-xs text-slate-500">Modelo: {obterRotulo(MODELOS_GEMINI, spec.modelo)}</p>
          )}
          {alterado && <p className="text-xs font-medium text-amber-400">Alterações não salvas</p>}
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="flex rounded-lg border border-slate-700 p-0.5">
            {[
              { valor: false, rotulo: 'Visualizar' },
              { valor: true, rotulo: 'Editar' },
            ].map(({ valor, rotulo }) => (
              <button
                key={rotulo}
                type="button"
                aria-pressed={editando === valor}
                onClick={() => definirEditando(valor)}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  editando === valor ? 'bg-slate-700 text-slate-50' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {rotulo}
              </button>
            ))}
          </div>
          {editando && (
            <>
              <button
                type="button"
                className="botao-primario"
                onClick={salvar}
                disabled={!alterado || !spec.id || salvando}
              >
                {salvando ? (
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="size-4" aria-hidden="true" />
                )}
                Salvar
              </button>
              <button type="button" className="botao-secundario" onClick={descartar} disabled={!alterado}>
                <Undo2 className="size-4" aria-hidden="true" />
                Descartar
              </button>
            </>
          )}
          <button type="button" className="botao-secundario" onClick={copiar}>
            {copiou ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
            {copiou ? 'Copiado' : 'Copiar'}
          </button>
          <button type="button" className="botao-secundario" onClick={() => baixarMarkdown(spec.titulo, rascunho)}>
            <Download className="size-4" aria-hidden="true" />
            Baixar Arquivo .md
          </button>
          {aoFechar && (
            <button type="button" className="botao-perigo" aria-label="Fechar spec" onClick={fechar}>
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {editando ? (
        <div className="space-y-2">
          <label htmlFor="editor-spec" className="sr-only">
            Conteúdo da spec em Markdown
          </label>
          <textarea
            id="editor-spec"
            rows={24}
            className="campo-entrada font-mono text-xs leading-relaxed"
            value={rascunho}
            onChange={(evento) => definirRascunho(evento.target.value)}
          />
          {!spec.id && (
            <p className="text-xs text-slate-500">
              Esta spec não foi salva no banco, então não é possível salvar as alterações.
            </p>
          )}
        </div>
      ) : (
        <VisualizadorMarkdown conteudo={rascunho} />
      )}
    </section>
  );
}
