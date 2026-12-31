import { lerFinancas } from '@/app/financas/leitura';
import { exigirAcessoLocal } from '@/biblioteca/acessoLocal';
import { protegerAcao } from '@/biblioteca/acoesSupabase';

export const dynamic = 'force-dynamic';

// As finanças usam rotas, e não Server Actions, porque em desenvolvimento o Next escreve no
// terminal o que cada ação recebe.
export async function GET() {
  const resultado = await protegerAcao('Não foi possível ler as finanças agora.', async () => {
    await exigirAcessoLocal();
    return lerFinancas();
  });
  return Response.json(resultado, { headers: { 'cache-control': 'no-store' } });
}
