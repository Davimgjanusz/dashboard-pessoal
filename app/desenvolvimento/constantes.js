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

// Modelos do Google Gemini oferecidos na geração da spec. Os códigos vêm da
// documentação oficial (ai.google.dev). Se algum for descontinuado, a geração
// mostra uma mensagem pedindo para escolher outro.
export const MODELOS_GEMINI = [
  { valor: 'gemini-3.6-flash', rotulo: 'Gemini 3.6 Flash (estável, recomendado)' },
  { valor: 'gemini-3.8-flash', rotulo: 'Gemini 3.8 Flash (mais capaz, novo)' },
  { valor: 'gemini-3.5-flash-lite', rotulo: 'Gemini 3.5 Flash-Lite (rápido e econômico)' },
  { valor: 'gemini-3.1-pro-preview', rotulo: 'Gemini 3.1 Pro (preview)' },
];

export const MODELO_PADRAO = 'gemini-3.6-flash';

// Bucket do Supabase Storage onde os arquivos do diretório ficam guardados.
export const NOME_BUCKET_ARMAZENAMENTO = 'diretorio';

// Total de arquivos por geração. Acima dos arquivos pequenos, os grandes vão pela
// Files API do Gemini, que aceita muito mais do que uma requisição normal.
export const LIMITE_BYTES_ARQUIVOS_NA_SPEC = 200 * 1024 * 1024;

// Arquivos binários até este tamanho vão junto da requisição (inlineData).
// Maiores são enviados antes pela Files API, que devolve um link (fileUri).
export const LIMITE_BYTES_ENVIO_EM_LINHA = 10 * 1024 * 1024;

export const CATEGORIAS_FERRAMENTA = [
  { valor: 'banco_de_dados', rotulo: 'Banco de Dados' },
  { valor: 'backend', rotulo: 'Backend' },
  { valor: 'frontend', rotulo: 'Frontend' },
  { valor: 'lib', rotulo: 'Bibliotecas' },
  { valor: 'api', rotulo: 'APIs' },
  { valor: 'ferramenta', rotulo: 'Ferramentas de desenvolvimento' },
];

// Subdivisão do catálogo por área de uso. Cada ferramenta pertence a uma área (campo area).
export const AREAS_FERRAMENTA = [
  { valor: 'Interface', rotulo: 'Interface' },
  { valor: 'Formulários e validação', rotulo: 'Formulários e validação' },
  { valor: 'Dados e backend', rotulo: 'Dados e backend' },
  { valor: 'Inteligência artificial', rotulo: 'Inteligência artificial' },
  { valor: 'Arquivos', rotulo: 'Arquivos' },
  { valor: 'Qualidade e testes', rotulo: 'Qualidade e testes' },
  { valor: 'Ferramentas de desenvolvimento', rotulo: 'Ferramentas de desenvolvimento' },
];

// Os valores são gravados na coluna `projetos.status`. Se a coluna tiver uma
// restrição (CHECK) no Supabase, estes valores precisam ser os permitidos por ela.
export const STATUS_PROJETO = [
  { valor: 'planejado', rotulo: 'Planejado' },
  { valor: 'em_andamento', rotulo: 'Em andamento' },
  { valor: 'pausado', rotulo: 'Pausado' },
  { valor: 'concluido', rotulo: 'Concluído' },
];
