import 'server-only';
import { headers } from 'next/headers';
import { ErroAmigavel } from './ErroAmigavel';

const ENDERECOS_LOCAIS = ['localhost', '127.0.0.1', '[::1]'];

// Agenda, e-mails, contas e finanças só respondem à página aberta neste computador. O navegador
// informa o endereço que a pessoa abriu e de onde veio o pedido; um site de fora, mesmo
// que aponte o domínio dele para cá, não passa. Devolve a origem, como http://127.0.0.1:3000.
export async function exigirAcessoLocal() {
  const cabecalhos = await headers();
  const host = cabecalhos.get('host') ?? '';
  const origem = cabecalhos.get('origin');
  const ehLocal = ENDERECOS_LOCAIS.includes(host.replace(/:\d+$/, ''));

  if (!ehLocal || (origem && origem !== `http://${host}`)) {
    throw new ErroAmigavel('Estes dados só podem ser abertos neste computador, em http://127.0.0.1.');
  }
  return `http://${host}`;
}
