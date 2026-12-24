-- Migração: módulo Base de Conhecimento (matérias, arquivos importados e documentos).
-- Rode este arquivo inteiro no SQL Editor do Supabase. Pode ser executado mais de uma vez.

-- Matérias, agrupadas por divisão ('trabalho', 'freelancer' ou 'estudos').
create table if not exists public.conhecimento_materias (
  id bigint generated always as identity primary key,
  divisao text not null,
  nome text not null,
  descricao text,
  created_at timestamptz not null default now()
);

-- Arquivos importados para uma matéria. O binário fica no bucket 'conhecimento'.
create table if not exists public.conhecimento_arquivos (
  id bigint generated always as identity primary key,
  materia_id bigint not null references public.conhecimento_materias (id) on delete cascade,
  nome text not null,
  tipo_mime text not null,
  tamanho_bytes bigint not null,
  caminho_storage text not null unique,
  created_at timestamptz not null default now()
);

-- Documentos escritos na própria plataforma, em Markdown.
create table if not exists public.conhecimento_documentos (
  id bigint generated always as identity primary key,
  materia_id bigint not null references public.conhecimento_materias (id) on delete cascade,
  titulo text not null,
  conteudo text not null default '',
  created_at timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists idx_conhecimento_materias_divisao on public.conhecimento_materias (divisao);
create index if not exists idx_conhecimento_arquivos_materia on public.conhecimento_arquivos (materia_id);
create index if not exists idx_conhecimento_documentos_materia on public.conhecimento_documentos (materia_id);

alter table public.conhecimento_materias enable row level security;
alter table public.conhecimento_arquivos enable row level security;
alter table public.conhecimento_documentos enable row level security;

drop policy if exists "anon_conhecimento_materias" on public.conhecimento_materias;
create policy "anon_conhecimento_materias" on public.conhecimento_materias
  for all to anon using (true) with check (true);

drop policy if exists "anon_conhecimento_arquivos" on public.conhecimento_arquivos;
create policy "anon_conhecimento_arquivos" on public.conhecimento_arquivos
  for all to anon using (true) with check (true);

drop policy if exists "anon_conhecimento_documentos" on public.conhecimento_documentos;
create policy "anon_conhecimento_documentos" on public.conhecimento_documentos
  for all to anon using (true) with check (true);

-- Bucket privado dos arquivos da base de conhecimento.
insert into storage.buckets (id, name, public)
values ('conhecimento', 'conhecimento', false)
on conflict (id) do nothing;

drop policy if exists "anon_conhecimento_objetos" on storage.objects;
create policy "anon_conhecimento_objetos" on storage.objects
  for all to anon
  using (bucket_id = 'conhecimento')
  with check (bucket_id = 'conhecimento');
