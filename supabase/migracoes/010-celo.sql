-- Migração: o agente Cássio passa a se chamar Celo.
-- Rode este arquivo inteiro no SQL Editor do Supabase, depois do 009. Pode ser executado mais de uma vez.
-- Nada é apagado: as tabelas só mudam de nome e mantêm as notas e os ajustes.

do $$
declare
  tabela text;
  indice text;
begin
  foreach tabela in array array['notas', 'ligacoes', 'configuracao'] loop
    if to_regclass('public.cassio_' || tabela) is not null and to_regclass('public.celo_' || tabela) is null then
      execute format('alter table public.%I rename to %I', 'cassio_' || tabela, 'celo_' || tabela);
      execute format(
        'alter policy %I on public.%I rename to %I',
        'anon_cassio_' || tabela, 'celo_' || tabela, 'anon_celo_' || tabela
      );
    end if;
  end loop;

  foreach indice in array array['notas_titulo', 'ligacoes_nota_b'] loop
    if to_regclass('public.idx_celo_' || indice) is null then
      execute format('alter index if exists public.%I rename to %I', 'idx_cassio_' || indice, 'idx_celo_' || indice);
    end if;
  end loop;
end $$;

-- A chamada antiga usava o nome antigo. Se você já tinha escolhido outra, ela continua valendo.
alter table public.celo_configuracao alter column palavra_ativacao set default 'Ok Celo';
update public.celo_configuracao set palavra_ativacao = 'Ok Celo' where palavra_ativacao = 'Ei Cássio';
