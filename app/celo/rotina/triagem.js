// Triagem por regras, feita neste computador e sem custo. Separa os e-mails em ação, info e ruído.
import { normalizarTexto } from '@/biblioteca/arquivos';

// Um pedido antigo que ficou na caixa de entrada já não é urgência de hoje.
const VALIDADE_DA_ACAO_MS = 14 * 24 * 60 * 60 * 1000;

const CATEGORIAS_DE_RUIDO = ['CATEGORY_PROMOTIONS', 'CATEGORY_SOCIAL', 'CATEGORY_FORUMS', 'SPAM'];

// Comparado só com a parte do endereço antes do @.
const REMETENTE_AUTOMATICO =
  /(^|[._+-])(no-?reply|do-?not-?reply|nao-?respond[ae]r?|notifica(cao|coes)|notifications?|notify|newsletters?|news|marketing|mkt|mailer(-daemon)?|alertas?|alerts?|avisos?|promo(cao|coes)?|ofertas?|automatico|updates?)([._+-]|\d|$)/;

const PROMOCAO =
  /\b(promo(cao|coes)|ofertas?|descontos?|cupo(m|ns)|black friday|frete gratis|imperdivel|ultimas? (chances?|horas|unidades)|liquidacao|cashback|aproveite|\d+% (off|de desconto)|newsletter|webinar|sale|unsubscribe|descadastr\w+)\b/;

const PROBLEMA =
  /\b(recusad[oa]s?|nao (foi |foram )?(aprovad|confirmad|autorizad|processad|identificad)[oa]s?|falha no pagamento|payment failed)\b/;

const CONCLUIDO =
  /\b(recibos?|comprovantes?|confirmad[oa]s?|confirmacao|recebemos|aprovad[oa]s?|pag[oa]s?|efetuad[oa]s?|realizad[oa]s?|concluid[oa]s?|entregues?|receipt|confirmed|delivered)\b/;

// Cobrança ou prazo pede ação mesmo quando quem escreve é um sistema.
const COBRANCA =
  /^(convite|invitation)( atualizado)?:|\b(vencem?|vencimento|vencid[oa]s?|a vencer|boletos?|faturas?|pendentes?|pendencias?|prazos?|deadline|invoice|overdue|acao necessaria|requer (sua )?acao|action required|regularize|confirme (seu|sua)|assine o)\b/;

const DATA_LIMITE =
  /\b(expira|expiram|ultimo dia|ate (hoje|amanha|segunda|terca|quarta|quinta|sexta|sabado|domingo|o dia|dia \d|\d{1,2}\/\d))\b/;

const INFORMATIVO =
  /\b(pedido|rastreio|rastreamento|enviad[oa]s?|a caminho|nota fiscal|codigo de (verificacao|acesso|seguranca)|extrato|novo (acesso|login)|alerta de seguranca|senha|agendad[oa]s?|agendamento|reserva|order|shipped|security alert)\b/;

const PEDIDO =
  /\?|\b(por favor|por gentileza|poderia|poderiam|pode me|voce pode|podemos|consegue|preciso|precisamos|gostaria|aguardo|aguardamos|retorno|responda|me (avise|avisa|diga|liga|ligue|envie|envia|manda|mande|confirma|confirme)|confirmar|confirme|revisar|revise|reuniao|entrevista|convite|proposta|orcamento|urgente|please|could you|can you|asap)\b/;

// email: { endereco, assunto, trecho, marcadores, temDescadastro, respondido, data }
export function triarPorRegras({ endereco, assunto, trecho, marcadores, temDescadastro, respondido, data }, agora) {
  // A última mensagem é da própria pessoa: quem deve resposta é o outro lado.
  if (respondido) return 'info';
  if (marcadores.some((marcador) => CATEGORIAS_DE_RUIDO.includes(marcador))) return 'ruido';

  const titulo = normalizarTexto(assunto);
  const texto = `${titulo} ${normalizarTexto(trecho)}`;
  const seRecente = agora - new Date(data) <= VALIDADE_DA_ACAO_MS ? 'acao' : 'info';

  const [usuario] = normalizarTexto(endereco).split('@');
  if (!temDescadastro && !REMETENTE_AUTOMATICO.test(usuario)) {
    return [PEDIDO, COBRANCA, DATA_LIMITE, PROBLEMA].some((regra) => regra.test(texto)) ? seRecente : 'info';
  }

  // Mensagem automática: o assunto pesa mais, porque o texto costuma trazer propaganda junto.
  if (PROMOCAO.test(titulo)) return 'ruido';
  if (PROBLEMA.test(titulo)) return seRecente;
  if (CONCLUIDO.test(titulo)) return 'info';
  if (COBRANCA.test(titulo)) return seRecente;
  if (INFORMATIVO.test(titulo)) return 'info';
  if (temDescadastro || PROMOCAO.test(texto)) return 'ruido';
  if (DATA_LIMITE.test(titulo) || COBRANCA.test(texto)) return seRecente;
  return CONCLUIDO.test(texto) || INFORMATIVO.test(texto) ? 'info' : 'ruido';
}
