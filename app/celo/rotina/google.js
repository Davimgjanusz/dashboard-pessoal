// Entrada com o Google e consultas às APIs, só de leitura. Cada conta usa o próprio acesso
// (ID e chave do cliente), criado pela pessoa no Google Cloud.
import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { ErroAmigavel } from '@/biblioteca/ErroAmigavel';
import { esquecer, lembrar } from './cache';
import { buscarNaInternet } from './internet';

const ENDERECO_DE_ENTRADA = 'https://accounts.google.com/o/oauth2/v2/auth';
const ENDERECO_DO_TOKEN = 'https://oauth2.googleapis.com/token';
const ENDERECO_DE_REVOGACAO = 'https://oauth2.googleapis.com/revoke';

export const CAMINHO_DO_RETORNO = '/api/google/retorno';

// Nenhuma destas permissões deixa enviar, responder, apagar ou marcar nada.
const PERMISSOES = {
  agenda: 'https://www.googleapis.com/auth/calendar.readonly',
  emails: 'https://www.googleapis.com/auth/gmail.readonly',
};

const NOMES_DAS_APIS = { 'gmail.googleapis.com': 'Gmail API', 'www.googleapis.com': 'Google Calendar API' };

const VALIDADE_DA_ENTRADA_MS = 10 * 60 * 1000;
// O acesso do Google dura uma hora; é trocado um pouco antes.
const VALIDADE_DO_ACESSO_MS = 50 * 60 * 1000;

// O motivo é o código do Google, para quem precisa reagir a um erro específico.
export class ErroDoGoogle extends ErroAmigavel {
  constructor(motivo, mensagem) {
    super(mensagem);
    this.motivo = motivo;
  }
}

/* ---- Entrada ---- */

// Pedidos de entrada esperando a volta do Google, pelo código "state" que ele devolve.
const entradas = (globalThis.__entradasNoGoogle ??= new Map());

export function iniciarEntrada(conta, origem) {
  for (const [estado, { inicio }] of entradas) {
    if (Date.now() - inicio > VALIDADE_DA_ENTRADA_MS) entradas.delete(estado);
  }

  const estado = randomBytes(32).toString('base64url');
  const verificador = randomBytes(48).toString('base64url');
  const retorno = `${origem}${CAMINHO_DO_RETORNO}`;
  entradas.set(estado, { contaId: conta.id, verificador, retorno, inicio: Date.now() });

  const parametros = new URLSearchParams({
    client_id: conta.cliente.id,
    redirect_uri: retorno,
    response_type: 'code',
    scope: ['openid', 'email', ...Object.values(PERMISSOES)].join(' '),
    state: estado,
    code_challenge: createHash('sha256').update(verificador).digest('base64url'),
    code_challenge_method: 'S256',
    // Sem estes dois, o Google só manda o token de renovação na primeira vez.
    access_type: 'offline',
    prompt: 'consent',
  });
  if (conta.email) parametros.set('login_hint', conta.email);
  return `${ENDERECO_DE_ENTRADA}?${parametros}`;
}

// Cada pedido só serve uma vez. Devolve null se não existir ou já tiver vencido.
export function retirarEntrada(estado) {
  const entrada = entradas.get(estado);
  entradas.delete(estado);
  return entrada && Date.now() - entrada.inicio <= VALIDADE_DA_ENTRADA_MS ? entrada : null;
}

async function pedirToken(cliente, campos) {
  const resposta = await buscarNaInternet('O Google', ENDERECO_DO_TOKEN, {
    method: 'POST',
    body: new URLSearchParams({ client_id: cliente.id, client_secret: cliente.segredo, ...campos }),
  });
  const dados = await resposta.json().catch(() => ({}));
  if (resposta.ok) return dados;

  console.error('Google recusou o token:', dados.error, dados.error_description);
  if (dados.error === 'invalid_grant') {
    throw new ErroDoGoogle('invalid_grant', 'A permissão do Google venceu ou foi retirada. Entre de novo nesta conta.');
  }
  if (dados.error === 'invalid_client' || dados.error === 'unauthorized_client') {
    throw new ErroDoGoogle('invalid_client', 'O Google não reconheceu o ID ou a chave secreta desta conta. Cadastre-a de novo.');
  }
  throw new ErroDoGoogle(dados.error, 'O Google não liberou o acesso agora. Tente de novo em instantes.');
}

