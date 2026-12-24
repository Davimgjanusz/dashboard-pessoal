-- Migração: modelo usado em cada spec + modelos reutilizáveis de intuito.
-- Rode este arquivo inteiro no SQL Editor do Supabase. Pode ser executado mais de uma vez.

-- Modelo do Gemini usado em cada geração (specs antigas ficam sem valor).
alter table public.producao_specs add column if not exists modelo text;

create table if not exists public.intuito_modelos (
  id bigint generated always as identity primary key,
  nome text not null,
  texto text not null,
  created_at timestamptz not null default now()
);

alter table public.intuito_modelos enable row level security;

drop policy if exists "anon_intuito_modelos" on public.intuito_modelos;
create policy "anon_intuito_modelos" on public.intuito_modelos
  for all to anon using (true) with check (true);
