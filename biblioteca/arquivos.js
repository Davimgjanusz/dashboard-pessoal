// Constantes e funções de arquivo compartilhadas entre os módulos do dashboard.

// Espaço do plano gratuito do Supabase Storage. Altere aqui se o seu plano for outro.
export const LIMITE_ARMAZENAMENTO_BYTES = 1024 * 1024 * 1024;

// Acima desta fração do limite, o indicador de armazenamento fica em alerta.
export const FRACAO_ALERTA_ARMAZENAMENTO = 0.8;

// Limite por arquivo. O plano gratuito do Supabase aceita até 50 MB por arquivo.
export const LIMITE_BYTES_ARQUIVO = 50 * 1024 * 1024;

// "envio" define como o arquivo chega ao Gemini:
// - "binario": PDF e imagens, enviados como anexo, com texto e imagens lidos pelo modelo.
// - "texto": lido no servidor e enviado como texto.
export const TIPOS_ARQUIVO = [
  { mime: 'application/pdf', extensoes: ['.pdf'], rotulo: 'PDF', envio: 'binario' },
  { mime: 'image/png', extensoes: ['.png'], rotulo: 'Imagem PNG', envio: 'binario' },
  { mime: 'image/jpeg', extensoes: ['.jpg', '.jpeg'], rotulo: 'Imagem JPEG', envio: 'binario' },
  { mime: 'image/webp', extensoes: ['.webp'], rotulo: 'Imagem WebP', envio: 'binario' },
  { mime: 'text/plain', extensoes: ['.txt'], rotulo: 'Texto', envio: 'texto' },
  { mime: 'text/markdown', extensoes: ['.md'], rotulo: 'Markdown', envio: 'texto' },
];

export const EXTENSOES_ACEITAS = TIPOS_ARQUIVO.flatMap(({ extensoes }) => extensoes);

// Pacotes .zip não são guardados como estão: são abertos, e o que vem dentro
// entra como arquivo normal. Um .zip no Storage não serviria para a geração de spec.
export const EXTENSOES_ACEITAS_COM_ZIP = [...EXTENSOES_ACEITAS, '.zip'];

// Limites do pacote, para um .zip malformado ou gigante não derrubar o servidor.
export const LIMITE_BYTES_ZIP = 50 * 1024 * 1024;
export const LIMITE_ARQUIVOS_NO_ZIP = 300;
export const LIMITE_BYTES_DESCOMPACTADO = 300 * 1024 * 1024;

export function ehArquivoZip(nomeArquivo) {
  return nomeArquivo.toLowerCase().endsWith('.zip');
}

// Identifica o tipo pelo nome do arquivo, porque o navegador nem sempre informa o tipo de .md.
export function identificarTipoArquivo(nomeArquivo) {
  const nomeMinusculo = nomeArquivo.toLowerCase();
  return (
    TIPOS_ARQUIVO.find(({ extensoes }) => extensoes.some((extensao) => nomeMinusculo.endsWith(extensao))) ?? null
  );
}

export function formatarTamanho(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

// Converte o valor guardado no banco no rótulo que aparece na tela.
export function obterRotulo(opcoes, valor) {
  return opcoes.find((opcao) => opcao.valor === valor)?.rotulo ?? valor;
}

// Remove acentos e diferenças de maiúsculas para comparar textos em buscas.
export function normalizarTexto(texto) {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}
