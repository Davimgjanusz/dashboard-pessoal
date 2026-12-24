import { servirArquivoDoBucket } from '@/biblioteca/servirArquivo';
import { NOME_BUCKET_ARMAZENAMENTO } from '../../constantes';

// Endereço fixo de um arquivo do diretório, usado pelas imagens referenciadas
// nas specs em Markdown.
export async function GET(requisicao, { params }) {
  const { id } = await params;
  return servirArquivoDoBucket({
    bucket: NOME_BUCKET_ARMAZENAMENTO,
    tabela: 'diretorio_arquivos',
    id,
  });
}
