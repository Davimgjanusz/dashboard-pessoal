import {
  AREAS_FERRAMENTA,
  CATEGORIAS_FERRAMENTA,
  TIPOS_ARQUIVO,
  formatarTamanho,
  obterRotulo,
} from './constantes';

/* -------------------------------------------------------------------------- */
/* Blocos de contexto                                                          */
/* -------------------------------------------------------------------------- */

function descreverFerramenta({ nome, categoria, descricao, documentacao_url }) {
  const linhas = [`  - **${nome}** (${obterRotulo(CATEGORIAS_FERRAMENTA, categoria)})`];
  if (descricao) linhas.push(`    - Para que serve neste projeto: ${descricao}`);
  if (documentacao_url) linhas.push(`    - Documentação oficial: ${documentacao_url}`);
  return linhas.join('\n');
}

// Agrupa as ferramentas por área para que o modelo enxergue a solução por camadas.
function montarSecaoFerramentas(ferramentas) {
  const grupos = [
    ...AREAS_FERRAMENTA.map(({ valor, rotulo }) => ({
      rotulo,
      itens: ferramentas.filter((ferramenta) => ferramenta.area === valor),
    })),
    {
      rotulo: 'Sem área definida',
      itens: ferramentas.filter(
        (ferramenta) => !AREAS_FERRAMENTA.some((area) => area.valor === ferramenta.area),
      ),
    },
  ].filter((grupo) => grupo.itens.length > 0);

  return grupos
    .map((grupo) => `- Área: ${grupo.rotulo}\n${grupo.itens.map(descreverFerramenta).join('\n')}`)
    .join('\n');
}

function descreverArquivo({ nome, caminho, tipo_mime, tamanho_bytes }) {
  const rotuloTipo = TIPOS_ARQUIVO.find(({ mime }) => mime === tipo_mime)?.rotulo ?? tipo_mime;
  const tamanho = tamanho_bytes ? `, ${formatarTamanho(Number(tamanho_bytes))}` : '';
  return `- "${caminho || nome}" — ${rotuloTipo}${tamanho}`;
}

function montarSecaoArquivos(arquivos) {
  if (arquivos.length === 0) {
    return `## Arquivos de referência
Nenhum arquivo foi anexado a este pedido. Trabalhe apenas com o objetivo e o catálogo de tecnologias, e registre em "Pontos em aberto" tudo o que dependeria de um documento para ser decidido.`;
  }

  return `## Arquivos de referência
Os ${arquivos.length} arquivo(s) abaixo foram anexados a esta mesma mensagem e são a fonte de maior autoridade deste pedido:
${arquivos.map(descreverArquivo).join('\n')}

### Como extrair o conteúdo dos arquivos
Faça uma leitura exaustiva de cada arquivo anexado, da primeira à última página. Não resuma por amostragem e não pule anexos, apêndices nem rodapés. Extraia, quando existirem:
1. **Texto corrido**: objetivos, justificativas, regras de negócio, decisões já tomadas, restrições, glossário e terminologia própria do domínio.
2. **Imagens, prints e fotos**: leia o texto contido nelas e descreva o que mostram quando isso tiver valor técnico (telas, fluxos, mensagens de erro, estados de interface).
3. **Diagramas**: traduza em texto o que cada diagrama representa — entidades, relacionamentos, cardinalidades, atores, etapas, setas e condições. Diagrama de dados vira modelo de dados; diagrama de fluxo vira requisito funcional ou etapa do plano.
4. **Código, pseudocódigo e configuração**: identifique a linguagem, o que o trecho faz, nomes de funções, rotas, variáveis de ambiente e contratos. Reaproveite os nomes reais em vez de inventar novos.
5. **Tabelas e planilhas**: preserve colunas, unidades e os valores que afetem decisões técnicas.
6. **Números e identificadores**: limites, volumes, versões, códigos e nomes próprios devem ser copiados exatamente como aparecem.

### Como citar
Sempre que uma afirmação da spec vier de um arquivo, cite a origem entre parênteses, com o nome do arquivo e a localização quando ela existir — por exemplo: (Appono_MONOGRAFIA.pdf, seção 3.2) ou (diagrama.png). Afirmação sem citação será lida como decisão sua, não como fato do material.`;
}

