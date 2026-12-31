// Leitura dos campos que vêm do Pierre e do Pluggy, tolerante ao que cada banco deixa vazio.
import 'server-only';
import { z } from 'zod';
import { chaveDoDia } from '@/app/celo/rotina/datas';
import { ErroAmigavel } from '@/biblioteca/ErroAmigavel';
import { emCentavos } from './dinheiro';

export const texto = z.string().nullish().transform((valor) => valor?.trim() ?? '');
export const numero = z
  .union([z.number(), z.string().trim().min(1).transform(Number).pipe(z.number())])
  .nullish()
  .transform((valor) => valor ?? null);
export const centavos = numero.transform((valor) => (valor === null ? null : emCentavos(valor)));
export const centavosObrigatorios = centavos.pipe(z.number());
export const moeda = texto.transform((valor) => valor.toUpperCase() || 'BRL');

// O dia vem como "2026-12-30" ou com hora. Meia-noite em UTC quer dizer "sem hora": convertê-la
// para Brasília cairia no dia anterior.
function lerDia(valor) {
  if (/^\d{4}-\d{2}-\d{2}($|T00:00:00(\.0+)?Z?$)/.test(valor)) return valor.slice(0, 10);
  return Number.isNaN(Date.parse(valor)) ? null : chaveDoDia(valor);
}
export const dia = z.string().transform(lerDia).pipe(z.string());
export const diaOpcional = z.string().nullish().transform((valor) => (valor ? lerDia(valor) : null));

// Um item em formato inesperado não derruba a lista, mas é contado para a tela avisar.
export function lerLista(rota, lista, esquema) {
  if (!Array.isArray(lista)) {
    console.error(`Finanças: ${rota} não devolveu uma lista.`);
    throw new ErroAmigavel('A resposta veio em um formato que o dashboard não conhece.');
  }
  const itens = [];
  let recusados = 0;
  for (const item of lista) {
    const lido = esquema.safeParse(item);
    if (lido.success) {
      itens.push(lido.data);
      continue;
    }
    if (recusados === 0) {
      const campos = lido.error.issues.map(({ path, code }) => `${path.join('.')} (${code})`).join(', ');
      console.error(`Finanças: item fora do formato em ${rota}: ${campos}`);
    }
    recusados += 1;
  }
  return { itens, recusados };
}
