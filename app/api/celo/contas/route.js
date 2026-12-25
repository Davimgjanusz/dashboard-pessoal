import { adicionarConta, obterConta } from '@/app/celo/rotina/contas';
import { esquemaNovaConta } from '@/app/celo/rotina/esquemas';
import { iniciarEntrada } from '@/app/celo/rotina/google';
import { exigirAcessoLocal } from '@/biblioteca/acessoLocal';
import { protegerAcao, validar } from '@/biblioteca/acoesSupabase';

// Guarda uma conta nova e devolve o endereço de entrada do Google. É uma rota, e não uma
// Server Action, porque em desenvolvimento o Next escreve no terminal o que cada ação
// recebe, e aqui chega a chave secreta.
export async function POST(requisicao) {
  const resultado = await protegerAcao('Não foi possível guardar a conta.', async () => {
    const origem = await exigirAcessoLocal();
    const id = await adicionarConta(validar(esquemaNovaConta, await requisicao.json()));
    return { endereco: iniciarEntrada(await obterConta(id), origem) };
  });
  return Response.json(resultado, { headers: { 'cache-control': 'no-store' } });
}
