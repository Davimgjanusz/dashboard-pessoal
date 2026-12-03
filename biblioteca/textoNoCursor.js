// Insere um trecho na posição do cursor de um <textarea>, preservando o que já
// estava escrito e deixando o cursor logo depois do trecho inserido.
export function inserirNoCursor(elemento, trecho, textoAtual) {
  if (!elemento) return `${textoAtual}${textoAtual.endsWith('\n') || textoAtual === '' ? '' : '\n'}${trecho}`;

  const inicio = elemento.selectionStart ?? textoAtual.length;
  const fim = elemento.selectionEnd ?? textoAtual.length;
  const antes = textoAtual.slice(0, inicio);
  const depois = textoAtual.slice(fim);

  // Garante que a imagem fique em uma linha própria, como o Markdown espera.
  const prefixo = antes === '' || antes.endsWith('\n') ? '' : '\n';
  const sufixo = depois.startsWith('\n') || depois === '' ? '' : '\n';
  const novoTexto = `${antes}${prefixo}${trecho}${sufixo}${depois}`;

  const posicaoFinal = antes.length + prefixo.length + trecho.length;
  // O cursor só pode ser movido depois que o React atualizar o valor do campo.
  requestAnimationFrame(() => {
    elemento.focus();
    elemento.setSelectionRange(posicaoFinal, posicaoFinal);
  });

  return novoTexto;
}

// Monta a marcação de imagem do Markdown, escapando o que quebraria a sintaxe.
export function marcacaoDeImagem(nome, url) {
  const descricao = nome.replace(/[[\]]/g, '').trim() || 'imagem';
  return `![${descricao}](${url})`;
}
