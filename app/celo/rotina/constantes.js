const MINUTO_MS = 60 * 1000;

// De quanto em quanto tempo cada fonte é atualizada com a página aberta.
export const INTERVALOS = {
  agenda: 10 * MINUTO_MS,
  emails: 15 * MINUTO_MS,
  noticias: 30 * MINUTO_MS,
  tempo: 60 * MINUTO_MS,
};

// No servidor, a leitura vence um pouco antes: assim o pedido seguinte da tela já traz uma nova.
export const validadeDe = (fonte) => INTERVALOS[fonte] - MINUTO_MS;

// Além de hoje, quantos dias a agenda mostra.
export const DIAS_SEGUINTES = 7;

export const EMAILS_POR_CONTA = 20;
export const MANCHETES_POR_ASSUNTO = 5;
export const LIMITE_ASSUNTOS = 5;

export const BALDES = [
  { valor: 'acao', rotulo: 'Ação', descricao: 'Alguém espera uma resposta, uma tarefa ou há um prazo.' },
  { valor: 'info', rotulo: 'Info', descricao: 'Vale saber, mas não exige nada.' },
  { valor: 'ruido', rotulo: 'Ruído', descricao: 'Promoções, newsletters e avisos automáticos.' },
];

// O que a tela mostra ao voltar da página de login do Google (/celo?conexao=...).
export const RESULTADOS_DA_ENTRADA = {
  ok: { sucesso: true, mensagem: 'Conta conectada. A agenda e os e-mails já estão sendo lidos.' },
  parcial: {
    sucesso: true,
    mensagem: 'Conta conectada só em parte. Para ler também o que faltou, entre de novo e marque todas as caixas do Google.',
  },
  negada: {
    sucesso: false,
    mensagem: 'O Google não liberou o acesso. Entre com a mesma conta que criou o acesso e aceite as duas permissões de leitura.',
  },
  vencida: { sucesso: false, mensagem: 'O pedido de entrada venceu. Clique em "Entrar com o Google" outra vez.' },
  repetida: { sucesso: false, mensagem: 'Essa conta do Google já está conectada com outro apelido.' },
  credencial: {
    sucesso: false,
    mensagem: 'O Google não reconheceu o ID ou a chave secreta. Remova a conta e cadastre de novo com os dados certos.',
  },
  falhou: { sucesso: false, mensagem: 'Não foi possível concluir a entrada. Confira a internet e tente de novo.' },
};
