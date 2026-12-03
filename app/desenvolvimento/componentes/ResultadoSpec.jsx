'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, ImagePlus, LoaderCircle, Save, Undo2, X } from 'lucide-react';
import { toast } from 'react-toastify';
import SeletorImagemMarkdown from '@/app/componentes/SeletorImagemMarkdown';
import VisualizadorMarkdown from '@/app/componentes/VisualizadorMarkdown';
import { inserirNoCursor } from '@/biblioteca/textoNoCursor';
import { useConfirmacao } from '@/app/componentes/ProvedorConfirmacao';
import { executarAcao } from '@/biblioteca/executarAcao';
import { atualizarConteudoSpec } from '../actions';
import { MODELOS_GEMINI, obterRotulo } from '../constantes';

const MODOS = [
  { valor: false, rotulo: 'Visualizar' },
  { valor: true, rotulo: 'Editar' },
];

export function baixarMarkdown(titulo, conteudo) {
  const nome = (titulo ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const arquivo = new Blob([conteudo], { type: 'text/markdown;charset=utf-8' });
  const endereco = URL.createObjectURL(arquivo);
  const link = document.createElement('a');
  link.href = endereco;
  link.download = nome ? `spec-${nome}.md` : 'spec.md';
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
  const campoConteudo = useRef(null);
  const [seletorAberto, definirSeletorAberto] = useState(false);
  const alterado = rascunho !== spec.conteudo;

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
    <section className="cartao" aria-label="Spec gerada">
      <div className="cartao-cabecalho">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold wrap-anywhere text-texto">{spec.titulo}</h2>
          <p className="meta mt-0.5">
            {spec.modelo ? obterRotulo(MODELOS_GEMINI, spec.modelo) : 'Modelo não registrado'}
            {alterado && ' · alterações não salvas'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex rounded-md border border-borda">
            {MODOS.map(({ valor, rotulo }) => (
              <button
                key={rotulo}
                type="button"
                aria-pressed={editando === valor}
                onClick={() => definirEditando(valor)}
                className={`cursor-pointer px-2.5 py-1 text-xs font-medium transition-colors first:rounded-l-md last:rounded-r-md ${
                  editando === valor ? 'bg-destaque-suave text-texto' : 'text-texto-fraco hover:text-texto'
                }`}
              >
                {rotulo}
              </button>
            ))}
          </div>

          {editando && (
            <>
              <button type="button" className="botao-primario" onClick={salvar} disabled={!alterado || !spec.id || salvando}>
                {salvando ? (
                  <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="size-3.5" aria-hidden="true" />
                )}
                Salvar
              </button>
              <button type="button" className="botao-secundario" onClick={() => definirSeletorAberto(true)}>
                <ImagePlus className="size-3.5" aria-hidden="true" />
                Imagem
              </button>
              <button type="button" className="botao-secundario" onClick={descartar} disabled={!alterado}>
                <Undo2 className="size-3.5" aria-hidden="true" />
                Descartar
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

      <div className="cartao-corpo">
        {editando ? (
          <div className="space-y-2">
            <label htmlFor="editor-spec" className="sr-only">
              Conteúdo da spec em Markdown
            </label>
            <textarea
              id="editor-spec"
              ref={campoConteudo}
              rows={26}
              className="campo-entrada font-mono text-xs"
              value={rascunho}
              onChange={(evento) => definirRascunho(evento.target.value)}
            />
            {!spec.id && (
              <p className="texto-apoio">Esta spec não foi salva no banco, então não é possível salvar as alterações.</p>
            )}
          </div>
        ) : (
          <VisualizadorMarkdown conteudo={rascunho} />
        )}
      </div>

      {seletorAberto && (
        <SeletorImagemMarkdown
          aoInserir={(marcacao) =>
            definirRascunho((atual) => inserirNoCursor(campoConteudo.current, marcacao, atual))
          }
          aoFechar={() => definirSeletorAberto(false)}
        />
      )}
    </section>
  );
}
