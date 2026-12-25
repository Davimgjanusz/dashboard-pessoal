// Estado do Celo que vale enquanto a aba está aberta: sobrevive à troca de módulo
// pelo menu, mas não ao recarregar da página. Nada daqui é gravado.
export const sessao = {
  // A pessoa já clicou em ativar nesta aba, então a abertura não se repete.
  ativada: false,
  // Falar as respostas em voz alta.
  comSom: false,
  // O microfone estava ligado ao sair da página; volta ligado.
  microfoneLigado: false,
  // Mensagens que acompanham a próxima pergunta: { papel: 'pessoa' | 'assistente', texto }.
  // Só entra aqui a conversa com o modelo. O que o Celo responde sem IA fica de fora,
  // porque pode ter trechos da agenda e dos e-mails.
  historico: [],
  // A última pergunta com a resposta, para continuar na tela ao voltar para a página.
  ultimaTroca: null,
  // A última fala foi uma pergunta feita pelo modelo.
  esperandoResposta: false,
  // Tipo do último comando atendido sem IA, para entender "e amanhã?".
  ultimoComando: null,
  // Pergunta feita no Painel central, entregue ao Celo ao abrir o módulo. Não vai
  // pela URL para que um link de fora não consiga fazer perguntas em seu nome.
  perguntaPendente: null,

  // Rotina: as últimas leituras ({ agenda: { dados, erro }, … }), a aba aberta e o resumo do dia.
  leituras: {},
  aba: 'agenda',
  digest: null,
};
