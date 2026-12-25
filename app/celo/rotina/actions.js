'use server';

import { exigirAcessoLocal } from '@/biblioteca/acessoLocal';
import { protegerAcao, validar } from '@/biblioteca/acoesSupabase';
import { alterarConta, obterConta, removerConta, resumirAjustes, salvarPreferencias } from './contas';
import { esquemaAjustesDaRotina, esquemaDadosDaConta, esquemaIdDaConta } from './esquemas';
import { iniciarEntrada } from './google';
import { localizarCidade } from './tempo';

// Todas as alterações devolvem os ajustes já atualizados, sem token nem chave secreta.

// Devolve o endereço do Google para a pessoa entrar, ou entrar de novo, em uma conta guardada.
export async function entrarNaConta(idRecebido) {
  return protegerAcao('Não foi possível começar a entrada no Google.', async () => {
    const origem = await exigirAcessoLocal();
    return iniciarEntrada(await obterConta(validar(esquemaIdDaConta, idRecebido)), origem);
  });
}

export async function salvarConta(idRecebido, dadosRecebidos) {
  return protegerAcao('Não foi possível salvar a conta.', async () => {
    await exigirAcessoLocal();
    const id = validar(esquemaIdDaConta, idRecebido);
    return resumirAjustes(await alterarConta(id, validar(esquemaDadosDaConta, dadosRecebidos)));
  });
}

export async function desconectarConta(idRecebido) {
  return protegerAcao('Não foi possível remover a conta.', async () => {
    await exigirAcessoLocal();
    return resumirAjustes(await removerConta(validar(esquemaIdDaConta, idRecebido)));
  });
}

export async function salvarRotina(dadosRecebidos) {
  return protegerAcao('Não foi possível salvar os ajustes da rotina.', async () => {
    await exigirAcessoLocal();
    const { cidade, ...preferencias } = validar(esquemaAjustesDaRotina, dadosRecebidos);
    return resumirAjustes(
      await salvarPreferencias({ ...preferencias, cidade: cidade ? await localizarCidade(cidade) : null }),
    );
  });
}
