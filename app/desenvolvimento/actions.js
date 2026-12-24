'use server';

import { GoogleGenAI } from '@google/genai';
import { obterClienteSupabase } from '@/biblioteca/clienteSupabase';
import { ErroAmigavel } from '@/biblioteca/ErroAmigavel';
import { MODELO_GEMINI } from './constantes';
import {
  esquemaConteudoDocumento,
  esquemaDocumento,
  esquemaFerramenta,
  esquemaGeracaoSpec,
  esquemaId,
  esquemaProjeto,
} from './esquemas';
import { montarPrompt, removerBlocoExterno } from './montarPrompt';
import { gerarLinkArquivo, removerArquivos } from './armazenamentoArquivos';

const TEMPO_LIMITE_GEMINI_MS = 120000;

/* -------------------------------------------------------------------------- */
/* Funções auxiliares                                                          */
/* -------------------------------------------------------------------------- */

const MENSAGENS_ERRO_BANCO = {
  42501: 'O Supabase negou o acesso. Verifique as políticas de RLS da tabela para a chave anon.',
  PGRST116: 'Registro não encontrado ou sem permissão para alterá-lo.',
  PGRST204: 'Uma coluna esperada não existe na tabela. Confira a estrutura no Supabase.',
  PGRST205: 'Uma tabela esperada não foi encontrada no Supabase.',
  '42P01': 'Uma tabela esperada não foi encontrada no Supabase.',
  42703: 'Uma coluna esperada não existe na tabela. Confira a estrutura no Supabase.',
  23502: 'O banco exige um campo que ficou vazio. Preencha todos os campos e tente novamente.',
  23503: 'Este registro está ligado a outro que não existe ou que ainda o utiliza.',
  23505: 'Já existe um registro igual a este.',
  23514: 'O banco recusou um dos valores. Confira se os status e tipos em constantes.js são os permitidos pela tabela.',
  '22P02': 'Um dos valores enviados tem formato incompatível com a coluna do banco.',
};

function traduzirErroBanco(erro) {
  const mensagemConhecida = MENSAGENS_ERRO_BANCO[erro.code];
  if (mensagemConhecida) return mensagemConhecida;

  const mensagemOriginal = erro.message ?? '';
  if (mensagemOriginal.includes('fetch failed')) {
    return 'Não foi possível conectar ao Supabase. Confira a URL e a sua conexão.';
  }
  if (mensagemOriginal.includes('API key')) {
    return 'A chave do Supabase é inválida. Confira NEXT_PUBLIC_SUPABASE_ANON_KEY.';
  }
  return 'O banco de dados não conseguiu concluir a operação.';
}

// O cliente do Supabase devolve os erros em vez de lançá-los. Esta função os
// transforma em exceções para que cada ação possa seguir em linha reta.
function exigirDados({ data: dados, error: erro }) {
  if (erro) {
    console.error('Erro do Supabase:', erro);
    throw new ErroAmigavel(traduzirErroBanco(erro));
  }
  return dados;
}

// Sem política de RLS, um DELETE não dá erro: apenas não remove nada.
function exigirExclusao(resposta) {
  const linhasExcluidas = exigirDados(resposta);
  if (linhasExcluidas.length === 0) {
    throw new ErroAmigavel(
      'Nada foi excluído. O registro não existe mais ou a política de RLS impede a exclusão.',
    );
  }
}

function validar(esquema, dados) {
  const resultado = esquema.safeParse(dados);
  if (!resultado.success) {
    throw new ErroAmigavel(resultado.error.issues[0].message);
  }
  return resultado.data;
}

