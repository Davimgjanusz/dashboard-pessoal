// Tipos de arquivo, limites e utilitários são compartilhados entre os módulos.
export {
  EXTENSOES_ACEITAS,
  FRACAO_ALERTA_ARMAZENAMENTO,
  LIMITE_ARMAZENAMENTO_BYTES,
  LIMITE_BYTES_ARQUIVO,
  TIPOS_ARQUIVO,
  formatarTamanho,
  identificarTipoArquivo,
  normalizarTexto,
  obterRotulo,
} from '@/biblioteca/arquivos';

// Bucket do Supabase Storage onde ficam os arquivos da base de conhecimento.
export const NOME_BUCKET_CONHECIMENTO = 'conhecimento';

// Divisões da base. O valor é gravado na coluna conhecimento_materias.divisao;
// para criar uma divisão nova, basta acrescentar uma linha aqui.
export const DIVISOES = [
  { valor: 'trabalho', rotulo: 'Trabalho', descricao: 'O que você estuda e documenta para o seu emprego.' },
  { valor: 'freelancer', rotulo: 'Freelancer', descricao: 'Clientes, propostas e projetos por fora.' },
  { valor: 'estudos', rotulo: 'Estudos', descricao: 'Cursos, faculdade e aprendizado por conta própria.' },
];

export const DIVISAO_PADRAO = DIVISOES[0].valor;

// Ordena matérias, arquivos e documentos pelo nome visível.
export function ordenarPorNome(a, b) {
  return (a.nome ?? a.titulo).localeCompare(b.nome ?? b.titulo, 'pt-BR');
}

// Converte um id (número ou texto) em texto, para comparar sem susto.
export function chaveDeId(valor) {
  return valor === null || valor === undefined ? '' : String(valor);
}
