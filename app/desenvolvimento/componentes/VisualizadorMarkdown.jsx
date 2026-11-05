import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export default function VisualizadorMarkdown({ conteudo }) {
  return (
    <div className="prose prose-invert prose-slate max-w-none overflow-x-auto wrap-break-word prose-a:text-indigo-400">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{conteudo}</ReactMarkdown>
    </div>
  );
}
