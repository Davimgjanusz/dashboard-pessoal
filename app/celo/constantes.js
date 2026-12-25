// Nome do agente em toda a interface e no que ele diz de si mesmo.
export const NOME_ASSISTENTE = 'Celo';

// Áreas da vida que organizam o segundo cérebro. O valor é gravado na coluna
// celo_notas.area; "assunto" guia a entrevista e o texto de ajuda do editor.
export const AREAS = [
  { valor: 'voce', rotulo: 'Você', cor: '#8a90a6', assunto: 'quem é, idade, o que faz e onde mora' },
  { valor: 'metas', rotulo: 'Metas', cor: '#fbbf24', assunto: 'metas de curto prazo (3 a 6 meses) e de longo prazo (1 a 3 anos)' },
  { valor: 'trabalho', rotulo: 'Carreira', cor: '#ff5547', assunto: 'trabalho, empresa, cargo e foco atual' },
  { valor: 'projetos', rotulo: 'Projetos', cor: '#8b7cff', assunto: 'em que está trabalhando agora, um projeto por nota' },
  { valor: 'financas', rotulo: 'Finanças', cor: '#f7931a', assunto: 'objetivos financeiros, sem precisar de valores' },
  { valor: 'aprendizado', rotulo: 'Aprendizado', cor: '#2dd4ff', assunto: 'o que estuda ou lê e o que quer aprender' },
  { valor: 'saude', rotulo: 'Saúde', cor: '#10b981', assunto: 'treino, sono, alimentação e condições de saúde' },
  { valor: 'relacoes', rotulo: 'Relações', cor: '#ec4899', assunto: 'família, relacionamento, sócios e amizades próximas' },
];

export function obterArea(valor) {
  return AREAS.find((area) => area.valor === valor) ?? { valor, rotulo: valor, cor: '#8a90a6', assunto: '' };
}

export const CORES = [
  { valor: 'azul', rotulo: 'Azul reator', hex: '#38d5ff' },
  { valor: 'verde', rotulo: 'Verde', hex: '#3ddc97' },
  { valor: 'roxo', rotulo: 'Roxo', hex: '#a78bfa' },
  { valor: 'vermelho', rotulo: 'Vermelho', hex: '#ff6b5e' },
  { valor: 'dourado', rotulo: 'Dourado', hex: '#f5b83d' },
];

export function obterHexDaCor(valor) {
  return (CORES.find((cor) => cor.valor === valor) ?? CORES[0]).hex;
}

// A instrução de cada personalidade entra no texto que orienta o modelo.
export const PERSONALIDADES = [
  {
    valor: 'formal',
    rotulo: 'Formal, no estilo mordomo britânico',
    instrucao: 'Formal, sereno e preciso, como um mordomo britânico: cortês, discreto e com humor seco de vez em quando.',
  },
  {
    valor: 'descontraido',
    rotulo: 'Descontraído',
    instrucao: 'Descontraído e próximo, como alguém de confiança: leve, direto e sem gíria forçada.',
  },
  {
    valor: 'sarcastico',
    rotulo: 'Sarcástico',
    instrucao: 'Sarcástico com carinho: ironia afiada e curta, sem humilhar, e sempre entregando a resposta útil.',
  },
];

export const VOZES = [
  { valor: 'masculina', rotulo: 'Masculina' },
  { valor: 'feminina', rotulo: 'Feminina' },
];

// Usada enquanto as preferências não carregam ou se a linha for apagada do banco.
export const CONFIGURACAO_PADRAO = {
  tratamento: 'chefe',
  personalidade: 'formal',
  cor: 'azul',
  palavra_ativacao: 'Ok Celo',
  voz: 'masculina',
  // Conversa pede resposta rápida: este responde em cerca de um segundo.
  modelo: 'gemini-3.5-flash-lite',
};

export const AVISO_DE_PRIVACIDADE =
  'A cada pergunta, todas as suas notas são enviadas à empresa do modelo de IA. No plano gratuito do Gemini, o Google pode usá-las para melhorar os produtos dele, e revisores humanos podem ler.';

export const LIMITE_TITULO_NOTA = 120;
export const LIMITE_CONTEUDO_NOTA = 4000;
export const LIMITE_PERGUNTA = 2000;

// Mensagens anteriores que acompanham cada pergunta (pergunta e resposta contam como duas).
export const LIMITE_MENSAGENS_HISTORICO = 20;
