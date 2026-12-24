import { toast } from 'react-toastify';

const MENSAGEM_SERVIDOR_INDISPONIVEL =
  'Não foi possível falar com o servidor. Confira se ele continua em execução.';

// Chama uma Server Action e mostra qualquer erro em um toast. O toastId usa a
// própria mensagem para que erros repetidos não empilhem notificações iguais.
export async function executarAcao(acao, ...argumentos) {
  try {
    const resultado = await acao(...argumentos);
    if (!resultado.sucesso) {
      toast.error(resultado.erro, { toastId: resultado.erro });
    }
    return resultado;
  } catch (erro) {
    console.error(erro);
    toast.error(MENSAGEM_SERVIDOR_INDISPONIVEL, {
      toastId: MENSAGEM_SERVIDOR_INDISPONIVEL,
    });
    return { sucesso: false, erro: MENSAGEM_SERVIDOR_INDISPONIVEL };
  }
}
