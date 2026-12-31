// Leitura dos módulos do dashboard para o Painel central e para o Celo.
// Cada fonte falha sozinha: se uma tabela não existir, as outras aparecem mesmo assim.
// Finanças fica de fora de propósito: o que passa por aqui vai para o modelo de IA do Celo.
import 'server-only';
import { DIVISOES } from '@/app/conhecimento/constantes';
import { STATUS_PROJETO } from '@/app/desenvolvimento/constantes';
import { lerTodasAsLinhas } from '@/biblioteca/acoesSupabase';
import { obterRotulo } from '@/biblioteca/arquivos';
import { obterClienteSupabase } from '@/biblioteca/clienteSupabase';

const FONTES = {
  projetos: { tabela: 'projetos', colunas: 'id, nome, status, created_at' },
  specs: { tabela: 'producao_specs', colunas: 'id, projeto_id, titulo_spec, created_at' },
  materias: { tabela: 'conhecimento_materias', colunas: 'id, nome, divisao, created_at' },
  documentos: { tabela: 'conhecimento_documentos', colunas: 'id, titulo, created_at' },
  arquivosConhecimento: { tabela: 'conhecimento_arquivos', colunas: 'id, nome, tamanho_bytes, created_at' },
  arquivosDiretorio: { tabela: 'diretorio_arquivos', colunas: 'id, nome, tamanho_bytes, created_at' },
};

// Devolve { fontes, erros }: em fontes, a lista de cada módulo (mais novo primeiro) ou null se falhou.
export async function lerModulos() {
  const supabase = obterClienteSupabase();
  const nomes = Object.keys(FONTES);
  const resultados = await Promise.allSettled(
    nomes.map((nome) => {
      const { tabela, colunas } = FONTES[nome];
      return lerTodasAsLinhas(() =>
        supabase.from(tabela).select(colunas).order('created_at', { ascending: false }).order('id'),
      );
    }),
  );

  const fontes = {};
  const erros = [];
  resultados.forEach((resultado, i) => {
    fontes[nomes[i]] = resultado.status === 'fulfilled' ? resultado.value : null;
    if (resultado.status === 'rejected') erros.push(resultado.reason);
  });
  return { fontes, erros };
}

const ITENS_POR_LISTA = 12;

function listar(itens) {
  const nomes = itens.slice(0, ITENS_POR_LISTA).join(', ');
  return itens.length > ITENS_POR_LISTA ? `${nomes} e mais ${itens.length - ITENS_POR_LISTA}` : nomes;
}

function formatarDia(data) {
  return new Date(data).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
}

// Agrupa os itens pelo rótulo da opção: "Em andamento: A, B. Pausado: C."
function listarPorOpcao(itens, campo, opcoes) {
  const grupos = Map.groupBy(itens, (item) => obterRotulo(opcoes, item[campo]));
  return [...grupos].map(([rotulo, grupo]) => `${rotulo}: ${listar(grupo.map(({ nome }) => nome))}.`).join(' ');
}

// Texto curto com a situação dos módulos, para o Celo responder sobre eles.
export function descreverModulos({ projetos, specs, materias, documentos, arquivosConhecimento, arquivosDiretorio }) {
  const semDados = 'não foi possível ler agora.';
  const nomeDoProjeto = new Map((projetos ?? []).map(({ id, nome }) => [String(id), nome]));

  const linhas = [
    `Projetos: ${projetos ? `${projetos.length} no total. ${listarPorOpcao(projetos, 'status', STATUS_PROJETO)}` : semDados}`,
    `Specs geradas com IA: ${specs ? `${specs.length} no total.` : semDados}`,
    `Base de conhecimento, matérias: ${materias ? `${materias.length} no total. ${listarPorOpcao(materias, 'divisao', DIVISOES)}` : semDados}`,
    `Base de conhecimento, documentos escritos: ${documentos ? `${documentos.length} no total.` : semDados}`,
    `Base de conhecimento, arquivos importados: ${arquivosConhecimento ? `${arquivosConhecimento.length} no total.` : semDados}`,
    `Arquivos de referência do módulo de desenvolvimento: ${arquivosDiretorio ? `${arquivosDiretorio.length} no total.` : semDados}`,
  ];

  if (specs?.length > 0) {
    const recentes = specs.slice(0, 5).map(({ titulo_spec, projeto_id, created_at }) => {
      const projeto = nomeDoProjeto.get(String(projeto_id));
      return `"${titulo_spec}"${projeto ? ` (projeto ${projeto})` : ''}, em ${formatarDia(created_at)}`;
    });
    linhas.push(`Specs mais recentes: ${recentes.join('; ')}.`);
  }
  if (documentos?.length > 0) {
    const recentes = documentos.slice(0, 5).map(({ titulo, created_at }) => `"${titulo}", em ${formatarDia(created_at)}`);
    linhas.push(`Documentos mais recentes: ${recentes.join('; ')}.`);
  }
  return linhas.join('\n');
}
