'use server';

import { randomUUID } from 'node:crypto';
import {
  exigirDados,
  exigirExclusao,
  exigirSucessoArmazenamento,
  protegerAcao,
  textoOuNulo,
  validar,
} from '@/biblioteca/acoesSupabase';
import { obterClienteSupabase } from '@/biblioteca/clienteSupabase';
import { ErroAmigavel } from '@/biblioteca/ErroAmigavel';
import { LIMITE_BYTES_ZIP, ehArquivoZip } from '@/biblioteca/arquivos';
import { lerPacoteZip } from '@/biblioteca/pacoteZip';
import {
  EXTENSOES_ACEITAS,
  LIMITE_BYTES_ARQUIVO,
  NOME_BUCKET_CONHECIMENTO,
  formatarTamanho,
  identificarTipoArquivo,
} from './constantes';
import { esquemaDocumento, esquemaId, esquemaMateria, esquemaNomeItem } from './esquemas';

function armazenamento() {
  return obterClienteSupabase().storage.from(NOME_BUCKET_CONHECIMENTO);
}

/* -------------------------------------------------------------------------- */
/* Matérias                                                                    */
/* -------------------------------------------------------------------------- */

export async function listarMaterias() {
  return protegerAcao('Não foi possível carregar as matérias.', async () =>
    exigirDados(await obterClienteSupabase().from('conhecimento_materias').select('*').order('nome')),
  );
}

export async function criarMateria(dadosRecebidos) {
  return protegerAcao('Não foi possível criar a matéria.', async () => {
    const { divisao, nome, descricao } = validar(esquemaMateria, dadosRecebidos);

    return exigirDados(
      await obterClienteSupabase()
        .from('conhecimento_materias')
        .insert({ divisao, nome, descricao: textoOuNulo(descricao) })
        .select()
        .single(),
    );
  });
}

export async function atualizarMateria(idRecebido, dadosRecebidos) {
  return protegerAcao('Não foi possível salvar a matéria.', async () => {
    const id = validar(esquemaId, idRecebido);
    const { divisao, nome, descricao } = validar(esquemaMateria, dadosRecebidos);

    return exigirDados(
      await obterClienteSupabase()
        .from('conhecimento_materias')
        .update({ divisao, nome, descricao: textoOuNulo(descricao) })
        .eq('id', id)
        .select()
        .single(),
    );
  });
}

// Exclui a matéria com os documentos e os arquivos dela, inclusive no Storage.
export async function excluirMateria(idRecebido) {
  return protegerAcao('Não foi possível excluir a matéria.', async () => {
    const id = validar(esquemaId, idRecebido);
    const supabase = obterClienteSupabase();

    const arquivos = exigirDados(
      await supabase.from('conhecimento_arquivos').select('id, caminho_storage').eq('materia_id', id),
    );
    if (arquivos.length > 0) {
      exigirSucessoArmazenamento(
        (await armazenamento().remove(arquivos.map((arquivo) => arquivo.caminho_storage))).error,
      );
    }

    // Os dependentes saem antes para não violar a chave estrangeira.
    exigirDados(await supabase.from('conhecimento_arquivos').delete().eq('materia_id', id));
    exigirDados(await supabase.from('conhecimento_documentos').delete().eq('materia_id', id));
    exigirExclusao(
      await supabase.from('conhecimento_materias').delete().eq('id', id).select('id'),
    );
    return null;
  });
}

/* -------------------------------------------------------------------------- */
/* Conteúdo de uma matéria                                                     */
/* -------------------------------------------------------------------------- */

export async function listarConteudoDaMateria(materiaIdRecebido) {
  return protegerAcao('Não foi possível carregar o conteúdo da matéria.', async () => {
    const materiaId = validar(esquemaId, materiaIdRecebido);
    const supabase = obterClienteSupabase();

    const [respostaArquivos, respostaDocumentos] = await Promise.all([
      supabase.from('conhecimento_arquivos').select('*').eq('materia_id', materiaId).order('nome'),
      supabase
        .from('conhecimento_documentos')
        .select('id, materia_id, titulo, created_at, atualizado_em')
        .eq('materia_id', materiaId)
        .order('titulo'),
    ]);

    return {
      arquivos: exigirDados(respostaArquivos),
      documentos: exigirDados(respostaDocumentos),
    };
  });
}

/* -------------------------------------------------------------------------- */
/* Arquivos importados                                                         */
/* -------------------------------------------------------------------------- */

