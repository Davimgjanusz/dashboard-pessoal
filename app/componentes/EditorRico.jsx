'use client';

import { useCallback, useEffect, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Code2,
  Eraser,
  Highlighter,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Palette,
  Quote,
  Redo2,
  Strikethrough,
  Underline as SublinhadoIcone,
  Undo2,
} from 'lucide-react';
import SeletorImagemMarkdown from './SeletorImagemMarkdown';
import { montarExtensoes } from './extensoesEditor';

const FONTES = [
  { valor: '', rotulo: 'Fonte padrão' },
  { valor: 'ui-sans-serif, system-ui, sans-serif', rotulo: 'Sem serifa' },
  { valor: 'Georgia, Cambria, serif', rotulo: 'Com serifa' },
  { valor: 'ui-monospace, Consolas, monospace', rotulo: 'Monoespaçada' },
];

const TAMANHOS = ['', '12px', '14px', '16px', '18px', '20px', '24px', '32px'];

const CORES_TEXTO = [
  { valor: '#191613', nome: 'Preto' },
  { valor: '#4c463d', nome: 'Cinza' },
  { valor: '#a32c22', nome: 'Vermelho' },
  { valor: '#9a4f23', nome: 'Terracota' },
  { valor: '#8a6310', nome: 'Âmbar' },
  { valor: '#2e6b41', nome: 'Verde' },
  { valor: '#1f5f8b', nome: 'Azul' },
  { valor: '#5b3a8b', nome: 'Roxo' },
];

const CORES_MARCA = [
  { valor: '#ffe9a8', nome: 'Amarelo' },
  { valor: '#cdebc5', nome: 'Verde' },
  { valor: '#c7e2f5', nome: 'Azul' },
  { valor: '#f7d4cf', nome: 'Rosa' },
  { valor: '#e6ddf5', nome: 'Lilás' },
  { valor: '#e8e2d6', nome: 'Areia' },
];

const BLOCOS = [
  { valor: 'paragrafo', rotulo: 'Texto normal' },
  { valor: '1', rotulo: 'Título 1' },
  { valor: '2', rotulo: 'Título 2' },
  { valor: '3', rotulo: 'Título 3' },
];

function Botao({ rotulo, ativo, aoClicar, desabilitado, children }) {
  return (
    <button
      type="button"
      title={rotulo}
      aria-label={rotulo}
      aria-pressed={ativo}
      disabled={desabilitado}
      onClick={aoClicar}
      className={`botao-icone ${ativo ? 'bg-destaque-suave text-texto' : ''}`}
    >
      {children}
    </button>
  );
}

function Separador() {
  return <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-borda" />;
}

// Paleta curta em vez do seletor de cor do sistema: é mais rápido de usar,
// funciona pelo teclado e mantém as cores do documento consistentes.
function MenuCores({ rotulo, Icone, cores, corAtual, aoEscolher, aoRemover }) {
  const [aberto, definirAberto] = useState(false);

  useEffect(() => {
    if (!aberto) return undefined;
    function aoPressionar(evento) {
      if (evento.key === 'Escape') definirAberto(false);
    }
    window.addEventListener('keydown', aoPressionar);
    return () => window.removeEventListener('keydown', aoPressionar);
  }, [aberto]);

  return (
    <span className="relative">
      <button
        type="button"
        title={rotulo}
        aria-label={rotulo}
        aria-expanded={aberto}
        onClick={() => definirAberto((valor) => !valor)}
        className={`botao-icone ${corAtual ? 'bg-destaque-suave text-texto' : ''}`}
      >
        <Icone className="size-4" aria-hidden="true" />
      </button>

      {aberto && (
        <>
          <button
            type="button"
            aria-label="Fechar paleta"
            tabIndex={-1}
            className="fixed inset-0 z-10 cursor-default"
            onClick={() => definirAberto(false)}
          />
          <div
            role="group"
            aria-label={rotulo}
            className="cartao absolute top-full left-0 z-20 mt-1 flex w-44 flex-wrap gap-1 p-2"
            style={{ boxShadow: 'var(--sombra-flutuante)' }}
          >
            {cores.map(({ valor, nome }) => (
              <button
                key={valor}
                type="button"
                title={nome}
                aria-label={nome}
                onClick={() => {
                  aoEscolher(valor);
                  definirAberto(false);
                }}
                className="size-6 cursor-pointer rounded border border-borda-forte"
                style={{ backgroundColor: valor }}
              />
            ))}
            <button
              type="button"
              className="botao-sutil mt-1 w-full px-2 py-1 text-xs"
              onClick={() => {
                aoRemover();
                definirAberto(false);
              }}
            >
              Remover cor
            </button>
          </div>
        </>
      )}
    </span>
  );
}

