import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

// As cores do Markdown vêm das variáveis do tema, definidas em estilos-globais.css.
export default function VisualizadorMarkdown({ conteudo }) {
  return (
    <div className="prose prose-sm max-w-none overflow-x-auto wrap-break-word">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{conteudo}</ReactMarkdown>
    </div>
  );
}
