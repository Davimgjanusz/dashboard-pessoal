import { Zip, ZipDeflate, ZipPassThrough } from 'fflate';
import { obterClienteSupabase } from '@/biblioteca/clienteSupabase';
import { NOME_BUCKET_ARMAZENAMENTO } from '../constantes';
import { montarTrilha } from '../diretorioUtils';

// Sempre gera um backup novo; nunca responde com cache.
export const dynamic = 'force-dynamic';

// Nomes de pasta e arquivo viram nomes seguros dentro do ZIP.
function sanitizarNome(nome) {
  return nome.replace(/[\\/:*?"<>|]/g, '-').trim() || 'sem-nome';
}

// Evita que dois arquivos com o mesmo nome na mesma pasta se sobrescrevam no ZIP.
function nomeUnico(caminho, caminhosUsados) {
  if (!caminhosUsados.has(caminho)) {
    caminhosUsados.add(caminho);
    return caminho;
  }
  const ponto = caminho.lastIndexOf('.');
  const base = ponto > caminho.lastIndexOf('/') ? caminho.slice(0, ponto) : caminho;
  const extensao = ponto > caminho.lastIndexOf('/') ? caminho.slice(ponto) : '';
  let contador = 2;
  while (caminhosUsados.has(`${base} (${contador})${extensao}`)) contador += 1;
  const novo = `${base} (${contador})${extensao}`;
  caminhosUsados.add(novo);
  return novo;
}

async function carregarDados(supabase) {
  const consultas = {
    projetos: supabase.from('projetos').select('*'),
    ferramentas: supabase.from('ferramentas').select('*'),
    pastas: supabase.from('diretorio_pastas').select('*'),
    arquivos: supabase.from('diretorio_arquivos').select('*'),
    specs: supabase.from('producao_specs').select('*'),
    intuitoModelos: supabase.from('intuito_modelos').select('*'),
  };
  const nomes = Object.keys(consultas);
  const respostas = await Promise.all(Object.values(consultas));

  const dados = {};
  respostas.forEach((resposta, indice) => {
    if (resposta.error) throw new Error(`Falha ao ler ${nomes[indice]}: ${resposta.error.message}`);
    dados[nomes[indice]] = resposta.data;
  });
  return dados;
}

export async function GET() {
  const supabase = obterClienteSupabase();

  let dados;
  try {
    dados = await carregarDados(supabase);
  } catch (erro) {
    console.error('Erro ao montar o backup:', erro);
    return new Response('Não foi possível ler os dados para o backup. Confira a conexão com o Supabase.', {
      status: 500,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  }

  const { pastas, arquivos } = dados;
  const dataArquivo = new Date().toISOString().slice(0, 10);
  const caminhosUsados = new Set(['dados.json']);

  const dadosExportacao = {
    exportadoEm: new Date().toISOString(),
    observacao: 'Os arquivos binários estão na pasta "arquivos", com a mesma estrutura de pastas do diretório.',
    ...dados,
  };

  const corpo = new ReadableStream({
    async start(controlador) {
      const zip = new Zip((erro, pedaco, ultimo) => {
        if (erro) {
          controlador.error(erro);
          return;
        }
        controlador.enqueue(pedaco);
        if (ultimo) controlador.close();
      });

      try {
        // O JSON é comprimido; PDFs e imagens já são comprimidos, então entram sem compressão.
        const jsonZip = new ZipDeflate('dados.json', { level: 6 });
        zip.add(jsonZip);
        jsonZip.push(new TextEncoder().encode(JSON.stringify(dadosExportacao, null, 2)), true);

        for (const arquivo of arquivos) {
          const { data, error } = await supabase.storage
            .from(NOME_BUCKET_ARMAZENAMENTO)
            .download(arquivo.caminho_storage);
          if (error) throw new Error(`Falha ao baixar "${arquivo.nome}": ${error.message}`);

          const pastasDoArquivo = montarTrilha(pastas, arquivo.pasta_id).map((pasta) => sanitizarNome(pasta.nome));
          const caminho = nomeUnico(
            ['arquivos', ...pastasDoArquivo, sanitizarNome(arquivo.nome)].join('/'),
            caminhosUsados,
          );

          const entrada = new ZipPassThrough(caminho);
          zip.add(entrada);
          entrada.push(new Uint8Array(await data.arrayBuffer()), true);
        }

        zip.end();
      } catch (erro) {
        console.error('Erro durante a exportação do backup:', erro);
        controlador.error(erro);
      }
    },
  });

  return new Response(corpo, {
    headers: {
      'content-type': 'application/zip',
      'content-disposition': `attachment; filename="backup-desenvolvimento-${dataArquivo}.zip"`,
      'cache-control': 'no-store',
    },
  });
}
