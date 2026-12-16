-- Tarefa 4a: a data de entrega da obra passa a ser obrigatória.
-- Rodar uma única vez no SQL Editor do Supabase.
--
-- Por quê? A entrega é o compromisso do contrato, e toda obra entra no
-- sistema com o orçamento já fechado (ver "Regras de negócio" no CLAUDE.md).
-- O servidor já exige a data; aqui o banco passa a exigir também.

-- ANTES DE RODAR: confira se alguma obra está sem entrega. Se esta consulta
-- devolver linhas, preencha a entrega dessas obras pela tela de edição.
--
--   select id, endereco from public.obras where data_entrega is null;
--
-- Se rodar com alguma obra ainda sem entrega, o comando abaixo falha e o
-- banco não muda nada (não há risco de estragar dados).

alter table public.obras alter column data_entrega set not null;

-- O CHECK "obras_entrega_depois_da_producao" (entrega >= início da produção,
-- quando as duas existem) continua valendo como antes.
