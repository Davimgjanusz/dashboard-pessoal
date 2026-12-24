'use server';

import { randomUUID } from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import { obterClienteSupabase } from '@/biblioteca/clienteSupabase';
import { ErroAmigavel } from '@/biblioteca/ErroAmigavel';
import { LIMITE_BYTES_ZIP, ehArquivoZip } from '@/biblioteca/arquivos';
import { lerPacoteZip } from '@/biblioteca/pacoteZip';
import {
  EXTENSOES_ACEITAS,
  LIMITE_BYTES_ARQUIVO,
  LIMITE_BYTES_ARQUIVOS_NA_SPEC,
  LIMITE_BYTES_ENVIO_EM_LINHA,
  MODELO_PADRAO,
  MODELOS_GEMINI,
  NOME_BUCKET_ARMAZENAMENTO,
  TIPOS_ARQUIVO,
  formatarTamanho,
  identificarTipoArquivo,
} from './constantes';
import {
  esquemaConteudoSpec,
  esquemaDestinoMovimento,
  esquemaFerramenta,
  esquemaGeracaoSpec,
  esquemaId,
  esquemaIntuitoModelo,
  esquemaNomeItem,
  esquemaPasta,
  esquemaProjeto,
} from './esquemas';
import { caminhoDoArquivo } from './diretorioUtils';
import { montarPrompt, removerBlocoExterno } from './montarPrompt';

const TEMPO_LIMITE_GEMINI_MS = 120000;

/* -------------------------------------------------------------------------- */
/* Funções auxiliares                                                          */
/* -------------------------------------------------------------------------- */

// Auxiliares compartilhados entre os módulos (tradução de erro, validação, empacotamento).
import {
  exigirDados,
  exigirExclusao,
  exigirSucessoArmazenamento,
  protegerAcao,
  textoOuNulo,
  validar,
} from '@/biblioteca/acoesSupabase';


function armazenamento() {
  return obterClienteSupabase().storage.from(NOME_BUCKET_ARMAZENAMENTO);
}

