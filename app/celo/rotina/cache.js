// O que a rotina do Celo buscou na internet, na memória do servidor.
import 'server-only';
import { criarCache } from '@/biblioteca/cache';

export const { lembrar, espiar, esquecer } = criarCache('celo');
