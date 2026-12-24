import { processarArquivoDocumento } from '@/app/desenvolvimento/processarArquivoDocumento';
import { enviarArquivoOriginal } from '@/app/desenvolvimento/armazenamentoArquivos';

export async function POST(request) {
  try {
    const formulario = await request.formData();
    const arquivo = formulario.get('arquivo');
    const projetoId = formulario.get('projeto_id');

    if (!(arquivo instanceof File) || !projetoId) {
      return Response.json({ erro: 'Arquivo ou projeto inválido.' }, { status: 400 });
    }

    const buffer = Buffer.from(await arquivo.arrayBuffer());
    const resultado = await processarArquivoDocumento(buffer, arquivo.name);

    if (!resultado.sucesso) {
      return Response.json({ erro: resultado.erro }, { status: 400 });
    }

    if (resultado.documentos) {
      return Response.json(resultado);
    }

    const caminho = await enviarArquivoOriginal(projetoId, arquivo.name, buffer, arquivo.type);
    return Response.json({
      ...resultado,
      arquivo: { caminho, nome: arquivo.name, tipo: arquivo.type || 'application/octet-stream' },
    });
  } catch (erro) {
    console.error('Erro na API processar-arquivo:', erro);
    return Response.json({ erro: 'Erro ao processar o arquivo.' }, { status: 500 });
  }
}