// Devolve a pasta indicada e todas as subpastas dela, em qualquer profundidade.
function coletarPastasDescendentes(pastas, pastaRaizId) {
  const ids = [String(pastaRaizId)];
  for (let indice = 0; indice < ids.length; indice += 1) {
    pastas
      .filter((pasta) => String(pasta.pasta_pai_id) === ids[indice])
      .forEach((pasta) => {
        if (!ids.includes(String(pasta.id))) ids.push(String(pasta.id));
      });
  }
  return ids;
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
    const { nome, categoria, area, descricao, documentacao_url } = validar(
      esquemaFerramenta,
      dadosRecebidos,
    );

    return exigirDados(
      await obterClienteSupabase()
        .from('ferramentas')
        .insert({
          nome,
          categoria,
          area: textoOuNulo(area),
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

    // As specs geradas para o projeto são apagadas junto, para não violar a chave estrangeira.
    exigirDados(await supabase.from('producao_specs').delete().eq('projeto_id', id));
    exigirExclusao(
      await supabase.from('projetos').delete().eq('id', id).select('id'),
    );
    return null;
  });
}

/* -------------------------------------------------------------------------- */
/* Diretório: pastas e arquivos                                                */
/* -------------------------------------------------------------------------- */

export async function listarDiretorio() {
  return protegerAcao('Não foi possível carregar o diretório.', async () => {
    const supabase = obterClienteSupabase();
    const [respostaPastas, respostaArquivos] = await Promise.all([
      supabase.from('diretorio_pastas').select('*').order('nome'),
      supabase.from('diretorio_arquivos').select('*').order('nome'),
    ]);
    return {
      pastas: exigirDados(respostaPastas),
      arquivos: exigirDados(respostaArquivos),
    };
  });
}

export async function criarPasta(dadosRecebidos) {
  return protegerAcao('Não foi possível criar a pasta.', async () => {
    const { nome, pasta_pai_id } = validar(esquemaPasta, dadosRecebidos);

    return exigirDados(
      await obterClienteSupabase()
        .from('diretorio_pastas')
        .insert({ nome, pasta_pai_id })
        .select()
        .single(),
    );
  });
}

export async function renomearPasta(idRecebido, dadosRecebidos) {
  return protegerAcao('Não foi possível renomear a pasta.', async () => {
    const id = validar(esquemaId, idRecebido);
    const { nome } = validar(esquemaNomeItem, dadosRecebidos);

    return exigirDados(
      await obterClienteSupabase()
        .from('diretorio_pastas')
        .update({ nome })
        .eq('id', id)
        .select()
        .single(),
    );
  });
}

// Move uma pasta para outra pasta (ou para a raiz, com destino null).
// Recusa destinos que estejam dentro da própria pasta, para não criar ciclos.
export async function moverPasta(idRecebido, dadosRecebidos) {
  return protegerAcao('Não foi possível mover a pasta.', async () => {
    const id = validar(esquemaId, idRecebido);
    const { pasta_destino_id } = validar(esquemaDestinoMovimento, dadosRecebidos);
    const supabase = obterClienteSupabase();

    if (pasta_destino_id !== null) {
      const pastas = exigirDados(await supabase.from('diretorio_pastas').select('id, pasta_pai_id'));
      const descendentes = coletarPastasDescendentes(pastas, id);
      if (descendentes.includes(String(pasta_destino_id))) {
        throw new ErroAmigavel('Não é possível mover uma pasta para dentro dela mesma ou de uma subpasta.');
      }
    }

    return exigirDados(
      await supabase
        .from('diretorio_pastas')
        .update({ pasta_pai_id: pasta_destino_id })
        .eq('id', id)
        .select()
        .single(),
    );
  });
}

export async function moverArquivo(idRecebido, dadosRecebidos) {
  return protegerAcao('Não foi possível mover o arquivo.', async () => {
    const id = validar(esquemaId, idRecebido);
    const { pasta_destino_id } = validar(esquemaDestinoMovimento, dadosRecebidos);

    return exigirDados(
      await obterClienteSupabase()
        .from('diretorio_arquivos')
        .update({ pasta_id: pasta_destino_id })
        .eq('id', id)
        .select()
        .single(),
    );
  });
}

// Exclui a pasta, as subpastas e os arquivos dentro delas, inclusive no Storage.
export async function excluirPasta(idRecebido) {
  return protegerAcao('Não foi possível excluir a pasta.', async () => {
    const id = validar(esquemaId, idRecebido);
    const supabase = obterClienteSupabase();

    const pastas = exigirDados(
      await supabase.from('diretorio_pastas').select('id, pasta_pai_id'),
    );
    const arquivos = exigirDados(
      await supabase.from('diretorio_arquivos').select('id, pasta_id, caminho_storage'),
    );

    const idsPastas = coletarPastasDescendentes(pastas, id);
    const arquivosAfetados = arquivos.filter((arquivo) =>
      idsPastas.includes(String(arquivo.pasta_id)),
    );

    if (arquivosAfetados.length > 0) {
      exigirSucessoArmazenamento(
        (await armazenamento().remove(arquivosAfetados.map((a) => a.caminho_storage))).error,
      );
      exigirDados(
        await supabase
          .from('diretorio_arquivos')
          .delete()
          .in('id', arquivosAfetados.map((arquivo) => arquivo.id))
          .select('id'),
      );
    }

    exigirExclusao(
      await supabase.from('diretorio_pastas').delete().in('id', idsPastas).select('id'),
    );
    return null;
  });
}

// Grava um arquivo no Storage e registra a linha. Se o registro falhar, remove o
// binário para não deixar objeto órfão no bucket.
async function gravarArquivo({ pasta_id, nome, mime, bytes }) {
  const caminhoStorage = randomUUID();
  const { error: erroEnvio } = await armazenamento().upload(caminhoStorage, bytes, {
    contentType: mime,
    upsert: false,
  });
  exigirSucessoArmazenamento(erroEnvio);

  const { data, error } = await obterClienteSupabase()
    .from('diretorio_arquivos')
    .insert({
      pasta_id,
      nome,
      tipo_mime: mime,
      tamanho_bytes: bytes.length ?? bytes.size,
      caminho_storage: caminhoStorage,
    })
    .select()
    .single();

  if (error) {
    await armazenamento().remove([caminhoStorage]);
    exigirDados({ data, error });
  }
  return data;
}

// Importa um .zip: recria as pastas internas e grava os arquivos aceitos.
export async function importarZip(formulario) {
  return protegerAcao('Não foi possível importar o arquivo .zip.', async () => {
    const pacote = formulario.get('arquivo');
    if (!(pacote instanceof File) || pacote.size === 0) {
      throw new ErroAmigavel('Selecione um arquivo .zip para importar.');
    }
    if (!ehArquivoZip(pacote.name)) {
      throw new ErroAmigavel('O arquivo selecionado não é um .zip.');
    }
    if (pacote.size > LIMITE_BYTES_ZIP) {
      throw new ErroAmigavel(
        `O pacote tem ${formatarTamanho(pacote.size)}. O limite é ${formatarTamanho(LIMITE_BYTES_ZIP)}.`,
      );
    }

    const pastaRecebida = formulario.get('pasta_id');
    const pastaDestinoId = pastaRecebida ? validar(esquemaId, pastaRecebida) : null;

    const { aceitos, ignorados } = lerPacoteZip(await pacote.arrayBuffer());
    const supabase = obterClienteSupabase();

    // Pastas que já existem são reaproveitadas, em vez de duplicadas.
    const pastasExistentes = exigirDados(await supabase.from('diretorio_pastas').select('id, nome, pasta_pai_id'));
    const porCaminho = new Map();
    let pastasCriadas = 0;

    async function garantirPasta(partes) {
      let paiId = pastaDestinoId;
      let caminho = '';

      for (const nomePasta of partes) {
        caminho = `${caminho}/${nomePasta}`;
        if (porCaminho.has(caminho)) {
          paiId = porCaminho.get(caminho);
          continue;
        }

        const existente = pastasExistentes.find(
          (pasta) => pasta.nome === nomePasta && String(pasta.pasta_pai_id ?? '') === String(paiId ?? ''),
        );
        if (existente) {
          paiId = existente.id;
        } else {
          const criada = exigirDados(
            await supabase
              .from('diretorio_pastas')
              .insert({ nome: nomePasta, pasta_pai_id: paiId })
              .select('id, nome, pasta_pai_id')
              .single(),
          );
          pastasExistentes.push(criada);
          pastasCriadas += 1;
          paiId = criada.id;
        }
        porCaminho.set(caminho, paiId);
      }
      return paiId;
    }

    // As pastas são criadas em sequência (uma depende da outra); os arquivos vão
    // em pequenos lotes, para não abrir centenas de conexões de uma vez.
    const comPasta = [];
    for (const item of aceitos) {
      comPasta.push({ item, pastaId: await garantirPasta(item.pastas) });
    }

    let importados = 0;
    for (let i = 0; i < comPasta.length; i += 5) {
      const lote = comPasta.slice(i, i + 5);
      await Promise.all(
        lote.map(async ({ item, pastaId }) => {
          await gravarArquivo({ pasta_id: pastaId, nome: item.nome, mime: item.tipo.mime, bytes: item.bytes });
          importados += 1;
        }),
      );
    }

    return { importados, ignorados: ignorados.length, pastasCriadas, detalhesIgnorados: ignorados.slice(0, 10) };
  });
}

export async function enviarArquivo(formulario) {
  return protegerAcao('Não foi possível enviar o arquivo.', async () => {
    const arquivo = formulario.get('arquivo');
    if (!(arquivo instanceof File) || arquivo.size === 0) {
      throw new ErroAmigavel('Selecione um arquivo para enviar.');
    }

    const tipo = identificarTipoArquivo(arquivo.name);
    if (!tipo) {
      throw new ErroAmigavel(`Tipo de arquivo não aceito. Use: ${EXTENSOES_ACEITAS.join(', ')}.`);
    }
    if (arquivo.size > LIMITE_BYTES_ARQUIVO) {
      throw new ErroAmigavel(
        `O arquivo tem ${formatarTamanho(arquivo.size)}. O limite é ${formatarTamanho(LIMITE_BYTES_ARQUIVO)}.`,
      );
    }

    const { nome } = validar(esquemaNomeItem, { nome: arquivo.name });
    const pastaRecebida = formulario.get('pasta_id');
    const pasta_id = pastaRecebida ? validar(esquemaId, pastaRecebida) : null;

    // A chave no Storage é um UUID; o nome original fica só no banco.
    const caminhoStorage = randomUUID();
    const { error: erroEnvio } = await armazenamento().upload(caminhoStorage, arquivo, {
      contentType: tipo.mime,
      upsert: false,
    });
    exigirSucessoArmazenamento(erroEnvio);

    const { data, error } = await obterClienteSupabase()
      .from('diretorio_arquivos')
      .insert({
        pasta_id,
        nome,
        tipo_mime: tipo.mime,
        tamanho_bytes: arquivo.size,
        caminho_storage: caminhoStorage,
      })
      .select()
      .single();

    // Se o registro não for salvo, o arquivo enviado não pode ficar órfão no Storage.
    if (error) {
      await armazenamento().remove([caminhoStorage]);
      exigirDados({ data, error });
    }
    return data;
  });
}

export async function renomearArquivo(idRecebido, dadosRecebidos) {
  return protegerAcao('Não foi possível renomear o arquivo.', async () => {
    const id = validar(esquemaId, idRecebido);
    const { nome } = validar(esquemaNomeItem, dadosRecebidos);

    return exigirDados(
      await obterClienteSupabase()
        .from('diretorio_arquivos')
        .update({ nome })
        .eq('id', id)
        .select()
        .single(),
    );
  });
}

// Gera um link temporário (5 minutos) para abrir o arquivo do bucket privado.
export async function obterLinkArquivo(idRecebido) {
  return protegerAcao('Não foi possível abrir o arquivo.', async () => {
    const id = validar(esquemaId, idRecebido);
    const arquivo = exigirDados(
      await obterClienteSupabase().from('diretorio_arquivos').select('caminho_storage').eq('id', id).single(),
    );

    const { data, error } = await armazenamento().createSignedUrl(arquivo.caminho_storage, 300);
    exigirSucessoArmazenamento(error);
    return data.signedUrl;
  });
}

export async function excluirArquivo(idRecebido) {
  return protegerAcao('Não foi possível excluir o arquivo.', async () => {
    const id = validar(esquemaId, idRecebido);
    const supabase = obterClienteSupabase();

    const arquivo = exigirDados(
      await supabase.from('diretorio_arquivos').select('*').eq('id', id).single(),
    );
    exigirSucessoArmazenamento((await armazenamento().remove([arquivo.caminho_storage])).error);
    exigirExclusao(
      await supabase.from('diretorio_arquivos').delete().eq('id', id).select('id'),
    );
    return null;
  });
}

/* -------------------------------------------------------------------------- */
/* Produção: geração da spec                                                   */
/* -------------------------------------------------------------------------- */

// Baixa os arquivos do Storage e prepara o conteúdo para o Gemini.
async function baixarArquivos(arquivos) {
  return Promise.all(
    arquivos.map(async (arquivo) => {
      const { data, error } = await armazenamento().download(arquivo.caminho_storage);
      exigirSucessoArmazenamento(error);

      const tipo = TIPOS_ARQUIVO.find(({ mime }) => mime === arquivo.tipo_mime);
      return {
        nome: arquivo.nome,
        mime: arquivo.tipo_mime,
        envio: tipo?.envio ?? 'binario',
        bytes: Buffer.from(await data.arrayBuffer()),
      };
    }),
  );
}

function esperar(milissegundos) {
  return new Promise((resolver) => setTimeout(resolver, milissegundos));
}

// Envia um arquivo grande pela Files API e espera o Gemini terminar de processá-lo.
async function enviarParaFilesApi(cliente, { nome, mime, bytes }, enviados) {
  try {
    let arquivo = await cliente.files.upload({
      file: new Blob([bytes], { type: mime }),
      config: { mimeType: mime, displayName: nome },
    });
    enviados.push(arquivo.name);

    // PDFs e imagens passam por processamento antes de poderem ser lidos.
    for (let tentativa = 0; tentativa < 60 && arquivo.state !== 'ACTIVE'; tentativa += 1) {
      if (arquivo.state === 'FAILED') {
        throw new ErroAmigavel(`O Gemini não conseguiu processar o arquivo "${nome}".`);
      }
      await esperar(2000);
      arquivo = await cliente.files.get({ name: arquivo.name });
    }
    if (arquivo.state !== 'ACTIVE') {
      throw new ErroAmigavel(`O Gemini demorou demais para processar "${nome}". Tente novamente.`);
    }
    return arquivo;
  } catch (erro) {
    if (erro instanceof ErroAmigavel) throw erro;
    console.error('Erro da Files API do Gemini:', erro);
    throw new ErroAmigavel(traduzirErroGemini(erro));
  }
}

async function removerDaFilesApi(cliente, nomes) {
  for (const nome of nomes) {
    try {
      await cliente.files.delete({ name: nome });
    } catch (erro) {
      console.error(`Não foi possível apagar "${nome}" da Files API:`, erro);
    }
  }
}

async function montarPartesDosArquivos(cliente, conteudos, enviados) {
  const partes = [];
  for (const { nome, mime, envio, bytes } of conteudos) {
    if (envio === 'texto') {
      partes.push({ text: `--- Conteúdo de texto do arquivo "${nome}" ---\n${bytes.toString('utf8')}` });
    } else if (bytes.length <= LIMITE_BYTES_ENVIO_EM_LINHA) {
      partes.push(
        { text: `--- Arquivo anexado "${nome}" (${mime}) ---` },
        { inlineData: { mimeType: mime, data: bytes.toString('base64') } },
      );
    } else {
      const arquivoGemini = await enviarParaFilesApi(cliente, { nome, mime, bytes }, enviados);
      partes.push(
        { text: `--- Arquivo anexado "${nome}" (${mime}), enviado pela Files API ---` },
        { fileData: { mimeType: mime, fileUri: arquivoGemini.uri } },
      );
    }
  }
  return partes;
}

function traduzirErroGemini(erro, modelo = MODELO_PADRAO) {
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
    return `O modelo "${modelo}" não está disponível para esta chave ou foi descontinuado. Escolha outro modelo no seletor e gere novamente.`;
  }
  if (erro.status === 429) {
    return 'O limite de uso do Gemini foi atingido. Aguarde um pouco e tente novamente.';
  }
  if (erro.status >= 500) {
    return 'O Gemini está indisponível no momento. Tente novamente em instantes.';
  }
  return 'Não foi possível gerar a spec com o Gemini.';
}

