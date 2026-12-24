import { randomUUID } from 'crypto';
import { obterClienteSupabase } from '@/biblioteca/clienteSupabase';

const BUCKET = 'documentos';
const VALIDADE_LINK_SEGUNDOS = 300;

export async function enviarArquivoOriginal(projetoId, nome, buffer, tipo) {
  const caminho = `${projetoId}/${randomUUID()}-${nome.replace(/[^\w.-]+/g, '_')}`;
  const { error } = await obterClienteSupabase()
    .storage.from(BUCKET)
    .upload(caminho, buffer, { contentType: tipo || 'application/octet-stream' });
  if (error) throw error;
  return caminho;
}

export async function baixarArquivoOriginal(caminho) {
  const { data, error } = await obterClienteSupabase().storage.from(BUCKET).download(caminho);
  if (error) throw error;
  return Buffer.from(await data.arrayBuffer());
}

export async function gerarLinkArquivo(caminho) {
  const { data, error } = await obterClienteSupabase()
    .storage.from(BUCKET)
    .createSignedUrl(caminho, VALIDADE_LINK_SEGUNDOS);
  if (error) throw error;
  return data.signedUrl;
}

export async function removerArquivos(caminhos) {
  if (caminhos.length === 0) return;
  const { error } = await obterClienteSupabase().storage.from(BUCKET).remove(caminhos);
  if (error) throw error;
}
