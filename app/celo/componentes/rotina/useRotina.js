'use client';

import { useCallback, useEffect, useState } from 'react';
import { INTERVALOS } from '../../rotina/constantes';
import { sessao } from '../../sessao';

const SERVIDOR_FORA = 'Não consegui falar com o servidor. Confira se ele continua em execução.';

// Quantas leituras de cada fonte já começaram. Uma que chega atrasada, como a de antes de
// remover uma conta, não apaga da tela o que veio depois.
const pedidos = {};

// Lê /api/celo/rotina/<fonte>. Devolve { dados } ou { erro }, sem nunca lançar.
export async function consultarRotina(fonte, parametros = {}) {
  try {
    const resposta = await fetch(`/api/celo/rotina/${fonte}?${new URLSearchParams(parametros)}`);
    const { sucesso, dados, erro } = await resposta.json();
    return sucesso ? { dados } : { erro };
  } catch (erro) {
    console.error(erro);
    return { erro: SERVIDOR_FORA };
  }
}

// Mantém as fontes pedidas ('ajustes', 'agenda', 'emails', 'noticias', 'tempo') lidas e
// atualizadas enquanto a página está aberta. As leituras ficam na sessão: ao trocar de
// página, a tela já abre preenchida. fontes precisa ser uma lista fixa.
export function useRotina(fontes) {
  const [leituras, definirLeituras] = useState(sessao.leituras);

  const guardar = useCallback((fonte, leitura) => {
    sessao.leituras = { ...sessao.leituras, [fonte]: { ...sessao.leituras[fonte], ...leitura } };
    definirLeituras(sessao.leituras);
  }, []);

  // Devolve { dados, erro }. Se a leitura falhar, os dados anteriores continuam na tela.
  const atualizar = useCallback(
    async (fonte, { forcar = false } = {}) => {
      const pedido = (pedidos[fonte] = (pedidos[fonte] ?? 0) + 1);
      const guardarSeForAtual = (leitura) => pedido === pedidos[fonte] && guardar(fonte, leitura);

      guardar(fonte, { buscando: true });
      const leitura = await consultarRotina(fonte, forcar ? { forcar: 1 } : {});
      guardarSeForAtual({ erro: null, ...leitura, buscando: false });

      // A triagem pela IA demora; os e-mails já aparecem separados pelas regras.
      if (fonte === 'emails' && leitura.dados?.faltaTriagem) {
        consultarRotina('triagem').then(({ dados }) => dados && guardarSeForAtual({ dados }));
      }
      return { dados: sessao.leituras[fonte].dados, ...leitura };
    },
    [guardar],
  );

  useEffect(() => {
    fontes.forEach((fonte) => atualizar(fonte));
    const relogios = fontes
      .filter((fonte) => INTERVALOS[fonte])
      .map((fonte) => setInterval(() => atualizar(fonte), INTERVALOS[fonte]));
    return () => relogios.forEach(clearInterval);
  }, [fontes, atualizar]);

  return { leituras, guardar, atualizar };
}
