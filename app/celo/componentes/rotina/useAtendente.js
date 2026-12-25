'use client';

import { useState } from 'react';
import { chaveDoDia } from '../../rotina/datas';
import { resolverDia } from '../../rotina/linhaDoTempo';
import {
  AJUDA,
  NOMES_DAS_FONTES,
  avisarProblemas,
  emLista,
  falarAgendaDoDia,
  falarEmails,
  falarEmailsDeAcao,
  falarNoticias,
  falarProximo,
  falarSemana,
  falarTempo,
  focoDeReserva,
  montarDigest,
} from '../../rotina/respostas';
import { sessao } from '../../sessao';
import { consultarRotina } from './useRotina';

// Guarda no navegador só a data, para o resumo automático não se repetir no mesmo dia.
const CHAVE_DO_ULTIMO_DIGEST = 'celo-ultimo-digest';

// O texto do resumo leva mais do que isso para ser lido; se a IA não responder até lá, a
// frase final sai pronta.
const ESPERA_PELO_FOCO_MS = 25000;

const SEM_CONTA = {
  agenda: 'Ainda não há conta do Google com a agenda liberada. Conecte uma em Contas e rotina.',
  emails: 'Ainda não há conta do Google com os e-mails liberados. Conecte uma em Contas e rotina.',
};

// Avisa no fim da resposta se a leitura é antiga ou se alguma conta ficou de fora.
function comRessalvas(resposta, { dados, erro }) {
  const antiga = erro && 'Não consegui atualizar agora: é o que eu já tinha lido.';
  return [resposta, antiga, avisarProblemas(dados.problemas)].filter(Boolean).join(' ');
}

export function jaTeveDigestHoje() {
  return localStorage.getItem(CHAVE_DO_ULTIMO_DIGEST) === chaveDoDia(new Date());
}

// Atende os pedidos da rotina sem IA: abre a aba certa e devolve o que dizer.
export function useAtendente({ atualizar, tratamento, metas, abrirAba }) {
  const [digest, definirDigest] = useState(sessao.digest);
  const [montandoDigest, definirMontandoDigest] = useState(false);
  // Manchetes de um assunto pedido por voz que não está nos ajustes.
  const [buscaDeNoticias, definirBuscaDeNoticias] = useState(null);

  function guardarDigest(novo) {
    sessao.digest = novo;
    definirDigest(novo);
  }

  async function responderAgenda(falar) {
    abrirAba('agenda');
    const leitura = await atualizar('agenda');
    if (!leitura.dados) return { resposta: leitura.erro, falhou: true };
    if (leitura.dados.semConta) return { resposta: SEM_CONTA.agenda };
    return { resposta: comRessalvas(falar(leitura.dados.eventos, new Date()), leitura) };
  }

  async function responderEmails(falar) {
    abrirAba('emails');
    const leitura = await atualizar('emails');
    if (!leitura.dados) return { resposta: leitura.erro, falhou: true };
    if (leitura.dados.semConta) return { resposta: SEM_CONTA.emails };
    return { resposta: comRessalvas(falar(leitura.dados.emails), leitura) };
  }

  async function responderNoticias({ assunto }) {
    abrirAba('noticias');
    const { dados, erro } = assunto ? await consultarRotina('noticias', { assunto }) : await atualizar('noticias');
    if (!dados) return { resposta: erro, falhou: true };
    definirBuscaDeNoticias(assunto ? dados.assuntos[0] : null);
    return { resposta: falarNoticias(dados.assuntos) };
  }

  async function responderTempo({ dia }) {
    const { dados, erro } = await atualizar('tempo');
    if (erro) return { resposta: erro, falhou: true };
    if (!dados) return { resposta: 'Ainda não sei a sua cidade. Informe em Contas e rotina.' };
    const agora = new Date();
    return { resposta: falarTempo(dados, resolverDia(dia, agora), agora) };
  }

  async function atualizarFontes({ fontes }) {
    abrirAba(fontes[0]);
    const leituras = await Promise.all(fontes.map((fonte) => atualizar(fonte, { forcar: true })));
    const erro = leituras.find((leitura) => leitura.erro)?.erro;
    if (erro) return { resposta: erro, falhou: true };

    const atualizadas = fontes.filter((_, i) => !leituras[i].dados.semConta);
    if (atualizadas.length === 0) return { resposta: SEM_CONTA[fontes[0]] };
    const problemas = leituras.flatMap(({ dados }) => dados.problemas ?? []);
    const nomes = emLista(atualizadas.map((fonte) => NOMES_DAS_FONTES[fonte]));
    return { resposta: `Pronto. Atualizei ${nomes}. ${avisarProblemas(problemas)}`.trim() };
  }

  async function apresentarDigest() {
    abrirAba('digest');
    definirMontandoDigest(true);
    // O pedido à IA sai já, porque é o mais demorado.
    const frase = Promise.race([
      consultarRotina('foco').then(({ dados }) => dados ?? null),
      new Promise((resolver) => setTimeout(resolver, ESPERA_PELO_FOCO_MS, null)),
    ]);
    const [agenda, emails, noticias, tempo] = await Promise.all(
      ['agenda', 'emails', 'noticias', 'tempo'].map((fonte) => atualizar(fonte)),
    );

    const agora = new Date();
    const novo = montarDigest({ agora, tratamento, leituras: { agenda, emails, noticias, tempo } });
    localStorage.setItem(CHAVE_DO_ULTIMO_DIGEST, chaveDoDia(agora));
    guardarDigest({ ...novo, foco: undefined });
    definirMontandoDigest(false);

    const complemento = frase.then((daIA) => {
      const foco = daIA ?? focoDeReserva(metas, agora);
      if (sessao.digest?.quando === novo.quando) guardarDigest({ ...novo, foco });
      return foco;
    });
    return { resposta: novo.texto, complemento };
  }

  const atendimentos = {
    'agenda-dia': ({ dia }) =>
      responderAgenda((eventos, agora) => falarAgendaDoDia(eventos, resolverDia(dia, agora), agora)),
    'agenda-semana': () => responderAgenda(falarSemana),
    proximo: () => responderAgenda(falarProximo),
    emails: () => responderEmails(falarEmails),
    'emails-acao': () => responderEmails(falarEmailsDeAcao),
    noticias: responderNoticias,
    tempo: responderTempo,
    atualizar: atualizarFontes,
    digest: apresentarDigest,
    ajuda: async () => ({ resposta: AJUDA }),
  };

  return {
    digest,
    montandoDigest,
    buscaDeNoticias,
    atenderComando: (comando) => atendimentos[comando.tipo](comando),
  };
}
