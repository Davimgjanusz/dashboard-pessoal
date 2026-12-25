-- Migração: módulo Cássio (segundo cérebro do agente pessoal e preferências dele).
-- Rode este arquivo inteiro no SQL Editor do Supabase. Pode ser executado mais de uma vez.

-- Notas do segundo cérebro: o que o Cássio sabe sobre você, uma por assunto.
create table if not exists public.cassio_notas (
  id bigint generated always as identity primary key,
  area text not null,
  titulo text not null,
  conteudo text not null default '',
  created_at timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- O Cássio encontra uma nota pelo título, então dois títulos iguais confundiriam a memória.
create unique index if not exists idx_cassio_notas_titulo on public.cassio_notas (lower(titulo));

-- Notas relacionadas: as linhas do grafo. Cada par é guardado uma vez, com o menor id em nota_a.
create table if not exists public.cassio_ligacoes (
  nota_a bigint not null references public.cassio_notas (id) on delete cascade,
  nota_b bigint not null references public.cassio_notas (id) on delete cascade,
  primary key (nota_a, nota_b),
  check (nota_a < nota_b)
);

create index if not exists idx_cassio_ligacoes_nota_b on public.cassio_ligacoes (nota_b);

-- Preferências do Cássio. É sempre uma linha só, com id 1.
create table if not exists public.cassio_configuracao (
  id smallint primary key default 1 check (id = 1),
  tratamento text not null default 'chefe',
  personalidade text not null default 'formal',
  cor text not null default 'azul',
  palavra_ativacao text not null default 'Ei Cássio',
  voz text not null default 'masculina',
  modelo text not null default 'gemini-3.5-flash-lite',
  atualizado_em timestamptz not null default now()
);

insert into public.cassio_configuracao (id) values (1)
on conflict (id) do nothing;

alter table public.cassio_notas enable row level security;
alter table public.cassio_ligacoes enable row level security;
alter table public.cassio_configuracao enable row level security;

drop policy if exists "anon_cassio_notas" on public.cassio_notas;
create policy "anon_cassio_notas" on public.cassio_notas
  for all to anon using (true) with check (true);

drop policy if exists "anon_cassio_ligacoes" on public.cassio_ligacoes;
create policy "anon_cassio_ligacoes" on public.cassio_ligacoes
  for all to anon using (true) with check (true);

drop policy if exists "anon_cassio_configuracao" on public.cassio_configuracao;
create policy "anon_cassio_configuracao" on public.cassio_configuracao
  for all to anon using (true) with check (true);