function criarClienteGemini() {
  if (!process.env.GEMINI_API_KEY) {
    throw new ErroAmigavel(
      'Gemini não configurado: preencha GEMINI_API_KEY no arquivo .env.local e reinicie o servidor.',
    );
  }

  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { timeout: TEMPO_LIMITE_GEMINI_MS },
  });
}

async function gerarTextoComGemini(cliente, partes, modelo) {
  let resposta;
  try {
    resposta = await cliente.models.generateContent({
      model: modelo,
      contents: [{ role: 'user', parts: partes }],
    });
  } catch (erro) {
    console.error('Erro do Gemini:', erro);
    throw new ErroAmigavel(traduzirErroGemini(erro, modelo));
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
    const { projeto_id, titulo_spec, ferramenta_ids, arquivo_ids, intuito, modelo } = validar(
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

    const arquivos =
      arquivo_ids.length > 0
        ? exigirDados(await supabase.from('diretorio_arquivos').select('*').in('id', arquivo_ids))
        : [];
    if (arquivos.length !== arquivo_ids.length) {
      throw new ErroAmigavel('Um dos arquivos selecionados não existe mais no diretório.');
    }

    const tamanhoTotal = arquivos.reduce((total, arquivo) => total + Number(arquivo.tamanho_bytes), 0);
    if (tamanhoTotal > LIMITE_BYTES_ARQUIVOS_NA_SPEC) {
      throw new ErroAmigavel(
        `Os arquivos selecionados somam ${formatarTamanho(tamanhoTotal)}, acima do limite de ${formatarTamanho(LIMITE_BYTES_ARQUIVOS_NA_SPEC)} por geração. Desmarque algum arquivo para continuar.`,
      );
    }

    const nomesArquivos = arquivos.map((arquivo) => arquivo.nome);
    const conteudosDosArquivos = await baixarArquivos(arquivos);

    // As pastas entram só para que o prompt cite o caminho completo de cada arquivo.
    const pastas = arquivos.length > 0
      ? exigirDados(await supabase.from('diretorio_pastas').select('id, nome, pasta_pai_id'))
      : [];

    const prompt = montarPrompt({
      projeto,
      ferramentas,
      tituloSpec: titulo_spec,
      intuito,
      arquivos: arquivos.map((arquivo) => ({ ...arquivo, caminho: caminhoDoArquivo(pastas, arquivo) })),
    });
    const cliente = criarClienteGemini();
    const enviadosNaApi = [];
    let specGerado;
    try {
      const partesArquivos = await montarPartesDosArquivos(cliente, conteudosDosArquivos, enviadosNaApi);
      specGerado = await gerarTextoComGemini(cliente, [{ text: prompt }, ...partesArquivos], modelo);
    } finally {
      // Os arquivos da Files API expiram sozinhos em 48 horas, mas é melhor apagá-los já.
      await removerDaFilesApi(cliente, enviadosNaApi);
    }

    // Se só o salvamento falhar, a spec ainda é devolvida para não perder a geração.
    const { data: specSalva, error: erroAoSalvar } = await supabase
      .from('producao_specs')
      .insert({
        projeto_id,
        titulo_spec,
        prompt_utilizado: prompt,
        spec_gerado: specGerado,
        arquivos_utilizados: nomesArquivos,
        modelo,
      })
      .select('id')
      .single();
    if (erroAoSalvar) console.error('Erro ao salvar a spec:', erroAoSalvar);

    return { specGerado, salvo: !erroAoSalvar, idSpec: specSalva?.id ?? null, modelo };
  });
}

