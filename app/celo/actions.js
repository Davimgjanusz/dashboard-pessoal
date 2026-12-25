'use server';

import { descreverModulos, lerModulos } from '@/app/painel/modulos';
import { exigirDados, exigirExclusao, protegerAcao, validar } from '@/biblioteca/acoesSupabase';
import { obterClienteSupabase } from '@/biblioteca/clienteSupabase';
import { ErroAmigavel } from '@/biblioteca/ErroAmigavel';
import { pensar } from './cerebro';
import { CONFIGURACAO_PADRAO } from './constantes';
import {
  alterarNota,
  definirLigacoes,
  exigirTituloLivre,
  guardarMemorias,
  inserirNota,
  lerCerebro,
  lerConfiguracao,
} from './dados';
import { esquemaConfiguracao, esquemaConversa, esquemaId, esquemaNota } from './esquemas';
import { montarContexto, montarInstrucoes } from './montarSistema';
import { descreverRotina } from './rotina/contexto';

export async function carregarCelo() {
  return protegerAcao('Não foi possível carregar o Celo.', async () => {
    const configuracao = await lerConfiguracao();
    if (!configuracao) return { instalado: false };

    return {
      instalado: true,
      configuracao,
      cerebro: await lerCerebro(),
      claudeDisponivel: Boolean(process.env.ANTHROPIC_API_KEY),
    };
  });
}

export async function salvarConfiguracao(dadosRecebidos) {
  return protegerAcao('Não foi possível salvar os ajustes.', async () => {
    const configuracao = validar(esquemaConfiguracao, dadosRecebidos);
    exigirDados(
      await obterClienteSupabase()
        .from('celo_configuracao')
        .upsert({ id: 1, ...configuracao, atualizado_em: new Date().toISOString() }),
    );
    return configuracao;
  });
}

/* -------------------------------------------------------------------------- */
/* Notas do segundo cérebro                                                    */
/* Toda alteração devolve o cérebro inteiro, que é pequeno, já atualizado.     */
/* -------------------------------------------------------------------------- */

export async function recarregarCerebro() {
  return protegerAcao('Não foi possível carregar as notas.', lerCerebro);
}

export async function criarNota(dadosRecebidos) {
  return protegerAcao('Não foi possível criar a nota.', async () => {
    const nota = validar(esquemaNota, dadosRecebidos);
    const cerebro = await lerCerebro();
    exigirTituloLivre(cerebro.notas, nota.titulo);

    const id = await inserirNota(nota);
    await definirLigacoes(id, nota.ligacoes, cerebro);
    return { id, cerebro: await lerCerebro() };
  });
}

export async function atualizarNota(idRecebido, dadosRecebidos) {
  return protegerAcao('Não foi possível salvar a nota.', async () => {
    const id = validar(esquemaId, idRecebido);
    const nota = validar(esquemaNota, dadosRecebidos);
    const cerebro = await lerCerebro();
    exigirTituloLivre(cerebro.notas, nota.titulo, id);

    await alterarNota(id, nota);
    await definirLigacoes(id, nota.ligacoes, cerebro);
    return { id, cerebro: await lerCerebro() };
  });
}

export async function excluirNota(idRecebido) {
  return protegerAcao('Não foi possível excluir a nota.', async () => {
    const id = validar(esquemaId, idRecebido);
    exigirExclusao(await obterClienteSupabase().from('celo_notas').delete().eq('id', id).select('id'));
    return { id, cerebro: await lerCerebro() };
  });
}

/* -------------------------------------------------------------------------- */
/* Conversa                                                                    */
/* -------------------------------------------------------------------------- */

// Responde uma pergunta com o segundo cérebro inteiro como contexto e guarda o que
// o modelo achou digno de memória. Os comandos da rotina não passam por aqui.
export async function conversar(dadosRecebidos) {
  return protegerAcao('Não consegui responder agora. Tente novamente.', async () => {
    const { pergunta, historico } = validar(esquemaConversa, dadosRecebidos);
    const agora = new Date();

    const [configuracao, cerebro, { fontes }, rotina] = await Promise.all([
      lerConfiguracao(),
      lerCerebro(),
      lerModulos(),
      descreverRotina(agora).catch((erro) => {
        console.error('Rotina: ficou fora desta conversa.', erro);
        return 'Não foi possível ler a rotina agora.';
      }),
    ]);

    const { resposta, memorias } = await pensar({
      modelo: (configuracao ?? CONFIGURACAO_PADRAO).modelo,
      instrucoes: montarInstrucoes({ configuracao: configuracao ?? CONFIGURACAO_PADRAO, ...cerebro }),
      contexto: montarContexto({ agora, resumoDosModulos: descreverModulos(fontes), rotina }),
      mensagens: [...historico, { papel: 'pessoa', texto: pergunta }],
    });
    if (memorias.length === 0) {
      return { resposta, alteracoes: [], cerebro: null, erroMemoria: null };
    }

    // Se só a memória falhar, a resposta ainda chega, junto do aviso.
    const alteracoes = [];
    let erroMemoria = null;
    try {
      await guardarMemorias(memorias, cerebro, (alteracao) => alteracoes.push(alteracao));
    } catch (erro) {
      console.error('Erro ao guardar a memória:', erro);
      const motivo = erro instanceof ErroAmigavel ? erro.message : 'O banco de dados não respondeu.';
      erroMemoria = `Não consegui guardar tudo na memória. ${motivo}`;
    }
    return { resposta, alteracoes, cerebro: await lerCerebro().catch(() => null), erroMemoria };
  });
}
