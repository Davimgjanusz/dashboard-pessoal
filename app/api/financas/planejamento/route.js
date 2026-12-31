import { alterarPlanejamento } from '@/app/financas/armazenamento';
import { esquemaPlanejamento } from '@/app/financas/esquemas';
import { lerFinancas } from '@/app/financas/leitura';
import { exigirAcessoLocal } from '@/biblioteca/acessoLocal';
import { protegerAcao, validar } from '@/biblioteca/acoesSupabase';

// Guarda uma meta ou correção neste computador e devolve as finanças recalculadas.
export async function POST(requisicao) {
  const resultado = await protegerAcao('Não foi possível salvar agora.', async () => {
    await exigirAcessoLocal();
    await alterarPlanejamento(validar(esquemaPlanejamento, await requisicao.json().catch(() => null)));
    return lerFinancas({ guardado: true });
  });
  return Response.json(resultado, { headers: { 'cache-control': 'no-store' } });
}