/* -------------------------------------------------------------------------- */
/* Histórico de specs                                                          */
/* -------------------------------------------------------------------------- */

// Lista só os metadados; o texto completo da spec é carregado ao abrir.
export async function listarSpecs(projetoIdRecebido) {
  return protegerAcao('Não foi possível carregar o histórico de specs.', async () => {
    const projetoId = validar(esquemaId, projetoIdRecebido);
    const linhas = exigirDados(
      await obterClienteSupabase()
        .from('producao_specs')
        .select('id, projeto_id, titulo_spec, arquivos_utilizados, modelo, created_at')
        .eq('projeto_id', projetoId)
        .order('created_at', { ascending: false }),
    );
    return linhas;
  });
}

export async function obterSpec(idRecebido) {
  return protegerAcao('Não foi possível abrir a spec.', async () => {
    const id = validar(esquemaId, idRecebido);
    return exigirDados(
      await obterClienteSupabase().from('producao_specs').select('*').eq('id', id).single(),
    );
  });
}

export async function atualizarConteudoSpec(idRecebido, conteudoRecebido) {
  return protegerAcao('Não foi possível salvar a spec.', async () => {
    const id = validar(esquemaId, idRecebido);
    const { conteudo } = validar(esquemaConteudoSpec, { conteudo: conteudoRecebido });

    return exigirDados(
      await obterClienteSupabase()
        .from('producao_specs')
        .update({ spec_gerado: conteudo })
        .eq('id', id)
        .select('id, spec_gerado')
        .single(),
    );
  });
}