// Editor visual (WYSIWYG) que guarda HTML: é o que permite cor, fonte e
// tamanho de letra, que o Markdown puro não tem como representar.
export default function EditorRico({ valor, aoMudar, aoEnviarImagem, placeholder = 'Escreva aqui…' }) {
  const [seletorAberto, definirSeletorAberto] = useState(false);
  const [enviandoImagem, definirEnviandoImagem] = useState(false);

  const editor = useEditor({
    // Evita diferença entre servidor e navegador na primeira pintura.
    immediatelyRender: false,
    extensions: montarExtensoes({ placeholder }),
    content: valor || '',
    onUpdate: ({ editor: instancia }) => aoMudar(instancia.getHTML()),
    editorProps: {
      attributes: {
        class: 'conteudo-rico prose prose-sm max-w-none focus:outline-none',
      },
      // Colar um print: a imagem é enviada e entra no texto.
      handlePaste: (vista, evento) => {
        const arquivo = [...(evento.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
        if (!arquivo || !aoEnviarImagem) return false;
        evento.preventDefault();
        enviarEInserir(arquivo);
        return true;
      },
      handleDrop: (vista, evento) => {
        const arquivo = [...(evento.dataTransfer?.files ?? [])].find((f) => f.type.startsWith('image/'));
        if (!arquivo || !aoEnviarImagem) return false;
        evento.preventDefault();
        enviarEInserir(arquivo);
        return true;
      },
    },
  });

  const enviarEInserir = useCallback(
    async (arquivo) => {
      if (!aoEnviarImagem) return;
      definirEnviandoImagem(true);
      const criada = await aoEnviarImagem(arquivo);
      definirEnviandoImagem(false);
      if (criada && editor) editor.chain().focus().setImage({ src: criada.url, alt: criada.nome }).run();
    },
    [aoEnviarImagem, editor],
  );

  // Troca de documento: recarrega o conteúdo sem perder o que está sendo digitado.
  useEffect(() => {
    if (!editor) return;
    const atual = editor.getHTML();
    if ((valor || '') !== atual) editor.commands.setContent(valor || '', { emitUpdate: false });
  }, [editor, valor]);

  if (!editor) {
    return <div className="painel h-96 animate-pulse" aria-hidden="true" />;
  }

  const blocoAtual = editor.isActive('heading', { level: 1 })
    ? '1'
    : editor.isActive('heading', { level: 2 })
      ? '2'
      : editor.isActive('heading', { level: 3 })
        ? '3'
        : 'paragrafo';

  function trocarBloco(valorBloco) {
    const comandos = editor.chain().focus();
    if (valorBloco === 'paragrafo') comandos.setParagraph().run();
    else comandos.toggleHeading({ level: Number(valorBloco) }).run();
  }

  function definirLink() {
    const anterior = editor.getAttributes('link').href ?? '';
    const endereco = window.prompt('Endereço do link (deixe vazio para remover):', anterior);
    if (endereco === null) return;
    if (endereco === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: endereco }).run();
  }

  return (
    <div className="painel overflow-hidden">
      <div role="toolbar" aria-label="Formatação do texto" className="flex flex-wrap items-center gap-0.5 border-b border-borda bg-superficie px-2 py-1.5">
        <Botao rotulo="Desfazer" aoClicar={() => editor.chain().focus().undo().run()} desabilitado={!editor.can().undo()}>
          <Undo2 className="size-4" aria-hidden="true" />
        </Botao>
        <Botao rotulo="Refazer" aoClicar={() => editor.chain().focus().redo().run()} desabilitado={!editor.can().redo()}>
          <Redo2 className="size-4" aria-hidden="true" />
        </Botao>

        <Separador />

        <label htmlFor="bloco-texto" className="sr-only">
          Estilo do parágrafo
        </label>
        <select
          id="bloco-texto"
          className="campo-entrada w-auto py-1 text-xs"
          value={blocoAtual}
          onChange={(evento) => trocarBloco(evento.target.value)}
        >
          {BLOCOS.map(({ valor: v, rotulo }) => (
            <option key={v} value={v}>
              {rotulo}
            </option>
          ))}
        </select>

        <label htmlFor="fonte-texto" className="sr-only">
          Fonte
        </label>
        <select
          id="fonte-texto"
          className="campo-entrada w-auto py-1 text-xs"
          value={editor.getAttributes('textStyle').fontFamily ?? ''}
          onChange={(evento) => {
            const fonte = evento.target.value;
            if (fonte) editor.chain().focus().setFontFamily(fonte).run();
            else editor.chain().focus().unsetFontFamily().run();
          }}
        >
          {FONTES.map(({ valor: v, rotulo }) => (
            <option key={rotulo} value={v}>
              {rotulo}
            </option>
          ))}
        </select>

        <label htmlFor="tamanho-texto" className="sr-only">
          Tamanho da letra
        </label>
        <select
          id="tamanho-texto"
          className="campo-entrada w-auto py-1 text-xs"
          value={editor.getAttributes('textStyle').fontSize ?? ''}
          onChange={(evento) => {
            const tamanho = evento.target.value;
            if (tamanho) editor.chain().focus().setFontSize(tamanho).run();
            else editor.chain().focus().unsetFontSize().run();
          }}
        >
          {TAMANHOS.map((t) => (
            <option key={t || 'padrao'} value={t}>
              {t || 'Tamanho padrão'}
            </option>
          ))}
        </select>

        <Separador />

        <Botao rotulo="Negrito" ativo={editor.isActive('bold')} aoClicar={() => editor.chain().focus().toggleBold().run()}>
          <Bold className="size-4" aria-hidden="true" />
        </Botao>
        <Botao rotulo="Itálico" ativo={editor.isActive('italic')} aoClicar={() => editor.chain().focus().toggleItalic().run()}>
          <Italic className="size-4" aria-hidden="true" />
        </Botao>
        <Botao rotulo="Sublinhado" ativo={editor.isActive('underline')} aoClicar={() => editor.chain().focus().toggleUnderline().run()}>
          <SublinhadoIcone className="size-4" aria-hidden="true" />
        </Botao>
        <Botao rotulo="Tachado" ativo={editor.isActive('strike')} aoClicar={() => editor.chain().focus().toggleStrike().run()}>
          <Strikethrough className="size-4" aria-hidden="true" />
        </Botao>

        <Separador />

        <MenuCores
          rotulo="Cor do texto"
          Icone={Palette}
          cores={CORES_TEXTO}
          corAtual={editor.getAttributes('textStyle').color}
          aoEscolher={(cor) => editor.chain().focus().setColor(cor).run()}
          aoRemover={() => editor.chain().focus().unsetColor().run()}
        />
        <MenuCores
          rotulo="Marca-texto"
          Icone={Highlighter}
          cores={CORES_MARCA}
          corAtual={editor.getAttributes('highlight').color}
          aoEscolher={(cor) => editor.chain().focus().setHighlight({ color: cor }).run()}
          aoRemover={() => editor.chain().focus().unsetHighlight().run()}
        />
        <Botao
          rotulo="Limpar formatação"
          aoClicar={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}
        >
          <Eraser className="size-4" aria-hidden="true" />
        </Botao>

        <Separador />

        <Botao rotulo="Alinhar à esquerda" ativo={editor.isActive({ textAlign: 'left' })} aoClicar={() => editor.chain().focus().setTextAlign('left').run()}>
          <AlignLeft className="size-4" aria-hidden="true" />
        </Botao>
        <Botao rotulo="Centralizar" ativo={editor.isActive({ textAlign: 'center' })} aoClicar={() => editor.chain().focus().setTextAlign('center').run()}>
          <AlignCenter className="size-4" aria-hidden="true" />
        </Botao>
        <Botao rotulo="Alinhar à direita" ativo={editor.isActive({ textAlign: 'right' })} aoClicar={() => editor.chain().focus().setTextAlign('right').run()}>
          <AlignRight className="size-4" aria-hidden="true" />
        </Botao>
        <Botao rotulo="Justificar" ativo={editor.isActive({ textAlign: 'justify' })} aoClicar={() => editor.chain().focus().setTextAlign('justify').run()}>
          <AlignJustify className="size-4" aria-hidden="true" />
        </Botao>

        <Separador />

        <Botao rotulo="Lista com marcadores" ativo={editor.isActive('bulletList')} aoClicar={() => editor.chain().focus().toggleBulletList().run()}>
          <List className="size-4" aria-hidden="true" />
        </Botao>
        <Botao rotulo="Lista numerada" ativo={editor.isActive('orderedList')} aoClicar={() => editor.chain().focus().toggleOrderedList().run()}>
          <ListOrdered className="size-4" aria-hidden="true" />
        </Botao>
        <Botao rotulo="Citação" ativo={editor.isActive('blockquote')} aoClicar={() => editor.chain().focus().toggleBlockquote().run()}>
          <Quote className="size-4" aria-hidden="true" />
        </Botao>
        <Botao rotulo="Código em linha" ativo={editor.isActive('code')} aoClicar={() => editor.chain().focus().toggleCode().run()}>
          <Code className="size-4" aria-hidden="true" />
        </Botao>
        <Botao rotulo="Bloco de código" ativo={editor.isActive('codeBlock')} aoClicar={() => editor.chain().focus().toggleCodeBlock().run()}>
          <Code2 className="size-4" aria-hidden="true" />
        </Botao>
        <Botao rotulo="Linha divisória" aoClicar={() => editor.chain().focus().setHorizontalRule().run()}>
          <Minus className="size-4" aria-hidden="true" />
        </Botao>

        <Separador />

        <Botao rotulo="Link" ativo={editor.isActive('link')} aoClicar={definirLink}>
          <Link2 className="size-4" aria-hidden="true" />
        </Botao>
        <Botao rotulo="Imagem" aoClicar={() => definirSeletorAberto(true)} desabilitado={enviandoImagem}>
          <ImagePlus className="size-4" aria-hidden="true" />
        </Botao>
      </div>

      <EditorContent editor={editor} />

      {seletorAberto && (
        <SeletorImagemMarkdown
          aoEnviar={aoEnviarImagem}
          aoInserir={({ nome, url }) => editor.chain().focus().setImage({ src: url, alt: nome }).run()}
          aoFechar={() => definirSeletorAberto(false)}
        />
      )}
    </div>
  );
}