// O token de identidade chega direto do Google por HTTPS, então basta ler o conteúdo dele.
function lerEmailDaIdentidade(tokenDeIdentidade) {
  try {
    return JSON.parse(Buffer.from(tokenDeIdentidade.split('.')[1], 'base64url')).email ?? null;
  } catch {
    return null;
  }
}

export async function trocarCodigo(cliente, { codigo, verificador, retorno }) {
  const dados = await pedirToken(cliente, {
    grant_type: 'authorization_code',
    code: codigo,
    code_verifier: verificador,
    redirect_uri: retorno,
  });
  // A pessoa pode desmarcar uma das permissões na tela do Google.
  const concedidas = (dados.scope ?? '').split(' ');
  return {
    email: lerEmailDaIdentidade(dados.id_token),
    tokenDeRenovacao: dados.refresh_token ?? null,
    permissoes: Object.keys(PERMISSOES).filter((nome) => concedidas.includes(PERMISSOES[nome])),
  };
}

// Retira a permissão no próprio Google. Sem internet, a pessoa ainda pode retirar por lá.
export async function revogar(tokenDeRenovacao) {
  await buscarNaInternet('O Google', ENDERECO_DE_REVOGACAO, {
    method: 'POST',
    body: new URLSearchParams({ token: tokenDeRenovacao }),
  }).catch(() => {});
}

/* ---- Consultas ---- */

const chaveDoAcesso = (conta) => `acesso:${conta.id}`;

function obterAcesso(conta) {
  return lembrar(chaveDoAcesso(conta), { validade: VALIDADE_DO_ACESSO_MS }, async () => {
    const dados = await pedirToken(conta.cliente, { grant_type: 'refresh_token', refresh_token: conta.tokenDeRenovacao });
    return dados.access_token;
  });
}

function traduzirRecusa(status, { error: erro = {} }, api) {
  const motivos = [erro.status, ...(erro.errors ?? []), ...(erro.details ?? [])].map((item) => item?.reason ?? item);
  const tem = (...codigos) => codigos.some((codigo) => motivos.includes(codigo));

  if (tem('SERVICE_DISABLED', 'accessNotConfigured')) {
    return `Falta ativar a ${api} no projeto do Google desta conta. Depois de ativar, espere alguns minutos e atualize.`;
  }
  if (tem('ACCESS_TOKEN_SCOPE_INSUFFICIENT', 'insufficientPermissions')) {
    return 'O Google diz que falta uma permissão de leitura. Entre de novo nesta conta e marque todas as caixas.';
  }
  if (status === 429 || tem('rateLimitExceeded', 'userRateLimitExceeded', 'RATE_LIMIT_EXCEEDED')) {
    return 'O Google pediu uma pausa nas consultas. A próxima atualização tenta de novo.';
  }
  if (tem('domainPolicy')) return 'O administrador desta conta não permite este tipo de acesso.';
  if (status >= 500) return 'O Google está indisponível no momento.';
  return `O Google recusou a consulta (código ${status}).`;
}

// Consulta um endereço das APIs do Google em nome da conta. Um parâmetro pode ser uma lista.
export async function consultarGoogle(conta, endereco, parametros = {}) {
  const url = new URL(endereco);
  for (const [nome, valores] of Object.entries(parametros)) {
    for (const valor of [valores].flat()) url.searchParams.append(nome, valor);
  }

  const pedir = async () =>
    buscarNaInternet('O Google', url, { headers: { authorization: `Bearer ${await obterAcesso(conta)}` } });

  let resposta = await pedir();
  if (resposta.status === 401) {
    esquecer(chaveDoAcesso(conta));
    resposta = await pedir();
  }
  if (resposta.ok) return resposta.json();

  const recusa = await resposta.json().catch(() => ({}));
  console.error('Google recusou a consulta:', resposta.status, url.pathname, recusa.error?.message);
  throw new ErroDoGoogle(String(resposta.status), traduzirRecusa(resposta.status, recusa, NOMES_DAS_APIS[url.host]));
}
