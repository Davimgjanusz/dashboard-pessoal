import { lerAgenda } from '@/app/celo/rotina/agenda';
import { lerCaixa, triarCaixa } from '@/app/celo/rotina/caixa';
import { lerAjustes, resumirAjustes } from '@/app/celo/rotina/contas';
import { lerFoco } from '@/app/celo/rotina/foco';
import { lerNoticias } from '@/app/celo/rotina/noticias';
import { lerTempo } from '@/app/celo/rotina/tempo';
import { exigirAcessoLocal } from '@/biblioteca/acessoLocal';
import { protegerAcao } from '@/biblioteca/acoesSupabase';

export const dynamic = 'force-dynamic';

const LIMITE_ASSUNTO = 80;

// O que a tela pode ler: /api/celo/rotina/agenda, /emails… São rotas, e não Server Actions,
// porque as ações entram em fila: uma leitura lenta seguraria a conversa.
const FONTES = new Map([
  ['ajustes', async () => resumirAjustes(await lerAjustes())],
  ['agenda', lerAgenda],
  ['emails', lerCaixa],
  ['triagem', triarCaixa],
  ['noticias', lerNoticias],
  ['tempo', lerTempo],
  ['foco', lerFoco],
]);

// ?forcar=1 ignora o que está guardado; ?assunto=X, nas notícias, busca só esse assunto.
export async function GET(requisicao, { params }) {
  const ler = FONTES.get((await params).fonte);
  if (!ler) return new Response('Não encontrado.', { status: 404 });

  const { searchParams: parametros } = new URL(requisicao.url);
  const assunto = parametros.get('assunto')?.trim().slice(0, LIMITE_ASSUNTO);
  const resultado = await protegerAcao('Não foi possível ler agora. Tente de novo em instantes.', async () => {
    await exigirAcessoLocal();
    return ler({ forcar: parametros.has('forcar'), ...(assunto && { assuntos: [assunto] }) });
  });
  return Response.json(resultado, { headers: { 'cache-control': 'no-store' } });
}
