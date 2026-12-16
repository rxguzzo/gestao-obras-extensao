-- Teste do financeiro (migrations 20261208150000_financeiro.sql e
-- 20261208160000_parcelas_excluir_so_nao_recebida.sql).
--
-- Rodar no SQL Editor do projeto de DESENVOLVIMENTO (nunca na produção),
-- DEPOIS das duas migrations. Tudo roda dentro de uma transação que termina
-- em ROLLBACK: o cliente, a obra e as parcelas fictícios somem no fim.
--
-- Resultado:
-- - passou: "Success. No rows returned" (nenhum erro);
-- - falhou: um erro começando com "FALHOU:", dizendo o que quebrou.
--
-- Roda como um usuário logado de verdade (papel authenticated, com o id do
-- demo@example.com), para testar as permissões e o RLS, e não como o
-- administrador do SQL Editor (que passa por cima do RLS).

begin;

do $$
declare
  uid uuid;
begin
  if to_regclass('public.parcelas') is null then
    raise exception 'FALHOU: a tabela parcelas não existe neste projeto. Rode antes a migration 20261208150000_financeiro.sql.';
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'parcelas'
      and policyname = 'logados podem excluir parcelas nao recebidas'
  ) then
    raise exception 'FALHOU: falta a policy de exclusão só de parcela não recebida. Rode a migration 20261208160000_parcelas_excluir_so_nao_recebida.sql.';
  end if;

  select id into uid from auth.users where email = 'demo@example.com';
  if uid is null then
    raise exception 'FALHOU: o usuário demo@example.com não existe neste projeto (rode no DESENVOLVIMENTO).';
  end if;
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

set local role authenticated;

do $$
declare
  cli uuid;
  ob uuid;
  recebida uuid;
  aberta uuid;
  n int;
begin
  insert into public.clientes (nome) values ('Cliente Teste Financeiro') returning id into cli;
  insert into public.obras (cliente_id, endereco, valor_fechado, data_entrega)
    values (cli, 'Rua Fictícia do Teste, 1', 1000.00, current_date + 60)
    returning id into ob;

  -- 1) O logado cadastra parcelas (sem recebida_em no insert: o recebimento
  --    é só pelo update).
  insert into public.parcelas (obra_id, valor, vencimento)
    values (ob, 600.00, current_date) returning id into recebida;
  insert into public.parcelas (obra_id, valor, vencimento)
    values (ob, 400.00, current_date + 30) returning id into aberta;

  begin
    insert into public.parcelas (obra_id, valor, vencimento, recebida_em)
      values (ob, 1.00, current_date, current_date);
    raise exception 'FALHOU: o insert aceitou recebida_em (só o update deveria gravar o recebimento).';
  exception when insufficient_privilege then null;
  end;

  -- 2) Valor zero ou negativo é recusado pelo CHECK.
  begin
    insert into public.parcelas (obra_id, valor, vencimento) values (ob, 0, current_date);
    raise exception 'FALHOU: uma parcela de valor zero foi aceita.';
  exception when check_violation then null;
  end;

  -- 3) Marca a primeira como recebida.
  update public.parcelas set recebida_em = current_date where id = recebida;

  -- 4) Excluir a RECEBIDA não apaga nada (o RLS esconde a linha do delete).
  delete from public.parcelas where id = recebida;
  select count(*) into n from public.parcelas where id = recebida;
  if n <> 1 then raise exception 'FALHOU: uma parcela recebida foi excluída.'; end if;

  -- 5) Excluir a NÃO recebida funciona.
  delete from public.parcelas where id = aberta;
  select count(*) into n from public.parcelas where id = aberta;
  if n <> 0 then raise exception 'FALHOU: a parcela não recebida não foi excluída.'; end if;

  -- 6) Desfeito o recebimento, a exclusão passa a funcionar.
  update public.parcelas set recebida_em = null where id = recebida;
  delete from public.parcelas where id = recebida;
  select count(*) into n from public.parcelas where id = recebida;
  if n <> 0 then raise exception 'FALHOU: depois de desfazer o recebimento, a parcela não foi excluída.'; end if;

end $$;

-- 7) Quem não está logado (anon) não lê nem grava parcelas.
reset role;
set local role anon;
do $$
begin
  perform 1 from public.parcelas limit 1;
  raise exception 'FALHOU: o papel anon conseguiu ler as parcelas.';
exception when insufficient_privilege then null;
end $$;

reset role;
rollback;
