// Auxiliares compartilhados pelas Server Actions dos módulos do dashboard:
// tradução de erros do Supabase, validação com Zod e empacotamento das respostas.
import { ErroAmigavel } from './ErroAmigavel';

const MENSAGENS_ERRO_BANCO = {
  42501: 'O Supabase negou o acesso. Verifique as políticas de RLS da tabela para a chave anon.',
  PGRST116: 'Registro não encontrado ou sem permissão para alterá-lo.',
  PGRST204: 'Uma coluna esperada não existe na tabela. Confira a estrutura no Supabase.',
  PGRST205: 'Uma tabela esperada não foi encontrada no Supabase. Rode a migração SQL em supabase/migracoes.',
  '42P01': 'Uma tabela esperada não foi encontrada no Supabase. Rode a migração SQL em supabase/migracoes.',
  42703: 'Uma coluna esperada não existe na tabela. Confira a estrutura no Supabase.',
  23502: 'O banco exige um campo que ficou vazio. Preencha todos os campos e tente novamente.',
  23503: 'Este registro está ligado a outro que não existe ou que ainda o utiliza.',
  23505: 'Já existe um registro igual a este.',
  23514: 'O banco recusou um dos valores. Confira se os valores em constantes.js são os permitidos pela tabela.',
  '22P02': 'Um dos valores enviados tem formato incompatível com a coluna do banco.',
};

export function traduzirErroBanco(erro) {
  const mensagemConhecida = MENSAGENS_ERRO_BANCO[erro.code];
  if (mensagemConhecida) return mensagemConhecida;

  const mensagemOriginal = erro.message ?? '';
  if (mensagemOriginal.includes('fetch failed')) {
    return 'Não foi possível conectar ao Supabase. Confira a URL e a sua conexão.';
  }
  if (mensagemOriginal.includes('API key')) {
    return 'A chave do Supabase é inválida. Confira NEXT_PUBLIC_SUPABASE_ANON_KEY.';
  }
  if (mensagemOriginal.includes('Bucket not found')) {
    return 'O bucket deste módulo não existe no Supabase Storage. Rode a migração SQL em supabase/migracoes.';
  }
  if (mensagemOriginal.includes('maximum allowed size') || mensagemOriginal.includes('Payload too large')) {
    return 'O arquivo é maior que o limite de upload do seu plano no Supabase Storage.';
  }
  if (mensagemOriginal.includes('row-level security')) {
    return 'O Supabase negou o acesso ao armazenamento. Verifique as políticas de RLS do bucket para a chave anon.';
  }
  return 'O banco de dados não conseguiu concluir a operação.';
}

// Transforma o erro do banco em exceção amigável; devolve os dados quando não há erro.
export function exigirDados({ data: dados, error: erro }) {
  if (erro) {
    console.error('Erro do Supabase:', erro);
    throw new ErroAmigavel(traduzirErroBanco(erro));
  }
  return dados;
}

const LINHAS_POR_PAGINA = 1000;

// O Supabase devolve no máximo 1000 linhas por consulta: lê em páginas até o fim.
// Recebe uma função que cria a consulta, já com uma ordenação que não se repete.
export async function lerTodasAsLinhas(criarConsulta) {
  const linhas = [];
  for (;;) {
    const pagina = exigirDados(
      await criarConsulta().range(linhas.length, linhas.length + LINHAS_POR_PAGINA - 1),
    );
    linhas.push(...pagina);
    if (pagina.length < LINHAS_POR_PAGINA) return linhas;
  }
}

export function exigirSucessoArmazenamento(erro) {
  if (erro) {
    console.error('Erro do Supabase Storage:', erro);
    throw new ErroAmigavel(traduzirErroBanco(erro));
  }
}

// Sem política de RLS, um DELETE não dá erro: apenas não remove nada.
export function exigirExclusao(resposta) {
  const linhasExcluidas = exigirDados(resposta);
  if (linhasExcluidas.length === 0) {
    throw new ErroAmigavel(
      'Nada foi excluído. O registro não existe mais ou a política de RLS impede a exclusão.',
    );
  }
}

export function validar(esquema, dados) {
  const resultado = esquema.safeParse(dados);
  if (!resultado.success) {
    throw new ErroAmigavel(resultado.error.issues[0].message);
  }
  return resultado.data;
}

// Toda ação devolve { sucesso, dados } ou { sucesso, erro }, para que a mensagem
// amigável chegue à interface (o Next oculta erros lançados em produção).
export async function protegerAcao(mensagemPadrao, operacao) {
  try {
    return { sucesso: true, dados: await operacao() };
  } catch (erro) {
    if (erro instanceof ErroAmigavel) {
      return { sucesso: false, erro: erro.message };
    }
    console.error(mensagemPadrao, erro);
    return { sucesso: false, erro: mensagemPadrao };
  }
}

export function textoOuNulo(texto) {
  return texto === '' ? null : texto;
}
