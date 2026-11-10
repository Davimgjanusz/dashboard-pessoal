// Converte um id (número ou texto) em texto. A raiz do diretório (null) vira ''.
export function chaveDeId(valor) {
  return valor === null || valor === undefined ? '' : String(valor);
}

// Lista as pastas do caminho até a pasta indicada, da raiz até ela.
export function montarTrilha(pastas, pastaId) {
  const trilha = [];
  let atual = pastas.find((pasta) => chaveDeId(pasta.id) === chaveDeId(pastaId));
  while (atual) {
    trilha.unshift(atual);
    const idPai = chaveDeId(atual.pasta_pai_id);
    atual = pastas.find((pasta) => chaveDeId(pasta.id) === idPai);
  }
  return trilha;
}

export function caminhoDaPasta(pastas, pastaId) {
  return montarTrilha(pastas, pastaId)
    .map((pasta) => pasta.nome)
    .join(' / ');
}

export function caminhoDoArquivo(pastas, arquivo) {
  const caminhoPasta = caminhoDaPasta(pastas, arquivo.pasta_id);
  return caminhoPasta ? `${caminhoPasta} / ${arquivo.nome}` : arquivo.nome;
}

export function ordenarPorNome(a, b) {
  return a.nome.localeCompare(b.nome, 'pt-BR');
}

// Remove acentos e diferenças de maiúsculas para comparar textos em buscas.
export function normalizarTexto(texto) {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}
