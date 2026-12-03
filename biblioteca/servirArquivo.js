import { obterClienteSupabase } from './clienteSupabase';
import { ErroAmigavel } from './ErroAmigavel';

// Serve um arquivo guardado em bucket privado do Supabase por um endereço fixo
// (/modulo/arquivo/ID). É isso que permite usar a imagem dentro de um Markdown:
// um link assinado expira em minutos, este endereço não muda.
export async function servirArquivoDoBucket({ bucket, tabela, id }) {
  if (!/^\d+$/.test(String(id ?? ''))) {
    return new Response('Identificador inválido.', { status: 400 });
  }

  try {
    const supabase = obterClienteSupabase();
    const { data: registro, error: erroRegistro } = await supabase
      .from(tabela)
      .select('nome, tipo_mime, caminho_storage')
      .eq('id', id)
      .single();

    if (erroRegistro || !registro) {
      return new Response('Arquivo não encontrado.', { status: 404 });
    }

    const { data, error } = await supabase.storage.from(bucket).download(registro.caminho_storage);
    if (error || !data) {
      console.error('Erro ao baixar do Storage:', error);
      return new Response('Arquivo não encontrado no armazenamento.', { status: 404 });
    }

    return new Response(await data.arrayBuffer(), {
      headers: {
        'content-type': registro.tipo_mime,
        // O conteúdo de um id nunca muda: um envio novo gera um id novo.
        'cache-control': 'private, max-age=31536000, immutable',
        'content-disposition': `inline; filename*=UTF-8''${encodeURIComponent(registro.nome)}`,
      },
    });
  } catch (erro) {
    const mensagem = erro instanceof ErroAmigavel ? erro.message : 'Não foi possível servir o arquivo.';
    console.error('Erro ao servir arquivo:', erro);
    return new Response(mensagem, { status: 500 });
  }
}
