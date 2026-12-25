// Acesso ao segundo cérebro no banco, usado pelas ações do Celo e pelo Painel central.
import 'server-only';
import { exigirDados, lerTodasAsLinhas } from '@/biblioteca/acoesSupabase';
import { normalizarTexto } from '@/biblioteca/arquivos';
import { obterClienteSupabase } from '@/biblioteca/clienteSupabase';
import { ErroAmigavel } from '@/biblioteca/ErroAmigavel';
import { CONFIGURACAO_PADRAO, LIMITE_CONTEUDO_NOTA, LIMITE_TITULO_NOTA } from './constantes';
import { idsLigados } from './grafo';

const CODIGOS_TABELA_AUSENTE = ['PGRST205', '42P01'];

// Teto de notas gravadas por resposta, para um engano do modelo não encher o cérebro.
const LIMITE_MEMORIAS_POR_RESPOSTA = 8;

// Devolve null quando a migração do Celo ainda não foi executada.
export async function lerConfiguracao() {
  const resposta = await obterClienteSupabase()
    .from('celo_configuracao')
    .select('tratamento, personalidade, cor, palavra_ativacao, voz, modelo')
    .eq('id', 1)
    .maybeSingle();

  if (CODIGOS_TABELA_AUSENTE.includes(resposta.error?.code)) return null;
  return { ...CONFIGURACAO_PADRAO, ...exigirDados(resposta) };
}

// O cérebro inteiro: { notas, ligacoes }, com cada ligação no formato [idMenor, idMaior].
export async function lerCerebro() {
  const supabase = obterClienteSupabase();
  const [notas, ligacoes] = await Promise.all([
    lerTodasAsLinhas(() =>
      supabase.from('celo_notas').select('id, area, titulo, conteudo, created_at, atualizado_em').order('id'),
    ),
    lerTodasAsLinhas(() =>
      supabase.from('celo_ligacoes').select('nota_a, nota_b').order('nota_a').order('nota_b'),
    ),
  ]);
  return { notas, ligacoes: ligacoes.map(({ nota_a, nota_b }) => [nota_a, nota_b]) };
}

// O Celo procura notas pelo título sem olhar acentos nem maiúsculas. Com "Saúde" e
// "saude" ao mesmo tempo, ele não saberia qual atualizar.
export function exigirTituloLivre(notas, titulo, idAtual = null) {
  const repetida = notas.find(
    (nota) => nota.id !== idAtual && normalizarTexto(nota.titulo) === normalizarTexto(titulo),
  );
  if (repetida) {
    throw new ErroAmigavel(`Já existe a nota "${repetida.titulo}". Edite a existente ou use outro título.`);
  }
}

export async function inserirNota({ area, titulo, conteudo }) {
  const { id } = exigirDados(
    await obterClienteSupabase().from('celo_notas').insert({ area, titulo, conteudo }).select('id').single(),
  );
  return id;
}

export async function alterarNota(id, { area, titulo, conteudo }) {
  exigirDados(
    await obterClienteSupabase()
      .from('celo_notas')
      .update({ area, titulo, conteudo, atualizado_em: new Date().toISOString() })
      .eq('id', id)
      .select('id')
      .single(),
  );
}

const montarPar = (a, b) => ({ nota_a: Math.min(a, b), nota_b: Math.max(a, b) });

export async function ligarNotas(notaId, ids) {
  if (ids.length === 0) return;
  exigirDados(
    await obterClienteSupabase()
      .from('celo_ligacoes')
      .upsert(ids.map((id) => montarPar(notaId, id)), { ignoreDuplicates: true }),
  );
}

// Deixa a nota ligada exatamente às notas informadas, ignorando as que não existem mais.
// Liga antes de desligar: se a conexão cair no meio, sobra uma linha em vez de sumirem todas.
export async function definirLigacoes(notaId, idsDesejados, { notas, ligacoes }) {
  const existentes = new Set(notas.map(({ id }) => id));
  const desejados = [...new Set(idsDesejados)].filter((id) => id !== notaId && existentes.has(id));
  const atuais = idsLigados(ligacoes, notaId);

  await ligarNotas(notaId, desejados.filter((id) => !atuais.includes(id)));
  const sobrando = atuais.filter((id) => !desejados.includes(id));
  if (sobrando.length === 0) return;

  const pares = sobrando.map((id) => montarPar(notaId, id));
  exigirDados(
    await obterClienteSupabase()
      .from('celo_ligacoes')
      .delete()
      .or(pares.map(({ nota_a, nota_b }) => `and(nota_a.eq.${nota_a},nota_b.eq.${nota_b})`).join(',')),
  );
}

// Grava o que o modelo pediu para lembrar. Uma nota com o mesmo título é atualizada;
// sem ela, nasce uma nova. Cada mudança é avisada em aoAlterar assim que é gravada,
// com a versão anterior, para que possa ser desfeita mesmo se a próxima falhar.
export async function guardarMemorias(memorias, { notas, ligacoes }, aoAlterar) {
  const notaPorTitulo = new Map(notas.map((nota) => [normalizarTexto(nota.titulo), nota]));
  const relacoes = [];

  for (const memoria of memorias.slice(0, LIMITE_MEMORIAS_POR_RESPOSTA)) {
    const titulo = memoria.titulo.trim().slice(0, LIMITE_TITULO_NOTA);
    const conteudo = memoria.texto.trim().slice(0, LIMITE_CONTEUDO_NOTA);
    if (titulo === '' || conteudo === '') continue;

    const chave = normalizarTexto(titulo);
    const existente = notaPorTitulo.get(chave);
    const nota = { area: memoria.area, titulo: existente?.titulo ?? titulo, conteudo };

    if (!existente) {
      nota.id = await inserirNota(nota);
      aoAlterar({ tipo: 'criada', id: nota.id, titulo: nota.titulo, anterior: null });
    } else {
      nota.id = existente.id;
      if (existente.conteudo !== conteudo || existente.area !== memoria.area) {
        await alterarNota(nota.id, nota);
        aoAlterar({
          tipo: 'atualizada',
          id: nota.id,
          titulo: nota.titulo,
          anterior: {
            area: existente.area,
            titulo: existente.titulo,
            conteudo: existente.conteudo,
            ligacoes: idsLigados(ligacoes, existente.id),
          },
        });
      }
    }

    notaPorTitulo.set(chave, nota);
    relacoes.push({ id: nota.id, titulos: memoria.relacionadas });
  }

  // As ligações ficam para o fim porque uma nota pode citar outra criada nesta mesma resposta.
  for (const { id, titulos } of relacoes) {
    const ids = titulos
      .map((titulo) => notaPorTitulo.get(normalizarTexto(titulo.trim()))?.id)
      .filter((outroId) => outroId !== undefined && outroId !== id);
    await ligarNotas(id, [...new Set(ids)]);
  }
}