// Toda ação devolve { sucesso, dados } ou { sucesso, erro }. Assim a mensagem
// amigável chega à interface, já que o Next.js oculta erros lançados em produção.
async function protegerAcao(mensagemPadrao, operacao) {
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

function textoOuNulo(texto) {
  return texto === '' ? null : texto;
}

/* -------------------------------------------------------------------------- */
/* Ferramentas                                                                 */
/* -------------------------------------------------------------------------- */

export async function listarFerramentas() {
  return protegerAcao('Não foi possível carregar as ferramentas.', async () =>
    exigirDados(
      await obterClienteSupabase().from('ferramentas').select('*').order('nome'),
    ),
  );
}

export async function cadastrarFerramenta(dadosRecebidos) {
  return protegerAcao('Não foi possível cadastrar a ferramenta.', async () => {
    const { nome, categoria, descricao, documentacao_url } = validar(
      esquemaFerramenta,
      dadosRecebidos,
    );

    return exigirDados(
      await obterClienteSupabase()
        .from('ferramentas')
        .insert({
          nome,
          categoria,
          descricao: textoOuNulo(descricao),
          documentacao_url: textoOuNulo(documentacao_url),
        })
        .select()
        .single(),
    );
  });
}

export async function excluirFerramenta(idRecebido) {
  return protegerAcao('Não foi possível excluir a ferramenta.', async () => {
    const id = validar(esquemaId, idRecebido);
    const supabase = obterClienteSupabase();

    // Os vínculos saem primeiro para não violar a chave estrangeira.
    exigirDados(
      await supabase.from('projeto_ferramentas').delete().eq('ferramenta_id', id),
    );
    exigirExclusao(
      await supabase.from('ferramentas').delete().eq('id', id).select('id'),
    );
    return null;
  });
}

/* -------------------------------------------------------------------------- */
/* Projetos                                                                    */
/* -------------------------------------------------------------------------- */

export async function listarProjetos() {
  return protegerAcao('Não foi possível carregar os projetos.', async () =>
    exigirDados(
      await obterClienteSupabase()
        .from('projetos')
        .select('*')
        .order('created_at', { ascending: false }),
    ),
  );
}

export async function cadastrarProjeto(dadosRecebidos) {
  return protegerAcao('Não foi possível criar o projeto.', async () => {
    const { nome, descricao, status } = validar(esquemaProjeto, dadosRecebidos);

    return exigirDados(
      await obterClienteSupabase()
        .from('projetos')
        .insert({ nome, descricao: textoOuNulo(descricao), status })
        .select()
        .single(),
    );
  });
}

export async function atualizarProjeto(idRecebido, dadosRecebidos) {
  return protegerAcao('Não foi possível salvar o projeto.', async () => {
    const id = validar(esquemaId, idRecebido);
    const { nome, descricao, status } = validar(esquemaProjeto, dadosRecebidos);

    return exigirDados(
      await obterClienteSupabase()
        .from('projetos')
        .update({ nome, descricao: textoOuNulo(descricao), status })
        .eq('id', id)
        .select()
        .single(),
    );
  });
}

export async function excluirProjeto(idRecebido) {
  return protegerAcao('Não foi possível excluir o projeto.', async () => {
    const id = validar(esquemaId, idRecebido);
    const supabase = obterClienteSupabase();

    const arquivos = exigirDados(
      await supabase
        .from('projeto_documentos')
        .select('arquivo_caminho')
        .eq('projeto_id', id)
        .not('arquivo_caminho', 'is', null),
    ).map(({ arquivo_caminho }) => arquivo_caminho);

    // Os registros dependentes saem primeiro para não violar as chaves estrangeiras.
    for (const tabela of ['projeto_documentos', 'projeto_ferramentas', 'producao_specs']) {
      exigirDados(await supabase.from(tabela).delete().eq('projeto_id', id));
    }
    exigirExclusao(
      await supabase.from('projetos').delete().eq('id', id).select('id'),
    );
    await removerArquivos(arquivos);
    return null;
  });
}

/* -------------------------------------------------------------------------- */
/* Documentos do projeto                                                       */
/* -------------------------------------------------------------------------- */

export async function listarDocumentosDoProjeto(projetoIdRecebido) {
  return protegerAcao('Não foi possível carregar os documentos.', async () => {
    const projetoId = validar(esquemaId, projetoIdRecebido);

    return exigirDados(
      await obterClienteSupabase()
        .from('projeto_documentos')
        .select('*')
        .eq('projeto_id', projetoId)
        .order('created_at', { ascending: false }),
    );
  });
}

export async function criarDocumento(dadosRecebidos) {
  return protegerAcao('Não foi possível criar o documento.', async () => {
    const { projeto_id, tipo, titulo, conteudo, arquivo_caminho, arquivo_nome, arquivo_tipo } =
      validar(esquemaDocumento, dadosRecebidos);

    return exigirDados(
      await obterClienteSupabase()
        .from('projeto_documentos')
        .insert({
          projeto_id,
          tipo,
          titulo,
          conteudo,
          arquivo_caminho: arquivo_caminho ?? null,
          arquivo_nome: arquivo_nome ?? null,
          arquivo_tipo: arquivo_tipo ?? null,
        })
        .select()
        .single(),
    );
  });
}

export async function obterLinkArquivoDocumento(idRecebido) {
  return protegerAcao('Não foi possível abrir o arquivo original.', async () => {
    const id = validar(esquemaId, idRecebido);
    const documento = exigirDados(
      await obterClienteSupabase()
        .from('projeto_documentos')
        .select('arquivo_caminho')
        .eq('id', id)
        .single(),
    );
    if (!documento.arquivo_caminho) {
      throw new ErroAmigavel('Este documento não tem um arquivo original.');
    }
    return gerarLinkArquivo(documento.arquivo_caminho);
  });
}

export async function atualizarDocumento(idRecebido, dadosRecebidos) {
  return protegerAcao('Não foi possível salvar o documento.', async () => {
    const id = validar(esquemaId, idRecebido);
    const { titulo, conteudo } = validar(esquemaConteudoDocumento, dadosRecebidos);

    return exigirDados(
      await obterClienteSupabase()
        .from('projeto_documentos')
        .update({ titulo, conteudo })
        .eq('id', id)
        .select()
        .single(),
    );
  });
}

export async function excluirDocumento(idRecebido) {
  return protegerAcao('Não foi possível excluir o documento.', async () => {
    const id = validar(esquemaId, idRecebido);
    const supabase = obterClienteSupabase();

    const { arquivo_caminho } = exigirDados(
      await supabase.from('projeto_documentos').select('arquivo_caminho').eq('id', id).single(),
    );
    exigirExclusao(
      await supabase.from('projeto_documentos').delete().eq('id', id).select('id'),
    );
    await removerArquivos(arquivo_caminho ? [arquivo_caminho] : []);
    return null;
  });
}

/* -------------------------------------------------------------------------- */
/* Ferramentas utilizadas pelo projeto                                         */
/* -------------------------------------------------------------------------- */

export async function listarFerramentasDoProjeto(projetoIdRecebido) {
  return protegerAcao('Não foi possível carregar as ferramentas do projeto.', async () => {
    const projetoId = validar(esquemaId, projetoIdRecebido);

    const vinculos = exigirDados(
      await obterClienteSupabase()
        .from('projeto_ferramentas')
        .select('ferramenta_id')
        .eq('projeto_id', projetoId),
    );
    return vinculos.map((vinculo) => String(vinculo.ferramenta_id));
  });
}

export async function vincularFerramentaAoProjeto(projetoIdRecebido, ferramentaIdRecebido) {
  return protegerAcao('Não foi possível vincular a ferramenta.', async () => {
    const projeto_id = validar(esquemaId, projetoIdRecebido);
    const ferramenta_id = validar(esquemaId, ferramentaIdRecebido);

    exigirDados(
      await obterClienteSupabase()
        .from('projeto_ferramentas')
        .insert({ projeto_id, ferramenta_id }),
    );
    return null;
  });
}

export async function desvincularFerramentaDoProjeto(projetoIdRecebido, ferramentaIdRecebido) {
  return protegerAcao('Não foi possível desvincular a ferramenta.', async () => {
    const projetoId = validar(esquemaId, projetoIdRecebido);
    const ferramentaId = validar(esquemaId, ferramentaIdRecebido);

    exigirExclusao(
      await obterClienteSupabase()
        .from('projeto_ferramentas')
        .delete()
        .eq('projeto_id', projetoId)
        .eq('ferramenta_id', ferramentaId)
        .select('ferramenta_id'),
    );
    return null;
  });
}

/* -------------------------------------------------------------------------- */
/* Produção: geração da spec                                                   */
/* -------------------------------------------------------------------------- */

function traduzirErroGemini(erro) {
  const mensagemOriginal = erro.message ?? '';

  if (erro.name === 'AbortError' || /timed? ?out/i.test(mensagemOriginal)) {
    return 'O Gemini demorou demais para responder. Tente novamente.';
  }
  if (
    mensagemOriginal.includes('API_KEY_INVALID') ||
    erro.status === 401 ||
    erro.status === 403
  ) {
    return 'O Gemini recusou a chave. Confira GEMINI_API_KEY no arquivo .env.local.';
  }
  if (erro.status === 404) {
    return `O modelo ${MODELO_GEMINI} não está disponível para esta chave. Troque MODELO_GEMINI em constantes.js.`;
  }
  if (erro.status === 429) {
    return 'O limite de uso do Gemini foi atingido. Aguarde um pouco e tente novamente.';
  }
  if (erro.status >= 500) {
    return 'O Gemini está indisponível no momento. Tente novamente em instantes.';
  }
  return 'Não foi possível gerar a spec com o Gemini.';
}

async function gerarTextoComGemini(prompt) {
  if (!process.env.GEMINI_API_KEY) {
    throw new ErroAmigavel(
      'Gemini não configurado: preencha GEMINI_API_KEY no arquivo .env.local e reinicie o servidor.',
    );
  }

  const inteligenciaArtificial = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { timeout: TEMPO_LIMITE_GEMINI_MS },
  });

  let resposta;
  try {
    resposta = await inteligenciaArtificial.models.generateContent({
      model: MODELO_GEMINI,
      contents: prompt,
    });
  } catch (erro) {
    console.error('Erro do Gemini:', erro);
    throw new ErroAmigavel(traduzirErroGemini(erro));
  }

  // O texto vem vazio quando a resposta é bloqueada pelos filtros do modelo.
  if (!resposta.text?.trim()) {
    throw new ErroAmigavel(
      'O Gemini não devolveu nenhum conteúdo. Reformule o objetivo e tente novamente.',
    );
  }
  return removerBlocoExterno(resposta.text);
}

