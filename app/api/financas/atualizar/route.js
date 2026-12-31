import { atualizarFinancas } from '@/app/financas/leitura';
import { exigirAcessoLocal } from '@/biblioteca/acessoLocal';
import { protegerAcao } from '@/biblioteca/acoesSupabase';

// Pede ao Pierre para buscar dados novos no banco e devolve tudo já atualizado.
export async function POST() {
  const resultado = await protegerAcao('Não foi possível atualizar as finanças agora.', async () => {
    await exigirAcessoLocal();
    return atualizarFinancas();
  });
  return Response.json(resultado, { headers: { 'cache-control': 'no-store' } });
}
