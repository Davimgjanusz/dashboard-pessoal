import { concluirEntrada } from '@/app/celo/rotina/contas';
import { exigirAcessoLocal } from '@/biblioteca/acessoLocal';
import { ErroAmigavel } from '@/biblioteca/ErroAmigavel';

export const dynamic = 'force-dynamic';

// O Google devolve a pessoa a este endereço depois do login. O resultado vai para a tela
// do Celo só como uma palavra, sem o código que veio no endereço.
export async function GET(requisicao) {
  try {
    await exigirAcessoLocal();
  } catch (erro) {
    if (erro instanceof ErroAmigavel) return new Response(erro.message, { status: 403 });
    throw erro;
  }

  const { searchParams: parametros } = new URL(requisicao.url);
  const resultado = await concluirEntrada({ estado: parametros.get('state'), codigo: parametros.get('code') });
  return new Response(null, {
    status: 303,
    headers: { location: `/celo?conexao=${resultado}`, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' },
  });
}
