'use client';

import { useEffect } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import { montarExtensoes } from './extensoesEditor';

// Leitura do documento: mesmo conteúdo do editor, sem barra de ferramentas e
// sem possibilidade de alterar. Passar pelo mesmo esquema do editor também
// descarta qualquer marcação estranha que tenha vindo de uma colagem.
export default function VisualizadorRico({ conteudo }) {
  const editor = useEditor({
    immediatelyRender: false,
    editable: false,
    extensions: montarExtensoes(),
    content: conteudo || '',
    editorProps: {
      attributes: { class: 'leitura-rica prose prose-sm max-w-none' },
    },
  });

  useEffect(() => {
    if (editor && (conteudo || '') !== editor.getHTML()) {
      editor.commands.setContent(conteudo || '', { emitUpdate: false });
    }
  }, [editor, conteudo]);

  if (!editor) return <div className="h-40 animate-pulse" aria-hidden="true" />;

  return <EditorContent editor={editor} />;
}
