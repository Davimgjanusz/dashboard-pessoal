// Conversas mais recentes da caixa de entrada de cada conta, já triadas. Só leitura: a
// permissão pedida ao Google não deixa nem marcar como lido.
import 'server-only';
import { espiar, lembrar } from './cache';
import { EMAILS_POR_CONTA, validadeDe } from './constantes';
import { consultarContas } from './contas';
import { consultarGoogle } from './google';
import { decodificarCabecalho, decodificarEntidades, limparTexto } from './textos';
import { triarPorRegras } from './triagem';

const API = 'https://gmail.googleapis.com/gmail/v1/users/me';
const CABECALHOS = ['From', 'Subject', 'List-Unsubscribe'];
const LIMITE_DO_TRECHO = 500;

// "Ana Lima <ana@exemplo.com>" vira { nome: 'Ana Lima', endereco: 'ana@exemplo.com' }.
export function lerRemetente(texto) {
  const [, nome, endereco] = texto.match(/^\s*"?(.*?)"?\s*<([^<>]+)>\s*$/) ?? [null, '', texto.trim()];
  return { nome: nome.replace(/\\(.)/g, '$1') || endereco, endereco };
}

export function converterConversa({ id, historyId, messages: mensagens }, { conta, trechoDaLista = '', agora }) {
  const ultima = mensagens.at(-1);
  const cabecalho = (nome) => {
    const achado = ultima.payload?.headers?.find((item) => item.name.toLowerCase() === nome);
    return achado ? limparTexto(decodificarCabecalho(achado.value)) : '';
  };
  const marcadores = ultima.labelIds ?? [];
  const { nome, endereco } = lerRemetente(cabecalho('from'));

  const email = {
    id: `${conta.id}:${id}`,
    contaId: conta.id,
    historico: historyId,
    // A triagem da IA é guardada por mensagem: a conversa só é reavaliada se chegar outra.
    mensagemId: ultima.id,
    remetente: nome,
    endereco,
    assunto: cabecalho('subject') || 'Sem assunto',
    trecho: limparTexto(decodificarEntidades(ultima.snippet ?? trechoDaLista)).slice(0, LIMITE_DO_TRECHO),
    data: new Date(Number(ultima.internalDate)).toISOString(),
    naoLido: mensagens.some(({ labelIds }) => labelIds?.includes('UNREAD')),
    respondido: marcadores.includes('SENT'),
    marcadores,
    temDescadastro: cabecalho('list-unsubscribe') !== '',
    link: `https://mail.google.com/mail/?${new URLSearchParams({ authuser: conta.email ?? '' })}#all/${id}`,
  };
  return { ...email, balde: triarPorRegras(email, agora), resumo: null };
}

// Só as conversas que mudaram desde a última leitura são buscadas por inteiro.
async function lerConta(conta, anteriores) {
  const { threads: conversas = [] } = await consultarGoogle(conta, `${API}/threads`, {
    labelIds: 'INBOX',
    maxResults: String(EMAILS_POR_CONTA),
  });
  return Promise.all(
    conversas.map(async ({ id, historyId, snippet }) => {
      const conhecida = anteriores.find((email) => email.id === `${conta.id}:${id}` && email.historico === historyId);
      if (conhecida) return conhecida;
      const conversa = await consultarGoogle(conta, `${API}/threads/${id}`, {
        format: 'metadata',
        metadataHeaders: CABECALHOS,
      });
      return converterConversa(conversa, { conta, trechoDaLista: snippet, agora: new Date() });
    }),
  );
}

// { emails, problemas, semConta, atualizadoEm }, do mais novo para o mais antigo.
export function lerEmails({ forcar = false } = {}) {
  return lembrar('emails', { validade: validadeDe('emails'), forcar }, async (anterior) => {
    const anteriores = anterior?.emails ?? [];
    const { itens, ...leitura } = await consultarContas('emails', {
      buscar: (conta) => lerConta(conta, anteriores),
      itensAnteriores: anteriores,
      lidosEm: anterior?.atualizadoEm,
    });
    return { emails: itens.sort((a, b) => b.data.localeCompare(a.data)), ...leitura };
  });
}

export const espiarEmails = () => espiar('emails');
