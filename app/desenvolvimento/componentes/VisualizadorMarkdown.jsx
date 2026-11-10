'use client';

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useTema } from './ProvedorTema';

export default function VisualizadorMarkdown({ conteudo }) {
  const { temaEfetivo } = useTema();
  const estiloTema = temaEfetivo === 'escuro' ? 'prose-invert' : '';

  return (
    <div className={`prose prose-slate max-w-none overflow-x-auto wrap-break-word prose-a:text-indigo-500 ${estiloTema}`}>
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{conteudo}</ReactMarkdown>
    </div>
  );
}
