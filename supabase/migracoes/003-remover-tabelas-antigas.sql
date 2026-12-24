-- Migração: remove as tabelas que deixaram de ser usadas.
-- ATENÇÃO: apaga de forma definitiva os registros de projeto_documentos (inclusive o texto
-- importado antes) e os vínculos de projeto_ferramentas.
-- Rode somente depois de atualizar o código do app (a versão atual não usa mais estas tabelas).

drop table if exists public.projeto_documentos;
drop table if exists public.projeto_ferramentas;
