-- Teste do histórico de etapas (migration 20261208090000_historico_etapas.sql).
--
-- Rodar no SQL Editor do projeto de DESENVOLVIMENTO (nunca na produção),
-- DEPOIS da migration. Tudo roda dentro de uma transação que termina em
-- ROLLBACK: o cliente e a obra fictícios somem no fim, nada fica gravado.
--
-- Resultado:
-- - passou: "Success. No rows returned" (nenhum erro);
-- - falhou: um erro começando com "FALHOU:", dizendo o que quebrou.
--
-- Roda como um usuário logado de verdade (papel authenticated, com o id do
-- demo@example.com), para testar também as permissões, e não como o
-- administrador do SQL Editor (que passa por cima do RLS).

begin;

-- 0) Prepara a "sessão" do usuário de teste (como o PostgREST faz numa
--    requisição do app: o auth.uid() lê o "sub" destas claims).
do $$
declare
  uid uuid;
begin
  -- Sem a migration, o bloco de testes abaixo nem compila ("type ... does
  -- not exist"); este aviso diz o que fazer.
  if to_regclass('public.obras_etapas_historico') is null then
    raise exception 'FALHOU: a tabela obras_etapas_historico não existe neste projeto. Rode antes a migration 20261208090000_historico_etapas.sql (e confira se ela terminou sem erro).';
  end if;

  select id into uid from auth.users where email = 'demo@example.com';
  if uid is null then
    raise exception 'FALHOU: o usuário demo@example.com não existe neste projeto (rode no DESENVOLVIMENTO).';
  end if;
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  perform set_config('teste.uid', uid::text, true);
end $$;

set local role authenticated;

do $$
declare
  uid uuid := current_setting('teste.uid')::uuid;
  cli uuid;
  ob uuid;
  n int;
  ultima public.obras_etapas_historico;
begin
  -- 1) Obra nova → exatamente 1 linha "criacao", em Contramarco, por este usuário.
  insert into public.clientes (nome) values ('Cliente Teste Histórico') returning id into cli;
  insert into public.obras (cliente_id, endereco, valor_fechado, data_entrega)
    values (cli, 'Rua Fictícia do Teste, 1', 1000.00, current_date + 60)
    returning id into ob;

  select count(*) into n from public.obras_etapas_historico where obra_id = ob;
  if n <> 1 then raise exception 'FALHOU: criar a obra gerou % linhas (esperado 1).', n; end if;

  select * into ultima from public.obras_etapas_historico where obra_id = ob;
  if ultima.origem <> 'criacao' or ultima.etapa_anterior is not null or ultima.etapa_nova <> 'contramarco' then
    raise exception 'FALHOU: linha da criação errada (origem %, de % para %).',
      ultima.origem, ultima.etapa_anterior, ultima.etapa_nova;
  end if;
  if ultima.alterado_por is distinct from uid then
    raise exception 'FALHOU: a criação não registrou quem criou.';
  end if;

  -- 2) Mudar a etapa → exatamente +1 linha, com de/para e quem mudou.
  update public.obras set etapa_atual = 'medicao' where id = ob;

  select count(*) into n from public.obras_etapas_historico where obra_id = ob;
  if n <> 2 then raise exception 'FALHOU: mudar a etapa deixou % linhas (esperado 2).', n; end if;

  select * into ultima from public.obras_etapas_historico
    where obra_id = ob order by id desc limit 1;
  if ultima.origem <> 'mudanca' or ultima.etapa_anterior <> 'contramarco' or ultima.etapa_nova <> 'medicao' then
    raise exception 'FALHOU: linha da mudança errada (origem %, de % para %).',
      ultima.origem, ultima.etapa_anterior, ultima.etapa_nova;
  end if;
  if ultima.alterado_por is distinct from uid then
    raise exception 'FALHOU: a mudança não registrou quem mudou.';
  end if;

  -- 3) Salvar a obra SEM mudar a etapa → nenhuma linha nova.
  update public.obras set endereco = 'Rua Fictícia do Teste, 2' where id = ob;
  select count(*) into n from public.obras_etapas_historico where obra_id = ob;
  if n <> 2 then raise exception 'FALHOU: salvar sem mudar a etapa gerou linha (% no total).', n; end if;

  -- 4) Gravar a MESMA etapa de novo → nenhuma linha nova.
  update public.obras set etapa_atual = 'medicao' where id = ob;
  select count(*) into n from public.obras_etapas_historico where obra_id = ob;
  if n <> 2 then raise exception 'FALHOU: repetir a mesma etapa gerou linha (% no total).', n; end if;

  -- 5) Corrigir para trás também é registrado.
  update public.obras set etapa_atual = 'contramarco' where id = ob;
  select count(*) into n from public.obras_etapas_historico where obra_id = ob;
  if n <> 3 then raise exception 'FALHOU: corrigir a etapa para trás deixou % linhas (esperado 3).', n; end if;

  -- 6) Ninguém do app grava, altera ou apaga o histórico.
  begin
    insert into public.obras_etapas_historico (obra_id, etapa_anterior, etapa_nova, origem)
      values (ob, 'contramarco', 'concluida', 'mudanca');
    raise exception 'FALHOU: um usuário logado conseguiu INSERIR no histórico.';
  exception when insufficient_privilege then null;
  end;

  begin
    update public.obras_etapas_historico set etapa_nova = 'concluida' where obra_id = ob;
    raise exception 'FALHOU: um usuário logado conseguiu ALTERAR o histórico.';
  exception when insufficient_privilege then null;
  end;

  begin
    delete from public.obras_etapas_historico where obra_id = ob;
    raise exception 'FALHOU: um usuário logado conseguiu APAGAR o histórico.';
  exception when insufficient_privilege then null;
  end;

  -- 7) Mas consegue LER.
  select count(*) into n from public.obras_etapas_historico where obra_id = ob;
  if n <> 3 then raise exception 'FALHOU: o usuário logado não conseguiu ler o histórico.'; end if;
end $$;

-- 8) Quem não está logado (anon) não lê nada.
reset role;
set local role anon;
do $$
begin
  perform 1 from public.obras_etapas_historico limit 1;
  raise exception 'FALHOU: o papel anon conseguiu ler o histórico.';
exception when insufficient_privilege then null;
end $$;

reset role;
rollback;
