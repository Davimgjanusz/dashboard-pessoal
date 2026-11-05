import { createClient } from '@supabase/supabase-js';
import { ErroAmigavel } from './ErroAmigavel';

let clienteSupabase = null;

// O cliente é criado só na primeira chamada para que a falta das variáveis de
// ambiente vire uma mensagem amigável, em vez de derrubar a página ao iniciar.
export function obterClienteSupabase() {
  if (clienteSupabase) return clienteSupabase;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chaveAnonima = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !chaveAnonima) {
    throw new ErroAmigavel(
      'Supabase não configurado: preencha NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY no arquivo .env.local e reinicie o servidor.',
    );
  }

  try {
    clienteSupabase = createClient(url, chaveAnonima, {
      auth: { persistSession: false },
    });
  } catch {
    throw new ErroAmigavel(
      'A URL do Supabase no arquivo .env.local é inválida. Confira NEXT_PUBLIC_SUPABASE_URL.',
    );
  }

  return clienteSupabase;
}
