'use client';

import { useRef, useState } from 'react';
import { conversar } from '../actions';
import { LIMITE_MENSAGENS_HISTORICO } from '../constantes';
import { reconhecerComando } from '../rotina/comandos';
import { sessao } from '../sessao';

const terminaEmPergunta = (texto) => /\?\s*$/.test(texto);

async function consultarModelo(pergunta) {
  try {
    return await conversar({ pergunta, historico: sessao.historico });
  } catch (erro) {
    console.error(erro);
    return { sucesso: false, erro: 'Não consegui falar com o servidor. Confira se ele continua em execução.' };
  }
}

// Conduz cada pergunta do começo ao fim: para de ouvir, busca a resposta, fala (ou mostra o
// erro) e volta a ouvir. Os pedidos da rotina são resolvidos por atenderComando, sem IA.
export function useConversa({ voz, atenderComando, aoAprender }) {
  const [pensando, definirPensando] = useState(false);
  const [troca, definirTroca] = useState(sessao.ultimaTroca);

  // Cada pergunta tem um número; quando ele muda, a anterior sabe que foi deixada de lado.
  const vez = useRef(0);

  function mostrar(novaTroca) {
    sessao.ultimaTroca = novaTroca;
    definirTroca(novaTroca);
  }

  function comecar(pergunta) {
    vez.current += 1;
    voz.pausarMicrofone();
    voz.interromperFala();
    definirPensando(true);
    definirTroca({ pergunta, resposta: '', alteracoes: [] });
    return vez.current;
  }

  // Mostra e fala um texto. Se nada interromper, o microfone volta a ouvir no fim. O
  // complemento é uma promessa de texto que chega depois, como a frase que fecha o resumo do dia.
  async function dizer(texto, minhaVez, { complemento = null, esperarResposta = false } = {}) {
    sessao.esperandoResposta = esperarResposta;
    complemento?.then((resto) => {
      if (resto && minhaVez === vez.current) mostrar({ ...sessao.ultimaTroca, resposta: `${texto} ${resto}` });
    });

    if (sessao.comSom) {
      await voz.falar(texto);
      if (complemento && minhaVez === vez.current) {
        definirPensando(true);
        const resto = await complemento;
        if (minhaVez !== vez.current) return;
        definirPensando(false);
        if (resto) await voz.falar(resto);
      }
    }
    if (minhaVez === vez.current) voz.retomarMicrofone({ esperarResposta });
  }

  async function perguntarAoModelo(pergunta, minhaVez) {
    const { sucesso, dados, erro } = await consultarModelo(pergunta);
    if (sucesso && dados.cerebro) aoAprender(dados);
    if (minhaVez !== vez.current) return;

    const resposta = sucesso ? dados.resposta : erro;
    if (sucesso) {
      sessao.historico = [
        ...sessao.historico,
        { papel: 'pessoa', texto: pergunta },
        { papel: 'assistente', texto: resposta },
      ].slice(-LIMITE_MENSAGENS_HISTORICO);
      sessao.ultimoComando = null;
    }
    definirPensando(false);
    mostrar({
      pergunta,
      resposta,
      alteracoes: sucesso ? dados.alteracoes : [],
      falhou: !sucesso,
      erroMemoria: sucesso ? dados.erroMemoria : null,
    });
    await dizer(resposta, minhaVez, { esperarResposta: terminaEmPergunta(resposta) });
  }

  // Também usado sem pergunta, pelo botão do resumo e na primeira ativação do dia.
  async function atender(comando, pergunta = '', minhaVez = comecar(pergunta)) {
    const { resposta, complemento, falhou = false } = await atenderComando(comando);
    if (minhaVez !== vez.current) return;
    sessao.ultimoComando = comando.tipo;
    definirPensando(false);
    mostrar({ pergunta, resposta, alteracoes: [], falhou });
    await dizer(resposta, minhaVez, { complemento });
  }

  return {
    pensando,
    troca,
    atender: (comando) => atender(comando),

    async perguntar(texto) {
      const pergunta = texto.trim();
      if (pergunta === '' || pensando) return;

      const comando = reconhecerComando(pergunta, {
        respondendo: sessao.esperandoResposta,
        anterior: sessao.ultimoComando,
      });
      const minhaVez = comecar(pergunta);
      await (comando ? atender(comando, pergunta, minhaVez) : perguntarAoModelo(pergunta, minhaVez));
    },

    async saudar(texto) {
      vez.current += 1;
      voz.pausarMicrofone();
      definirTroca({ pergunta: '', resposta: texto, alteracoes: [] });
      await dizer(texto, vez.current);
    },

    // Cala a fala ou desiste da resposta que ainda não chegou.
    interromper() {
      vez.current += 1;
      if (pensando) {
        definirPensando(false);
        definirTroca((atual) => (atual.resposta === '' ? { ...atual, resposta: 'Interrompido.' } : atual));
      }
      voz.interromperFala();
      voz.retomarMicrofone();
    },

    marcarDesfeita(id) {
      const marcar = (atual) =>
        atual && {
          ...atual,
          alteracoes: atual.alteracoes.map((item) => (item.id === id ? { ...item, desfeita: true } : item)),
        };
      sessao.ultimaTroca = marcar(sessao.ultimaTroca);
      definirTroca(marcar);
    },

    recomecar() {
      vez.current += 1;
      sessao.historico = [];
      sessao.esperandoResposta = false;
      sessao.ultimoComando = null;
      mostrar(null);
      voz.interromperFala();
      voz.retomarMicrofone();
    },
  };
}
