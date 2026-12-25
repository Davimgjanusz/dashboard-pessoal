// Dados que não podem ir para o Supabase nem para o Git, como a permissão de leitura do
// Google. Ficam em um arquivo JSON na pasta de dados do usuário deste computador.
import 'server-only';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { ErroAmigavel } from './ErroAmigavel';

const PASTA = path.join(process.env.LOCALAPPDATA ?? path.join(os.homedir(), '.local', 'share'), 'dashboard-pessoal');

// Leituras e gravações acontecem uma por vez, porque o Windows não deixa trocar um arquivo
// que está sendo lido. A fila mora em globalThis: o Next carrega este módulo mais de uma vez
// (rotas e ações ficam em pacotes separados).
const fila = (globalThis.__filaDeArquivosLocais ??= { ultima: Promise.resolve() });

function enfileirar(tarefa) {
  const resultado = fila.ultima.then(tarefa);
  fila.ultima = resultado.catch(() => {});
  return resultado;
}

const TENTATIVAS_DE_TROCA = 6;

// Outro programa, como o antivírus, também pode estar com o arquivo aberto por um instante.
async function trocarArquivo(novo, destino, tentativa = 1) {
  try {
    await rename(novo, destino);
  } catch (erro) {
    if (!['EPERM', 'EBUSY'].includes(erro.code) || tentativa === TENTATIVAS_DE_TROCA) throw erro;
    await new Promise((resolver) => setTimeout(resolver, tentativa * 50));
    await trocarArquivo(novo, destino, tentativa + 1);
  }
}

export function criarArquivoLocal(nome, esquema) {
  const caminho = path.join(PASTA, nome);

  async function lerArquivo() {
    let texto;
    try {
      texto = await readFile(caminho, 'utf8');
    } catch (erro) {
      if (erro.code === 'ENOENT') return esquema.parse({});
      throw erro;
    }

    try {
      return esquema.parse(JSON.parse(texto));
    } catch {
      // O conteúdo não vai para o terminal, porque pode ter credenciais.
      throw new ErroAmigavel(`O arquivo ${caminho} está danificado. Renomeie-o e configure as contas de novo.`);
    }
  }

  // O arquivo novo só entra no lugar do antigo depois de gravado por inteiro.
  async function alterarArquivo(mudar) {
    const dados = esquema.parse(mudar(await lerArquivo()));
    await mkdir(PASTA, { recursive: true });
    const provisorio = `${caminho}.novo`;
    await writeFile(provisorio, JSON.stringify(dados, null, 2), { encoding: 'utf8', mode: 0o600 });
    await trocarArquivo(provisorio, caminho);
    return dados;
  }

  return {
    ler: () => enfileirar(lerArquivo),
    // mudar recebe os dados atuais e devolve os novos, que são gravados.
    alterar: (mudar) => enfileirar(() => alterarArquivo(mudar)),
  };
}
