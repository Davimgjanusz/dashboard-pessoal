import { servirArquivoDoBucket } from '@/biblioteca/servirArquivo';
import { NOME_BUCKET_CONHECIMENTO } from '../../constantes';

// Endereço fixo de um arquivo da base de conhecimento, usado pelas imagens
// referenciadas nos documentos em Markdown.
export async function GET(requisicao, { params }) {
  const { id } = await params;
  return servirArquivoDoBucket({
    bucket: NOME_BUCKET_CONHECIMENTO,
    tabela: 'conhecimento_arquivos',
    id,
  });
}
