-- Tarefa 4c-3: separar o PLANEJADO do REALIZADO.
-- Rodar uma única vez no SQL Editor do Supabase.
--
-- data_inicio_producao e data_entrega continuam sendo o planejado (a entrega
-- é o contrato e nunca muda por causa de um adiantamento). As colunas novas
-- guardam o que aconteceu de fato; o app as grava no avanço de etapa (hoje
-- em São Paulo) e elas podem ser corrigidas no formulário da obra.

-- =========================================================================
-- 0) CONSULTAS DE CONFERÊNCIA (rodadas antes, em 17/11/2026)
-- =========================================================================
--
-- a) As colunas ainda não existem (resultado: 0 linhas):
--   select column_name from information_schema.columns
--   where table_schema = 'public' and table_name = 'obras'
--     and column_name in ('data_inicio_producao_real', 'data_entrega_real');
--
-- b) Obras que o passo 2 vai preencher (resultado: 2 obras de teste, uma em
--    Produção e uma em Instalação):
--   select id, etapa_atual, data_medicao, data_inicio_producao, data_entrega
--   from public.obras
--   where etapa_atual in ('producao', 'entrega', 'instalacao', 'concluida');
--
-- c) Obras que quebrariam um CHECK depois do preenchimento (resultado: 0).

-- =========================================================================
-- 1) COLUNAS NOVAS
-- =========================================================================
alter table public.obras add column data_inicio_producao_real date;
alter table public.obras add column data_entrega_real date;

-- Menor privilégio: só update, e só nestas colunas. Não precisa de insert:
-- toda obra nasce em Contramarco, sem nada realizado.
grant update (data_inicio_producao_real, data_entrega_real) on public.obras to authenticated;

-- =========================================================================
-- 2) PREENCHIMENTO DAS OBRAS QUE JÁ PASSARAM DA ETAPA (SÓ DADOS DE TESTE)
-- =========================================================================
-- Sem isto, o CHECK de coerência do passo 3 falharia nas obras que já estão
-- em Produção ou depois. Regra: realizado = planejado, limitado a hoje.
--
-- ATENÇÃO: isto só vale para os dados FICTÍCIOS de agora. Com dados reais,
-- "realizado = planejado" inventaria um fato (ver CLAUDE.md).
--
-- "Hoje" é o dia em São Paulo, e não current_date (que no Supabase é UTC:
-- depois das 21h no Brasil, já seria o dia seguinte).
update public.obras
set data_inicio_producao_real =
      least(coalesce(data_inicio_producao, (now() at time zone 'America/Sao_Paulo')::date),
            (now() at time zone 'America/Sao_Paulo')::date)
where etapa_atual in ('producao', 'entrega', 'instalacao', 'concluida');

update public.obras
set data_entrega_real =
      least(coalesce(data_entrega, (now() at time zone 'America/Sao_Paulo')::date),
            (now() at time zone 'America/Sao_Paulo')::date)
where etapa_atual in ('instalacao', 'concluida');

-- =========================================================================
-- 3) REGRAS NO BANCO (CHECK)
-- =========================================================================
-- "Não pode ser no futuro" NÃO vira CHECK: um CHECK não pode depender de
-- "hoje" (só o servidor confere).

-- Mesmo período das outras datas.
alter table public.obras add constraint obras_datas_realizadas_periodo
  check (
    (data_inicio_producao_real is null or data_inicio_producao_real between '2020-01-01' and '2100-12-31')
    and (data_entrega_real is null or data_entrega_real between '2020-01-01' and '2100-12-31')
  );

-- Ordem: medição ≤ início realizado ≤ entrega realizada. Com uma das datas
-- vazia (null), a comparação dá null e o CHECK deixa passar.
alter table public.obras add constraint obras_datas_realizadas_ordem
  check (
    data_inicio_producao_real >= data_medicao
    and data_entrega_real >= data_inicio_producao_real
  );

-- Coerência com a etapa: o início realizado existe SE E SOMENTE SE a obra
-- está em Produção ou depois; a entrega realizada, em Instalação ou depois.
-- Assim é impossível, por exemplo, uma obra em Instalação sem a data em que
-- foi entregue, ou uma obra de volta ao Planejamento com produção "realizada".
-- (O "=" entre dois booleanos é o "se e somente se".)
alter table public.obras add constraint obras_realizado_coerente_com_etapa
  check (
    (data_inicio_producao_real is not null)
      = (etapa_atual in ('producao', 'entrega', 'instalacao', 'concluida'))
    and (data_entrega_real is not null)
      = (etapa_atual in ('instalacao', 'concluida'))
  );

-- =========================================================================
-- 4) CONFERÊNCIA DEPOIS DE RODAR
-- =========================================================================
--   select id, etapa_atual, data_inicio_producao, data_inicio_producao_real,
--          data_entrega, data_entrega_real
--   from public.obras
--   where etapa_atual in ('producao', 'entrega', 'instalacao', 'concluida');