export async function gerarSpec(dadosRecebidos) {
  return protegerAcao('Não foi possível gerar a spec.', async () => {
    const { projeto_id, titulo_spec, ferramenta_ids, intuito } = validar(
      esquemaGeracaoSpec,
      dadosRecebidos,
    );
    const supabase = obterClienteSupabase();

    const projeto = exigirDados(
      await supabase.from('projetos').select('*').eq('id', projeto_id).single(),
    );
    const ferramentas = exigirDados(
      await supabase.from('ferramentas').select('*').in('id', ferramenta_ids),
    );
    if (ferramentas.length !== ferramenta_ids.length) {
      throw new ErroAmigavel('Uma das ferramentas selecionadas não existe mais no catálogo.');
    }

    const prompt = montarPrompt({
      projeto,
      ferramentas,
      tituloSpec: titulo_spec,
      intuito,
    });
    const specGerado = await gerarTextoComGemini(prompt);

    // Se só o salvamento falhar, a spec ainda é devolvida para não perder a geração.
    const { error: erroAoSalvar } = await supabase.from('producao_specs').insert({
      projeto_id,
      titulo_spec,
      prompt_utilizado: prompt,
      spec_gerado: specGerado,
    });
    if (erroAoSalvar) console.error('Erro ao salvar a spec:', erroAoSalvar);

    return { specGerado, salvo: !erroAoSalvar };
  });
}
