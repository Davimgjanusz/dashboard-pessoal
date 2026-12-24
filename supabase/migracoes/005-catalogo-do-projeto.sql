-- Migração: catálogo de ferramentas do próprio projeto, com área (subdivisão) e documentação.
-- Rode este arquivo inteiro no SQL Editor do Supabase. Pode ser executado mais de uma vez:
-- ferramentas que já existem (pelo nome) são atualizadas; as que faltam são inseridas.

-- 1) Área de cada ferramenta (ex.: Interface, Dados e backend, Inteligência artificial).
alter table public.ferramentas add column if not exists area text;

-- 2) Remove a restrição de categoria, se existir, para aceitar a categoria "ferramenta".
alter table public.ferramentas drop constraint if exists ferramentas_categoria_check;

-- 3) Atualiza o que já existe (pelo nome) e insere o que falta, num único comando.
--    (Não usa tabela temporária: o SQL Editor executa cada comando separadamente.)
with catalogo_seed (nome, categoria, area, descricao, documentacao_url) as (
  values
  ('Next.js', 'frontend', 'Interface', 'Framework React com App Router. Base do dashboard: páginas, rotas e Server Actions.', 'https://nextjs.org/docs'),
  ('React', 'frontend', 'Interface', 'Biblioteca de interface usada em todos os componentes e hooks (useState, useEffect, useCallback).', 'https://react.dev/learn'),
  ('Tailwind CSS', 'frontend', 'Interface', 'Estilização por classes utilitárias, com a paleta de café e os temas claro e escuro.', 'https://tailwindcss.com/docs'),
  ('@tailwindcss/typography', 'lib', 'Interface', 'Plugin de estilo para o Markdown renderizado das specs (classe prose).', 'https://github.com/tailwindlabs/tailwindcss-typography'),
  ('PostCSS', 'lib', 'Interface', 'Processa o CSS do Tailwind durante o build (postcss.config.mjs).', 'https://postcss.org'),
  ('lucide-react', 'lib', 'Interface', 'Biblioteca de ícones usada nas abas, botões e cartões.', 'https://lucide.dev/guide/packages/lucide-react'),
  ('react-toastify', 'lib', 'Interface', 'Notificações de sucesso e de erro (toasts).', 'https://fkhadra.github.io/react-toastify/introduction'),
  ('react-markdown', 'lib', 'Interface', 'Renderiza na tela o Markdown das specs geradas.', 'https://github.com/remarkjs/react-markdown'),
  ('remark-gfm', 'lib', 'Interface', 'Extensão do react-markdown com tabelas, listas de tarefas e autolinks.', 'https://github.com/remarkjs/remark-gfm'),
  ('react-hook-form', 'lib', 'Formulários e validação', 'Gerencia o estado dos formulários de projetos, ferramentas e geração de spec.', 'https://react-hook-form.com'),
  ('@hookform/resolvers', 'lib', 'Formulários e validação', 'Liga o react-hook-form ao Zod pelo zodResolver.', 'https://github.com/react-hook-form/resolvers'),
  ('Zod', 'lib', 'Formulários e validação', 'Validação dos dados no cliente e no servidor (esquemas em esquemas.js).', 'https://zod.dev'),
  ('Supabase', 'backend', 'Dados e backend', 'Plataforma que hospeda o PostgreSQL, a API REST e o Storage do dashboard.', 'https://supabase.com/docs'),
  ('PostgreSQL', 'banco_de_dados', 'Dados e backend', 'Banco relacional com as tabelas de ferramentas, projetos, pastas, arquivos, specs e modelos de intuito.', 'https://www.postgresql.org/docs/'),
  ('Supabase Storage', 'backend', 'Dados e backend', 'Guarda os arquivos do diretório (PDF, imagens, textos) no bucket privado diretorio.', 'https://supabase.com/docs/guides/storage'),
  ('@supabase/supabase-js', 'lib', 'Dados e backend', 'Cliente JavaScript usado para consultar o banco e acessar o Storage.', 'https://supabase.com/docs/reference/javascript/introduction'),
  ('Node.js', 'backend', 'Dados e backend', 'Ambiente que executa o Next.js no servidor, as Server Actions e a rota de backup.', 'https://nodejs.org/docs/latest/api/'),
  ('Google Gemini API', 'api', 'Inteligência artificial', 'API que gera as specs a partir do intuito, das ferramentas e dos arquivos de referência.', 'https://ai.google.dev/gemini-api/docs'),
  ('Gemini Files API', 'api', 'Inteligência artificial', 'Envia arquivos grandes (acima de 10 MB) antes da geração e os apaga depois.', 'https://ai.google.dev/gemini-api/docs/files'),
  ('@google/genai', 'lib', 'Inteligência artificial', 'SDK oficial do Google GenAI para JavaScript, usado nas Server Actions.', 'https://github.com/googleapis/js-genai'),
  ('Google AI Studio', 'ferramenta', 'Inteligência artificial', 'Painel onde se cria a chave GEMINI_API_KEY e se conferem os modelos disponíveis.', 'https://aistudio.google.com'),
  ('fflate', 'lib', 'Arquivos', 'Gera o backup em ZIP com streaming, na rota /desenvolvimento/backup.', 'https://github.com/101arrowz/fflate'),
  ('Playwright', 'lib', 'Qualidade e testes', 'Automação de navegador usada nos testes de ponta a ponta do dashboard.', 'https://playwright.dev/docs/intro'),
  ('Git', 'ferramenta', 'Ferramentas de desenvolvimento', 'Controle de versão do projeto.', 'https://git-scm.com/doc'),
  ('npm', 'ferramenta', 'Ferramentas de desenvolvimento', 'Gerenciador de pacotes e scripts do projeto (dev, build, start).', 'https://docs.npmjs.com'),
  ('VS Code', 'ferramenta', 'Ferramentas de desenvolvimento', 'Editor usado para escrever e revisar o código.', 'https://code.visualstudio.com/docs'),
  ('Claude Code', 'ferramenta', 'Ferramentas de desenvolvimento', 'Assistente de programação usado no terminal e no VS Code durante o desenvolvimento.', 'https://claude.com/claude-code')
),
atualizados as (
  update public.ferramentas f
  set categoria = s.categoria,
      area = s.area,
      descricao = coalesce(f.descricao, s.descricao),
      documentacao_url = coalesce(f.documentacao_url, s.documentacao_url)
  from catalogo_seed s
  where f.nome = s.nome
  returning f.id
)
insert into public.ferramentas (nome, categoria, area, descricao, documentacao_url)
select s.nome, s.categoria, s.area, s.descricao, s.documentacao_url
from catalogo_seed s
where not exists (select 1 from public.ferramentas f where f.nome = s.nome);
