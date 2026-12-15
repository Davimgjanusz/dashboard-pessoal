// Exportar PDF sem biblioteca extra: montamos uma página de impressão em um
// quadro escondido e chamamos a impressão do próprio navegador, onde a pessoa
// escolhe "Salvar como PDF". O texto sai selecionável e as imagens vêm junto.

const LIMITE_ESPERA_MS = 10000;

function escaparTexto(texto) {
  return (texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function semAcento(texto) {
  return (texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

// Se o próprio conteúdo já começa com o título (specs costumam começar com
// "# Título"), não repetimos o título na capa da impressão.
export function conteudoJaTemOTitulo(conteudoHtml, titulo) {
  const primeiro = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(conteudoHtml ?? '');
  if (!primeiro) return false;
  const textoDoTitulo = primeiro[1].replace(/<[^>]*>/g, '');
  return semAcento(textoDoTitulo) === semAcento(titulo);
}

// Página pronta para impressão: margens de folha A4, quebras de página
// cuidadas e tipografia de leitura.
export function montarPaginaImpressao(titulo, conteudoHtml, { subtitulo } = {}) {
  const tituloSeguro = escaparTexto(titulo);
  const capa = conteudoJaTemOTitulo(conteudoHtml, titulo)
    ? ''
    : `<h1 class="titulo-impressao">${tituloSeguro}</h1>`;
  const linhaApoio = subtitulo ? `<p class="apoio-impressao">${escaparTexto(subtitulo)}</p>` : '';

  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<base href="${window.location.origin}/">
<title>${tituloSeguro}</title>
<style>
  @page { size: A4; margin: 2cm 1.8cm; }

  * { box-sizing: border-box; }

  body {
    margin: 0;
    color: #16130f;
    background: #fff;
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 11.5pt;
    line-height: 1.6;
  }

  h1, h2, h3, h4, h5, h6 {
    font-family: ui-sans-serif, system-ui, 'Segoe UI', sans-serif;
    line-height: 1.25;
    margin: 1.4em 0 0.5em;
    break-after: avoid;
    page-break-after: avoid;
  }

  h1 { font-size: 20pt; }
  h2 { font-size: 15pt; }
  h3 { font-size: 13pt; }

  .titulo-impressao { margin-top: 0; }

  .apoio-impressao {
    margin: -0.6em 0 1.6em;
    font-family: ui-sans-serif, system-ui, 'Segoe UI', sans-serif;
    font-size: 9.5pt;
    color: #6b6155;
  }

  p, ul, ol, blockquote, pre, table { margin: 0 0 0.9em; }

  ul, ol { padding-left: 1.4em; }

  li { margin-bottom: 0.25em; }

  img {
    max-width: 100%;
    height: auto;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  pre {
    font-family: ui-monospace, 'Cascadia Code', Consolas, monospace;
    font-size: 9.5pt;
    line-height: 1.45;
    background: #f5f2ec;
    border: 1px solid #e2dbd0;
    border-radius: 4px;
    padding: 0.7em 0.9em;
    white-space: pre-wrap;
    word-break: break-word;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  code {
    font-family: ui-monospace, 'Cascadia Code', Consolas, monospace;
    font-size: 9.5pt;
  }

  pre code { background: none; padding: 0; }

  :not(pre) > code {
    background: #f5f2ec;
    border-radius: 3px;
    padding: 0.1em 0.3em;
  }

  blockquote {
    border-left: 3px solid #cdc5b6;
    margin-left: 0;
    padding-left: 1em;
    color: #4c463d;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  table { border-collapse: collapse; width: 100%; font-size: 10pt; }

  th, td { border: 1px solid #ddd5c8; padding: 0.4em 0.6em; text-align: left; }

  th { background: #f5f2ec; }

  hr { border: 0; border-top: 1px solid #ddd5c8; margin: 1.6em 0; }

  a { color: #8a4a22; }

  mark { background: #fdf3c4; }
</style>
</head>
<body>
${capa}
${linhaApoio}
${conteudoHtml ?? ''}
</body>
</html>`;
}

// Espera as imagens e as fontes para a impressão não sair com buracos.
// Nunca bloqueia para sempre: uma imagem quebrada não pode travar a exportação.
function esperarConteudoPronto(documento) {
  const imagens = Array.from(documento.images ?? []).map(
    (imagem) =>
      imagem.complete ||
      new Promise((resolver) => {
        imagem.addEventListener('load', resolver, { once: true });
        imagem.addEventListener('error', resolver, { once: true });
      }),
  );

  const fontes = documento.fonts?.ready ?? Promise.resolve();
  const limite = new Promise((resolver) => setTimeout(resolver, LIMITE_ESPERA_MS));

  return Promise.race([Promise.all([...imagens, fontes]), limite]);
}

// Abre a impressão do navegador com o documento já formatado.
export async function exportarPdf(titulo, conteudoHtml, opcoes = {}) {
  const quadro = document.createElement('iframe');
  quadro.setAttribute('aria-hidden', 'true');
  quadro.setAttribute('title', 'Documento para impressão');
  quadro.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;opacity:0;border:0;';
  document.body.appendChild(quadro);

  function remover() {
    if (quadro.parentNode) quadro.remove();
  }

  try {
    const documento = quadro.contentDocument;
    documento.open();
    documento.write(montarPaginaImpressao(titulo, conteudoHtml, opcoes));
    documento.close();

    await esperarConteudoPronto(documento);

    // A janela de impressão é modal: o navegador só devolve o controle depois
    // que a pessoa salva ou cancela. Por isso a limpeza vem no fim.
    quadro.contentWindow.focus();
    quadro.contentWindow.print();
  } finally {
    // Alguns navegadores só desenham a prévia depois do print(): remover o
    // quadro na hora deixaria a janela em branco.
    setTimeout(remover, 1000);
  }
}
