// Leitura de pacotes .zip para importação. Fica fora das Server Actions para
// que os dois módulos (diretório e base de conhecimento) usem as mesmas regras.
import { unzipSync } from 'fflate';
import {
  LIMITE_ARQUIVOS_NO_ZIP,
  LIMITE_BYTES_ARQUIVO,
  LIMITE_BYTES_DESCOMPACTADO,
  identificarTipoArquivo,
} from './arquivos';
import { ErroAmigavel } from './ErroAmigavel';

// Normaliza o caminho de uma entrada do pacote e recusa o que tentar escapar
// da pasta de destino (o chamado "zip slip": entradas com ".." ou caminho absoluto).
function partesSeguras(caminhoBruto) {
  const caminho = caminhoBruto.replace(/\\/g, '/');
  if (caminho.startsWith('/') || /^[A-Za-z]:\//.test(caminho)) return null;

  const partes = caminho.split('/').filter((parte) => parte !== '' && parte !== '.');
  if (partes.some((parte) => parte === '..')) return null;
  return partes;
}

// Entradas que os compactadores criam sozinhos e que não interessam.
function ehEntradaDeSistema(partes) {
  return (
    partes[0] === '__MACOSX' ||
    partes.some((parte) => parte === '.DS_Store' || parte === 'Thumbs.db' || parte.startsWith('._'))
  );
}

/**
 * Abre o pacote e devolve o que pode ser importado.
 * Cada item traz: pastas (o caminho dentro do pacote), nome, tipo e bytes.
 * Também devolve a lista de ignorados, com o motivo, para avisar quem importou.
 */
export function lerPacoteZip(bytes) {
  let entradas;
  try {
    entradas = unzipSync(new Uint8Array(bytes));
  } catch (erro) {
    console.error('Erro ao abrir o .zip:', erro);
    throw new ErroAmigavel('Não foi possível abrir o arquivo .zip. Ele pode estar corrompido ou protegido por senha.');
  }

  const aceitos = [];
  const ignorados = [];
  let totalDescompactado = 0;

  for (const [caminhoBruto, conteudo] of Object.entries(entradas)) {
    // Pastas vêm como entradas de tamanho zero terminadas em barra.
    if (caminhoBruto.endsWith('/')) continue;

    const partes = partesSeguras(caminhoBruto);
    if (!partes || partes.length === 0) {
      ignorados.push({ nome: caminhoBruto, motivo: 'caminho inválido' });
      continue;
    }
    if (ehEntradaDeSistema(partes)) continue;

    const nome = partes[partes.length - 1];
    const tipo = identificarTipoArquivo(nome);
    if (!tipo) {
      ignorados.push({ nome, motivo: 'tipo não aceito' });
      continue;
    }
    if (conteudo.length === 0) {
      ignorados.push({ nome, motivo: 'arquivo vazio' });
      continue;
    }
    if (conteudo.length > LIMITE_BYTES_ARQUIVO) {
      ignorados.push({ nome, motivo: 'maior que o limite por arquivo' });
      continue;
    }

    totalDescompactado += conteudo.length;
    if (totalDescompactado > LIMITE_BYTES_DESCOMPACTADO) {
      throw new ErroAmigavel('O conteúdo do .zip ultrapassa o limite total de descompactação. Divida o pacote.');
    }
    if (aceitos.length >= LIMITE_ARQUIVOS_NO_ZIP) {
      throw new ErroAmigavel(
        `O .zip tem mais de ${LIMITE_ARQUIVOS_NO_ZIP} arquivos aceitos. Divida o pacote em partes menores.`,
      );
    }

    aceitos.push({
      pastas: partes.slice(0, -1),
      nome,
      tipo,
      bytes: Buffer.from(conteudo),
    });
  }

  if (aceitos.length === 0) {
    const detalhe = ignorados.length > 0 ? ' Nenhum dos arquivos tem um tipo aceito.' : '';
    throw new ErroAmigavel(`Não há nada para importar neste .zip.${detalhe}`);
  }

  return { aceitos, ignorados };
}

// Resumo em uma frase, para o aviso na tela.
export function resumirImportacao({ importados, ignorados, pastasCriadas }) {
  const partes = [`${importados} arquivo(s) importado(s)`];
  if (pastasCriadas > 0) partes.push(`${pastasCriadas} pasta(s) criada(s)`);
  if (ignorados > 0) partes.push(`${ignorados} ignorado(s)`);
  return `${partes.join(', ')}.`;
}
