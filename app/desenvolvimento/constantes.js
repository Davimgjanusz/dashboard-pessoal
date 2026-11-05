// Modelo do Google Gemini usado para gerar as specs.
export const MODELO_GEMINI = 'gemini-2.5-flash';

export const CATEGORIAS_FERRAMENTA = [
  { valor: 'banco_de_dados', rotulo: 'Banco de Dados' },
  { valor: 'backend', rotulo: 'Backend' },
  { valor: 'frontend', rotulo: 'Frontend' },
  { valor: 'lib', rotulo: 'Bibliotecas' },
  { valor: 'api', rotulo: 'APIs' },
];

// Os valores abaixo são gravados nas colunas `projetos.status` e
// `projeto_documentos.tipo`. Se essas colunas tiverem uma restrição (CHECK) no
// Supabase, os valores daqui precisam ser iguais aos permitidos por ela.
export const STATUS_PROJETO = [
  { valor: 'planejado', rotulo: 'Planejado' },
  { valor: 'em_andamento', rotulo: 'Em andamento' },
  { valor: 'pausado', rotulo: 'Pausado' },
  { valor: 'concluido', rotulo: 'Concluído' },
];

export const TIPOS_DOCUMENTO = [
  { valor: 'detalhes', rotulo: 'Detalhes' },
  { valor: 'processo_desenvolvimento', rotulo: 'Processo de Desenvolvimento' },
  { valor: 'suporte', rotulo: 'Suporte' },
];

export function obterRotulo(opcoes, valor) {
  return opcoes.find((opcao) => opcao.valor === valor)?.rotulo ?? valor;
}
