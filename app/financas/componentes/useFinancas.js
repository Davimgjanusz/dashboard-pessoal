'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';

const SERVIDOR_FORA = 'Não foi possível falar com o servidor. Confira se ele continua em execução.';

async function pedir(caminho, opcoes) {
  try {
    const resposta = await fetch(`/api/financas${caminho}`, opcoes);
    return await resposta.json();
  } catch (erro) {
    console.error(erro);
    return { sucesso: false, erro: SERVIDOR_FORA };
  }
}

// Mantém as finanças lidas. Toda alteração devolve o painel inteiro, já recalculado.
export function useFinancas() {
  const [financas, definirFinancas] = useState(null);
  const [erro, definirErro] = useState(null);
  const [atualizando, definirAtualizando] = useState(false);

  const carregar = useCallback(async () => {
    definirErro(null);
    const resultado = await pedir('');
    if (resultado.sucesso) definirFinancas(resultado.dados);
    else definirErro(resultado.erro);
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const alterar = useCallback(async (caminho, opcoes) => {
    const resultado = await pedir(caminho, { method: 'POST', ...opcoes });
    if (resultado.sucesso) definirFinancas(resultado.dados);
    else toast.error(resultado.erro, { toastId: resultado.erro });
    return resultado.sucesso;
  }, []);

  async function atualizar() {
    definirAtualizando(true);
    await alterar('/atualizar');
    definirAtualizando(false);
  }

  const salvar = useCallback(
    (pedido) =>
      alterar('/planejamento', { headers: { 'content-type': 'application/json' }, body: JSON.stringify(pedido) }),
    [alterar],
  );

  return { financas, erro, atualizando, carregar, atualizar, salvar };
}