export async function excluirSpec(idRecebido) {
  return protegerAcao('Não foi possível excluir a spec.', async () => {
    const id = validar(esquemaId, idRecebido);
    exigirExclusao(
      await obterClienteSupabase().from('producao_specs').delete().eq('id', id).select('id'),
    );
    return null;
  });
}

/* -------------------------------------------------------------------------- */
/* Modelos de intuito                                                          */
/* -------------------------------------------------------------------------- */

export async function listarIntuitoModelos() {
  return protegerAcao('Não foi possível carregar os modelos de intuito.', async () =>
    exigirDados(
      await obterClienteSupabase().from('intuito_modelos').select('*').order('nome'),
    ),
  );
}

export async function criarIntuitoModelo(dadosRecebidos) {
  return protegerAcao('Não foi possível criar o modelo de intuito.', async () => {
    const { nome, texto } = validar(esquemaIntuitoModelo, dadosRecebidos);
    return exigirDados(
      await obterClienteSupabase()
        .from('intuito_modelos')
        .insert({ nome, texto })
        .select()
        .single(),
    );
  });
}

export async function atualizarIntuitoModelo(idRecebido, dadosRecebidos) {
  return protegerAcao('Não foi possível salvar o modelo de intuito.', async () => {
    const id = validar(esquemaId, idRecebido);
    const { nome, texto } = validar(esquemaIntuitoModelo, dadosRecebidos);
    return exigirDados(
      await obterClienteSupabase()
        .from('intuito_modelos')
        .update({ nome, texto })
        .eq('id', id)
        .select()
        .single(),
    );
  });
}

export async function excluirIntuitoModelo(idRecebido) {
  return protegerAcao('Não foi possível excluir o modelo de intuito.', async () => {
    const id = validar(esquemaId, idRecebido);
    exigirExclusao(
      await obterClienteSupabase().from('intuito_modelos').delete().eq('id', id).select('id'),
    );
    return null;
  });
}
