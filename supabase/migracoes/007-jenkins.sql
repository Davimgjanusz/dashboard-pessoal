-- Migração: acrescenta o Jenkins ao catálogo de ferramentas.
-- Rode este arquivo inteiro no SQL Editor do Supabase. Pode ser executado mais de uma vez.

insert into public.ferramentas (nome, categoria, area, descricao, documentacao_url)
select s.nome, s.categoria, s.area, s.descricao, s.documentacao_url
from (values
  (
    'Jenkins',
    'ferramenta',
    'Ferramentas de desenvolvimento',
    'Servidor de automação de código aberto para integração e entrega contínuas (CI/CD): executa builds, testes e deploys a cada mudança no repositório.',
    'https://www.jenkins.io/doc/'
  )
) as s(nome, categoria, area, descricao, documentacao_url)
where not exists (select 1 from public.ferramentas f where f.nome = s.nome);
