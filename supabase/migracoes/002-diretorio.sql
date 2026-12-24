-- Migração: diretório de arquivos (pastas + arquivos no Supabase Storage).
-- Rode este arquivo inteiro no SQL Editor do Supabase. Pode ser executado mais de uma vez.

create table if not exists public.diretorio_pastas (
  id bigint generated always as identity primary key,
  nome text not null,
  pasta_pai_id bigint references public.diretorio_pastas (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.diretorio_arquivos (
  id bigint generated always as identity primary key,
  pasta_id bigint references public.diretorio_pastas (id) on delete cascade,
  nome text not null,
  tipo_mime text not null,
  tamanho_bytes bigint not null,
  caminho_storage text not null unique,
  created_at timestamptz not null default now()
);

-- Guarda quais arquivos foram usados em cada spec gerada.
alter table public.producao_specs add column if not exists arquivos_utilizados jsonb;

alter table public.diretorio_pastas enable row level security;
alter table public.diretorio_arquivos enable row level security;

drop policy if exists "anon_diretorio_pastas" on public.diretorio_pastas;
create policy "anon_diretorio_pastas" on public.diretorio_pastas
  for all to anon using (true) with check (true);

drop policy if exists "anon_diretorio_arquivos" on public.diretorio_arquivos;
create policy "anon_diretorio_arquivos" on public.diretorio_arquivos
  for all to anon using (true) with check (true);

-- Bucket privado para os arquivos (o plano gratuito inclui 1 GB de armazenamento).
insert into storage.buckets (id, name, public)
values ('diretorio', 'diretorio', false)
on conflict (id) do nothing;

drop policy if exists "anon_diretorio_objetos" on storage.objects;
create policy "anon_diretorio_objetos" on storage.objects
  for all to anon
  using (bucket_id = 'diretorio')
  with check (bucket_id = 'diretorio');
