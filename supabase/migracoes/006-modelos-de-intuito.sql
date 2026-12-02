-- Migração: modelos de intuito prontos para a aba Produção.
-- Rode este arquivo inteiro no SQL Editor do Supabase. Pode ser executado mais de uma vez:
-- só insere o que ainda não existe (comparando pelo nome), então edições suas são preservadas.

insert into public.intuito_modelos (nome, texto)
select s.nome, s.texto
from (values
  (
    'Nova funcionalidade',
    $texto$## O que eu quero
<Em duas ou três frases: o que precisa existir ao final e para quem.>

## Por que
<Que problema isso resolve hoje. Se a justificativa estiver no material anexado, aponte o arquivo e a seção.>

## Como deve funcionar
1. <O usuário faz X → o sistema responde Y>
2. <Próximo passo do fluxo>
3. <Caminho de erro: o que acontece quando dá errado e o que o usuário vê>

## Regras e limites
- <Regra de negócio, limite numérico, permissão ou validação obrigatória>
- <O que não pode acontecer em hipótese alguma>

## Fora do escopo
- <O que não deve ser feito agora, mesmo parecendo próximo>

## Como vou saber que ficou pronto
- <Resultado observável 1, verificável na tela ou no banco>
- <Resultado observável 2>

## No material anexado
- <Arquivo e seção que mandam nesta decisão>$texto$
  ),
  (
    'Nova tela ou interface',
    $texto$## Tela que eu quero
<Nome da tela, onde ela fica na navegação e quem usa.>

## O que a pessoa precisa conseguir fazer nela
1. <Ação principal>
2. <Ação secundária>
3. <O que ela precisa enxergar sem clicar em nada>

## Estados que a tela precisa cobrir
- Carregando: <o que aparece>
- Vazio: <o que aparece quando não há dados>
- Erro: <o que aparece e o que a pessoa pode fazer>
- Sucesso: <confirmação esperada após a ação principal>

## Dados exibidos
- <Campo: de onde vem, como é formatado>

## Regras de interface
- <Confirmação antes de ações destrutivas, campos obrigatórios, limites de tamanho>
- <Comportamento esperado no celular>

## Fora do escopo
- <O que não entra nesta tela agora>

## Como vou saber que ficou pronto
- <Resultado observável 1>

## No material anexado
- <Print, diagrama ou seção que define o layout ou o fluxo>$texto$
  ),
  (
    'Integração com serviço externo',
    $texto$## Serviço e objetivo
<Qual serviço, e o que o nosso sistema precisa conseguir fazer com ele.>

## Fluxo da integração
1. <Gatilho: o que dispara a chamada>
2. <Dados enviados e dados esperados de volta>
3. <O que fazemos com a resposta>

## Autenticação e configuração
- Forma de autenticação: <chave de API, OAuth, token>
- Variáveis de ambiente necessárias: <nomes>
- Ambiente de teste disponível: <sim/não, qual>

## Tratamento de falhas
- Serviço fora do ar: <comportamento esperado>
- Resposta inválida ou incompleta: <comportamento esperado>
- Limite de uso atingido: <comportamento esperado>
- A operação pode ser repetida sem efeito duplicado? <sim/não, por quê>

## Limites conhecidos
- <Tamanho máximo, chamadas por minuto, custo por chamada>

## Fora do escopo
- <Partes do serviço que não vamos usar agora>

## Como vou saber que ficou pronto
- <Resultado observável, incluindo o caminho de erro>

## No material anexado
- <Documentação, contrato ou exemplo de resposta>$texto$
  ),
  (
    'Correção de problema',
    $texto$## O que está acontecendo
<Descreva o comportamento errado, com a mensagem de erro exata quando houver.>

## Como reproduzir
1. <Passo>
2. <Passo>
3. <Resultado observado>

## O que deveria acontecer
<Comportamento correto esperado.>

## Alcance do problema
- Acontece sempre ou de vez em quando? <resposta>
- Quem é afetado e com que frequência: <resposta>
- Há dados errados gravados por causa disso? <resposta>

## Onde eu já olhei
- <Arquivo, função ou log já investigado, e o que descobri>

## Restrições para a correção
- <O que não pode mudar: contrato de API, estrutura de tabela, comportamento de outra tela>

## Como vou saber que foi resolvido
- <Passo a passo que hoje falha e precisa passar>
- <O que não pode quebrar junto>

## No material anexado
- <Print do erro, log ou trecho de código>$texto$
  ),
  (
    'Refatoração ou melhoria técnica',
    $texto$## O que quero melhorar
<Qual parte do código ou da estrutura, e o que incomoda nela hoje.>

## Por que agora
<Qual dor concreta isso causa: lentidão, bug recorrente, dificuldade de alterar.>

## Comportamento que precisa continuar idêntico
- <Funcionalidade visível que não pode mudar aos olhos do usuário>
- <Contratos, rotas ou formatos que outros pontos dependem>

## O que pode mudar
- <Estrutura interna, nomes, organização de pastas, consultas>

## Fora do escopo
- <Melhorias que parecem relacionadas mas ficam para depois>

## Como vou saber que ficou pronto
- <Como comprovar que nada quebrou>
- <Medida objetiva da melhoria, quando existir>

## No material anexado
- <Trecho de código atual, medição ou diagrama da estrutura>$texto$
  )
) as s(nome, texto)
where not exists (select 1 from public.intuito_modelos m where m.nome = s.nome);
