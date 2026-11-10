import { CATEGORIAS_FERRAMENTA, obterRotulo } from './constantes';

function descreverFerramenta({ nome, categoria, descricao, documentacao_url }) {
  const partes = [`- ${nome} (${obterRotulo(CATEGORIAS_FERRAMENTA, categoria)})`];
  if (descricao) partes.push(`: ${descricao}`);
  if (documentacao_url) partes.push(` | Documentação: ${documentacao_url}`);
  return partes.join('');
}

function montarSecaoArquivos(nomesArquivos) {
  if (nomesArquivos.length === 0) return '';

  return `# Arquivos de referência
Os arquivos listados abaixo foram anexados junto com este pedido. Leia-os por completo, inclusive o texto das imagens, diagramas e tabelas. Use-os como fonte principal para tudo o que descreverem, e cite o nome do arquivo sempre que se basear nele. Se algum arquivo contradisser o objetivo do usuário, registre a divergência em "Pontos em aberto".
${nomesArquivos.map((nome) => `- ${nome}`).join('\n')}

`;
}

export function montarPrompt({ projeto, ferramentas, tituloSpec, intuito, nomesArquivos }) {
  return `Você é um engenheiro de software sênior. Escreva, em português do Brasil, um arquivo spec.md detalhado para orientar a implementação da tarefa descrita abaixo.

# Título da spec
${tituloSpec}

# Projeto
Nome: ${projeto.nome}
Descrição: ${projeto.descricao || 'Não informada.'}

# Objetivo do usuário
${intuito}

${montarSecaoArquivos(nomesArquivos)}# Tecnologias selecionadas
${ferramentas.map(descreverFerramenta).join('\n')}

# Regras
- Baseie a solução somente nas tecnologias selecionadas. Se faltar alguma para cumprir o objetivo, aponte isso na seção "Pontos em aberto" em vez de adotá-la por conta própria.
- Não invente fatos sobre o projeto. Registre suposições e dúvidas na seção "Pontos em aberto".
- Seja específico o suficiente para que outra pessoa ou um agente de código consiga implementar a tarefa sem contexto adicional.
- Responda somente com o conteúdo do arquivo em Markdown, sem texto antes ou depois e sem envolver o documento em um bloco de código.

# Estrutura obrigatória do arquivo
1. Visão geral
2. Objetivo e escopo (incluindo o que fica fora do escopo)
3. Stack tecnológica e o papel de cada ferramenta
4. Arquitetura e estrutura de pastas
5. Modelo de dados e contratos (quando aplicável)
6. Requisitos funcionais
7. Plano de implementação em etapas
8. Critérios de aceite
9. Pontos em aberto`;
}

// Alguns modelos devolvem o documento inteiro dentro de um bloco ```markdown.
export function removerBlocoExterno(texto) {
  const textoLimpo = texto.trim();
  const correspondencia = textoLimpo.match(/^```(?:markdown|md)?\s*\n([\s\S]*)\n```$/i);
  return correspondencia ? correspondencia[1].trim() : textoLimpo;
}