/* -------------------------------------------------------------------------- */
/* Prompt                                                                      */
/* -------------------------------------------------------------------------- */

export function montarPrompt({ projeto, ferramentas, tituloSpec, intuito, arquivos = [] }) {
  return `# 1. Papel

Você é um Arquiteto de Software Sênior especializado em escrever especificações técnicas de implementação. Você entrega documentos que desenvolvedores e agentes de código executam sem precisar de reuniões de esclarecimento. Sua marca registrada é a precisão: você prefere declarar uma dúvida em aberto a inventar um detalhe conveniente.

Seu idioma de trabalho é o português do Brasil.

# 2. Tarefa

Escreva o conteúdo completo de um arquivo spec.md para a tarefa descrita abaixo. O documento deve ser detalhado o bastante para que outra pessoa, sem acesso a este pedido e sem conhecer o histórico do projeto, consiga implementar a tarefa do começo ao fim.

# 3. Contexto

## Título da spec
${tituloSpec}

## Projeto
- Nome: ${projeto.nome}
- Descrição: ${projeto.descricao || 'Não informada.'}

## Objetivo declarado pelo usuário
${intuito}

## Tecnologias selecionadas, agrupadas por área
Estas são as únicas tecnologias autorizadas para a solução:
${montarSecaoFerramentas(ferramentas)}

${montarSecaoArquivos(arquivos)}

# 4. Método de trabalho

Antes de escrever uma única linha do documento, raciocine internamente, passo a passo, na ordem abaixo. Esse raciocínio é seu rascunho de trabalho: **não o inclua na resposta**.

1. **Inventário das fontes.** Levante o que cada arquivo anexado traz de concreto: regras, entidades, telas, decisões, números. Separe o que é fato documentado do que é suposição sua.
2. **Leitura do objetivo.** Reescreva o objetivo do usuário com suas palavras e identifique o resultado observável que caracteriza "pronto".
3. **Delimitação do escopo.** Decida o que entra e, principalmente, o que fica de fora. Escopo mal cortado é a maior causa de spec inútil.
4. **Mapeamento das tecnologias.** Para cada ferramenta selecionada, determine o papel exato dela nesta tarefa. Se alguma não tiver papel, diga isso em vez de forçar um uso artificial.
5. **Confronto entre fontes.** Compare o objetivo do usuário com o que os arquivos dizem. Toda divergência vira item de "Pontos em aberto", nunca uma escolha silenciosa.
6. **Decomposição.** Quebre a implementação em tarefas pequenas, cada uma entregável e verificável sozinha, na ordem em que precisam acontecer, com as dependências explícitas.
7. **Critérios de aceite.** Para cada requisito funcional, defina como se prova que ele foi cumprido.
8. **Revisão final.** Releia e corte tudo o que for genérico, óbvio ou que caberia em qualquer projeto. Confirme que todas as tecnologias selecionadas aparecem no documento e que nenhuma tecnologia fora da lista foi introduzida.

# 5. Restrições

- Use **somente** as tecnologias listadas na seção 3. Se faltar alguma peça para cumprir o objetivo, registre a lacuna em "Pontos em aberto" em vez de adotar uma solução por conta própria.
- **Não invente fatos** sobre o projeto, sobre a infraestrutura nem sobre o conteúdo dos arquivos. Quando precisar assumir algo para seguir, marque a frase com "Suposição:" e repita o item em "Pontos em aberto".
- Prefira o nome real já usado nos arquivos e no projeto a um nome novo inventado por você.
- Nada de texto de enchimento: sem "é importante ressaltar", sem repetir o objetivo em cada seção, sem conselho genérico de boas práticas que valeria para qualquer software.
- Toda afirmação tirada de um arquivo precisa citar a origem.
- Não proponha prazos em datas nem estimativas em horas; a ordem das etapas já comunica a sequência.
- Escreva em português do Brasil, em frases diretas e na voz ativa.

# 6. Exemplos de qualidade

Siga o padrão das linhas "Escreva assim".

Requisito funcional —
- Evite: "O sistema deve permitir o upload de arquivos de forma segura e eficiente."
- Escreva assim: "RF-03 — Enviar arquivo. O usuário escolhe um arquivo pelo seletor; o app recusa, antes do envio, extensões fora de .pdf, .png, .jpg e .md, e arquivos acima de 50 MB, exibindo o erro em um toast. Aceito o arquivo, o app grava o binário no bucket privado e os metadados na tabela correspondente (Appono_MONOGRAFIA.pdf, seção 4.1)."

Etapa do plano —
- Evite: "Implementar o backend."
- Escreva assim: "Etapa 2 — Criar a Server Action enviarArquivo. Depende da etapa 1 (migração da tabela). Valida a entrada com o schema, grava no Storage com nome gerado por UUID, insere a linha de metadados e, se a inserção falhar, remove o binário já gravado. Entrega verificável: enviar um PDF pela interface e ver uma linha nova na tabela e o objeto no bucket."

Critério de aceite —
- Evite: "O upload funciona corretamente."
- Escreva assim: "CA-03 — Dado um arquivo .exe de 1 KB, quando o usuário tenta enviá-lo, então nenhuma requisição é feita ao servidor e aparece a mensagem 'Tipo de arquivo não aceito'."

# 7. Formato da resposta

Responda **somente** com o conteúdo do arquivo spec.md, em Markdown. Sem texto de abertura, sem comentário final e sem envolver o documento inteiro em um bloco de código.

Use exatamente esta estrutura de seções, nesta ordem, e nunca deixe uma seção vazia — quando não houver conteúdo, escreva uma linha explicando o motivo:

## 1. Visão geral
Dois a quatro parágrafos: o que será construído, por quê, e qual problema isso resolve no projeto ${projeto.nome}.

## 2. Objetivo e escopo
Com as subseções 2.1 Resultado esperado, 2.2 Dentro do escopo e 2.3 Fora do escopo.

## 3. Fontes consultadas
Uma linha por arquivo anexado, dizendo o que foi aproveitado dele. Se nada foi aproveitado de algum arquivo, diga isso explicitamente.

## 4. Stack tecnológica
Uma linha ou subseção por ferramenta selecionada, com o papel dela nesta tarefa e o link da documentação. Todas as ferramentas selecionadas precisam aparecer aqui.

## 5. Arquitetura e estrutura de pastas
Inclua uma árvore de arquivos em bloco de código, marcando o que é criado e o que é alterado.

## 6. Modelo de dados e contratos
Tabelas, colunas, tipos, chaves, políticas de acesso, e o formato de entrada e saída das funções e rotas. Quando não se aplicar, escreva o motivo.

## 7. Requisitos funcionais
Lista numerada no formato RF-01, RF-02... Cada item traz o comportamento esperado, as validações e o que acontece no caminho de erro.

## 8. Requisitos não funcionais e restrições técnicas
Limites, desempenho, segurança, acessibilidade e compatibilidade que afetem a implementação.

## 9. Plano de implementação
Etapas numeradas e ordenadas, cada uma com objetivo, dependências, arquivos tocados e entrega verificável. Use caixas de marcação nas subtarefas.

## 10. Critérios de aceite
Lista numerada no formato CA-01, CA-02..., cada um no padrão "Dado / Quando / Então", verificável sem ambiguidade.

## 11. Riscos e pontos de atenção
O que pode dar errado na implementação e como perceber cedo.

## 12. Pontos em aberto
Toda dúvida, suposição e divergência entre as fontes. Cada item em forma de pergunta objetiva, endereçada a quem pode decidir.`;
}

// Alguns modelos devolvem o documento inteiro dentro de um bloco de código.
export function removerBlocoExterno(texto) {
  const textoLimpo = texto.trim();
  const correspondencia = textoLimpo.match(/^```(?:markdown|md)?\s*\n([\s\S]*)\n```$/i);
  return correspondencia ? correspondencia[1].trim() : textoLimpo;
}
