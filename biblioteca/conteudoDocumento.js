import { marked } from 'marked';
import TurndownService from 'turndown';

// Documentos antigos foram escritos em Markdown; os novos são HTML, porque
// cor, fonte e tamanho de letra não existem em Markdown puro.
// Esta função reconhece o formato e devolve sempre HTML para o editor.
export function paraHtml(conteudo) {
  const texto = (conteudo ?? '').trim();
  if (texto === '') return '';

  // Se já tem marcação HTML de bloco, veio do editor visual.
  if (/<(p|h[1-6]|ul|ol|li|blockquote|pre|img|table|div|hr|strong|em)\b/i.test(texto)) return texto;

  return marked.parse(texto, { async: false, breaks: true, gfm: true });
}

// Reconhece se o conteúdo já é HTML (veio do editor visual).
export function ehHtml(conteudo) {
  return /<(p|h[1-6]|ul|ol|li|blockquote|pre|img|table|div|hr|strong|em)\b/i.test((conteudo ?? '').trim());
}

// Caminho inverso: a spec é entregue a outro agente, então copiar e baixar
// precisam sair em Markdown mesmo quando o texto foi editado no editor visual.
// Cor, fonte e tamanho se perdem aqui: o Markdown não tem como representá-los.
export function paraMarkdown(conteudo) {
  const texto = (conteudo ?? '').trim();
  if (texto === '' || !ehHtml(texto)) return texto;

  const conversor = new TurndownService({
    headingStyle: 'atx',
    codeBlockStyle: 'fenced',
    bulletListMarker: '-',
    emDelimiter: '*',
  });
  return limparEscapeDeTitulos(conversor.turndown(texto));
}

// O turndown escapa o ponto dos títulos numerados ("## 1. Visão geral" sai como
// "## 1\. Visão geral") para não confundir com lista ordenada. Em um título isso
// nunca é ambíguo, então limpamos o escape para o Markdown sair legível.
function limparEscapeDeTitulos(markdown) {
  return markdown.replace(/^(#{1,6} .*)$/gm, (linha) => linha.replace(/\\([.)\-+*_`[\]#])/g, '$1'));
}

// Um documento vazio no editor visual vira "<p></p>": não vale como conteúdo.
export function estaVazio(html) {
  return (html ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, '')
    .trim() === '';
}

// Arquivo para baixar: HTML completo, legível fora do dashboard.
export function montarArquivoHtml(titulo, conteudoHtml) {
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titulo.replace(/[<>&]/g, '')}</title>
<style>
  body { max-width: 46rem; margin: 2rem auto; padding: 0 1rem; line-height: 1.6;
         font-family: ui-sans-serif, system-ui, sans-serif; color: #191613; }
  img { max-width: 100%; height: auto; }
  pre { background: #f3efe8; padding: .75rem; border-radius: 6px; overflow-x: auto; }
  code { background: #f3efe8; padding: .1rem .3rem; border-radius: 4px; }
  blockquote { border-left: 3px solid #cdc5b6; margin: 0; padding-left: 1rem; color: #4c463d; }
</style>
</head>
<body>
<h1>${titulo.replace(/[<>&]/g, '')}</h1>
${conteudoHtml}
</body>
</html>`;
}
