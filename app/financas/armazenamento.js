// Metas, orçamentos, correções e a última carteira lida, guardados só neste computador. Não vão para o Supabase, onde as regras
// atuais deixam a chave pública ler tudo.
import 'server-only';
import { randomUUID } from 'node:crypto';
import { criarArquivoLocal } from '@/biblioteca/arquivoLocal';
import { ErroAmigavel } from '@/biblioteca/ErroAmigavel';
import { esquemaArquivo } from './esquemas';

const arquivo = criarArquivoLocal('financas.json', esquemaArquivo);

export const lerPlanejamento = arquivo.ler;

const MUDANCAS = {
  salvarMeta(dados, { meta }) {
    if (!meta.id) return { ...dados, metas: [...dados.metas, { ...meta, id: randomUUID() }] };
    if (!dados.metas.some(({ id }) => id === meta.id)) {
      throw new ErroAmigavel('Essa meta não existe mais. Recarregue a página.');
    }
    return { ...dados, metas: dados.metas.map((atual) => (atual.id === meta.id ? meta : atual)) };
  },
  excluirMeta: (dados, { id }) => ({ ...dados, metas: dados.metas.filter((meta) => meta.id !== id) }),
  contarLancamento: (dados, { id, contar }) => ({ ...dados, correcoes: { ...dados.correcoes, [id]: contar } }),
  // Uma categoria tem um teto só: salvar de novo troca o valor.
  salvarOrcamento: (dados, { orcamento }) => ({
    ...dados,
    orcamentos: [...dados.orcamentos.filter(({ categoria }) => categoria !== orcamento.categoria), orcamento],
  }),
  excluirOrcamento: (dados, { categoria }) => ({
    ...dados,
    orcamentos: dados.orcamentos.filter((orcamento) => orcamento.categoria !== categoria),
  }),
  salvarBase: (dados, { base }) => ({ ...dados, baseDaProjecao: base }),
  dispensarAssinatura(dados, { id, dispensar }) {
    const outras = dados.assinaturasDispensadas.filter((atual) => atual !== id);
    return { ...dados, assinaturasDispensadas: dispensar ? [...outras, id] : outras };
  },
};

export async function alterarPlanejamento(pedido) {
  return arquivo.alterar((dados) => MUDANCAS[pedido.acao](dados, pedido));
}

export async function guardarCarteira(itens) {
  const carteira = { itens, lidaEm: new Date().toISOString() };
  await arquivo.alterar((dados) => ({ ...dados, carteira }));
  return carteira;
}