export async function importarArquivo(formulario) {
  return protegerAcao('Não foi possível importar o arquivo.', async () => {
    const arquivo = formulario.get('arquivo');
    if (!(arquivo instanceof File) || arquivo.size === 0) {
      throw new ErroAmigavel('Selecione um arquivo para importar.');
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
    const materia_id = validar(esquemaId, formulario.get('materia_id'));

    // A chave no Storage é um UUID; o nome original fica só no banco.
    const caminhoStorage = randomUUID();
    const { error: erroEnvio } = await armazenamento().upload(caminhoStorage, arquivo, {
      contentType: tipo.mime,
      upsert: false,
    });
    exigirSucessoArmazenamento(erroEnvio);

    const { data, error } = await obterClienteSupabase()
      .from('conhecimento_arquivos')
      .insert({
        materia_id,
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

// Importa um .zip para a matéria. Como matérias não têm pastas, o caminho de
// dentro do pacote vira parte do nome, para a origem do arquivo não se perder.
export async function importarZipNaMateria(formulario) {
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

    const materia_id = validar(esquemaId, formulario.get('materia_id'));
    const { aceitos, ignorados } = lerPacoteZip(await pacote.arrayBuffer());
    const supabase = obterClienteSupabase();

    const criados = [];
    for (let i = 0; i < aceitos.length; i += 5) {
      const lote = aceitos.slice(i, i + 5);
      const resultados = await Promise.all(
        lote.map(async (item) => {
          const nomeComCaminho = [...item.pastas, item.nome].join(' / ').slice(0, 200);
          const caminhoStorage = randomUUID();

          const { error: erroEnvio } = await armazenamento().upload(caminhoStorage, item.bytes, {
            contentType: item.tipo.mime,
            upsert: false,
          });
          exigirSucessoArmazenamento(erroEnvio);

          const { data, error } = await supabase
            .from('conhecimento_arquivos')
            .insert({
              materia_id,
              nome: nomeComCaminho,
              tipo_mime: item.tipo.mime,
              tamanho_bytes: item.bytes.length,
              caminho_storage: caminhoStorage,
            })
            .select()
            .single();

          if (error) {
            await armazenamento().remove([caminhoStorage]);
            exigirDados({ data, error });
          }
          return data;
        }),
      );
      criados.push(...resultados);
    }

    return {
      importados: criados.length,
      ignorados: ignorados.length,
      detalhesIgnorados: ignorados.slice(0, 10),
      arquivos: criados,
    };
  });
}

export async function renomearArquivo(idRecebido, dadosRecebidos) {
  return protegerAcao('Não foi possível renomear o arquivo.', async () => {
    const id = validar(esquemaId, idRecebido);
    const { nome } = validar(esquemaNomeItem, dadosRecebidos);

    return exigirDados(
      await obterClienteSupabase()
        .from('conhecimento_arquivos')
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
      await obterClienteSupabase()
        .from('conhecimento_arquivos')
        .select('caminho_storage')
        .eq('id', id)
        .single(),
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
      await supabase.from('conhecimento_arquivos').select('caminho_storage').eq('id', id).single(),
    );
    exigirSucessoArmazenamento((await armazenamento().remove([arquivo.caminho_storage])).error);
    exigirExclusao(
      await supabase.from('conhecimento_arquivos').delete().eq('id', id).select('id'),
    );
    return null;
  });
}

/* -------------------------------------------------------------------------- */
/* Documentos escritos na plataforma                                           */
/* -------------------------------------------------------------------------- */

export async function obterDocumento(idRecebido) {
  return protegerAcao('Não foi possível abrir o documento.', async () => {
    const id = validar(esquemaId, idRecebido);
    return exigirDados(
      await obterClienteSupabase().from('conhecimento_documentos').select('*').eq('id', id).single(),
    );
  });
}

export async function criarDocumento(materiaIdRecebido, dadosRecebidos) {
  return protegerAcao('Não foi possível criar o documento.', async () => {
    const materia_id = validar(esquemaId, materiaIdRecebido);
    const { titulo, conteudo } = validar(esquemaDocumento, dadosRecebidos);

    return exigirDados(
      await obterClienteSupabase()
        .from('conhecimento_documentos')
        .insert({ materia_id, titulo, conteudo })
        .select()
        .single(),
    );
  });
}

export async function atualizarDocumento(idRecebido, dadosRecebidos) {
  return protegerAcao('Não foi possível salvar o documento.', async () => {
    const id = validar(esquemaId, idRecebido);
    const { titulo, conteudo } = validar(esquemaDocumento, dadosRecebidos);

    return exigirDados(
      await obterClienteSupabase()
        .from('conhecimento_documentos')
        .update({ titulo, conteudo, atualizado_em: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single(),
    );
  });
}

export async function excluirDocumento(idRecebido) {
  return protegerAcao('Não foi possível excluir o documento.', async () => {
    const id = validar(esquemaId, idRecebido);
    exigirExclusao(
      await obterClienteSupabase().from('conhecimento_documentos').delete().eq('id', id).select('id'),
    );
    return null;
  });
}
