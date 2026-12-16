-- Teste das fotos das obras (migration 20261215090000_fotos.sql).
--
-- Rodar no SQL Editor do projeto de DESENVOLVIMENTO (nunca na produção),
-- DEPOIS da migration. Tudo roda dentro de uma transação que termina em
-- ROLLBACK: o cliente, a obra, as fotos e os registros do storage fictícios
-- somem no fim (nenhum arquivo de verdade é criado: só as linhas).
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
  if to_regclass('public.obras_fotos') is null then
    raise exception 'FALHOU: a tabela obras_fotos não existe neste projeto. Rode antes a migration 20261215090000_fotos.sql.';
  end if;
  if not exists (select 1 from storage.buckets where id = 'fotos-obras' and public = false) then
    raise exception 'FALHOU: o bucket fotos-obras não existe ou não é privado.';
  end if;

  select id into uid from auth.users where email = 'demo@example.com';
  if uid is null then
    raise exception 'FALHOU: o usuário demo@example.com não existe neste projeto (rode no DESENVOLVIMENTO).';
  end if;
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

-- Guardamos os ids numa tabela temporária para os blocos seguintes
-- (inclusive o do anon).
create temp table ids_teste (nome text primary key, id uuid) on commit drop;
-- O authenticated grava o id da obra; o anon só lê (bloco 11).
grant select, insert on ids_teste to authenticated;
grant select on ids_teste to anon;

set local role authenticated;

do $$
declare
  cli uuid;
  ob uuid;
  outra uuid;
  f1 uuid := gen_random_uuid();
  f2 uuid := gen_random_uuid();
  f3 uuid := gen_random_uuid();
  n int;
  capa_de uuid;
  ok boolean;
begin
  insert into public.clientes (nome) values ('Cliente Teste Fotos') returning id into cli;
  insert into public.obras (cliente_id, endereco, valor_fechado, data_entrega)
    values (cli, 'Rua Fictícia do Teste, 1', 1000.00, current_date + 60) returning id into ob;
  insert into public.obras (cliente_id, endereco, valor_fechado, data_entrega)
    values (cli, 'Rua Fictícia do Teste, 2', 1000.00, current_date + 60) returning id into outra;
  insert into ids_teste values ('obra', ob);

  -- 1) A primeira foto da obra vira capa sozinha; a segunda, não.
  insert into public.obras_fotos (id, obra_id, etapa, caminho, caminho_miniatura, largura, altura, tamanho_bytes)
    values (f1, ob, 'medicao', ob || '/' || f1 || '.jpg', ob || '/' || f1 || '-mini.jpg', 1600, 1200, 400000);
  insert into public.obras_fotos (id, obra_id, etapa, caminho, caminho_miniatura, largura, altura, tamanho_bytes)
    values (f2, ob, 'producao', ob || '/' || f2 || '.jpg', ob || '/' || f2 || '-mini.jpg', 1200, 1600, 380000);
  select id into capa_de from public.obras_fotos where obra_id = ob and capa;
  if capa_de is distinct from f1 then raise exception 'FALHOU: a primeira foto não virou capa sozinha.'; end if;

  -- 2) Data do registro = hoje em São Paulo; quem enviou = o usuário da sessão.
  select count(*) into n from public.obras_fotos
    where id = f1
      and registrada_em = (now() at time zone 'America/Sao_Paulo')::date
      and enviada_por = auth.uid();
  if n <> 1 then raise exception 'FALHOU: data do registro ou quem enviou não vieram do banco.'; end if;

  -- 3) O insert não escolhe a capa nem a data (sem grant nessas colunas).
  begin
    insert into public.obras_fotos (id, obra_id, etapa, caminho, caminho_miniatura, largura, altura, tamanho_bytes, capa)
      values (f3, ob, 'medicao', ob || '/' || f3 || '.jpg', ob || '/' || f3 || '-mini.jpg', 10, 10, 10, true);
    raise exception 'FALHOU: o insert aceitou a coluna capa.';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.obras_fotos (id, obra_id, etapa, caminho, caminho_miniatura, largura, altura, tamanho_bytes, registrada_em)
      values (f3, ob, 'medicao', ob || '/' || f3 || '.jpg', ob || '/' || f3 || '-mini.jpg', 10, 10, 10, '2020-01-01');
    raise exception 'FALHOU: o insert aceitou a data do registro.';
  exception when insufficient_privilege then null;
  end;

  -- 4) Etapa inválida, caminho fora da pasta da obra e medidas acima do limite: CHECK.
  begin
    insert into public.obras_fotos (id, obra_id, etapa, caminho, caminho_miniatura, largura, altura, tamanho_bytes)
      values (f3, ob, 'pintura', ob || '/' || f3 || '.jpg', ob || '/' || f3 || '-mini.jpg', 10, 10, 10);
    raise exception 'FALHOU: uma etapa inválida foi aceita.';
  exception when check_violation then null;
  end;
  begin
    insert into public.obras_fotos (id, obra_id, etapa, caminho, caminho_miniatura, largura, altura, tamanho_bytes)
      values (f3, ob, 'medicao', outra || '/' || f3 || '.jpg', outra || '/' || f3 || '-mini.jpg', 10, 10, 10);
    raise exception 'FALHOU: um caminho na pasta de OUTRA obra foi aceito.';
  exception when check_violation then null;
  end;
  begin
    insert into public.obras_fotos (id, obra_id, etapa, caminho, caminho_miniatura, largura, altura, tamanho_bytes)
      values (f3, ob, 'medicao', ob || '/' || f3 || '.jpg', ob || '/' || f3 || '-mini.jpg', 4000, 3000, 10);
    raise exception 'FALHOU: uma foto acima de 1.600 px foi aceita.';
  exception when check_violation then null;
  end;

  -- 5) Duas capas na mesma obra: o índice único recusa.
  begin
    update public.obras_fotos set capa = true where id = f2;
    raise exception 'FALHOU: a obra ficou com duas capas.';
  exception when unique_violation then null;
  end;

  -- 6) A função troca a capa numa transação só.
  select public.definir_capa_da_foto(f2) into ok;
  select count(*) into n from public.obras_fotos where obra_id = ob and capa;
  select id into capa_de from public.obras_fotos where obra_id = ob and capa;
  if not ok or n <> 1 or capa_de <> f2 then raise exception 'FALHOU: definir_capa_da_foto não trocou a capa.'; end if;
  -- Foto que não existe: false, sem erro e sem mexer em nada.
  select public.definir_capa_da_foto(gen_random_uuid()) into ok;
  if ok then raise exception 'FALHOU: definir_capa_da_foto aceitou uma foto que não existe.'; end if;

  -- 7) O update só mexe na etapa e na capa.
  update public.obras_fotos set etapa = 'instalacao' where id = f1;
  begin
    update public.obras_fotos set caminho = 'x' where id = f1;
    raise exception 'FALHOU: o update mudou o caminho da foto.';
  exception when insufficient_privilege then null;
  end;

  -- 8) Excluir a capa: a obra fica SEM capa (nenhuma outra é escolhida)...
  delete from public.obras_fotos where id = f2;
  select count(*) into n from public.obras_fotos where obra_id = ob and capa;
  if n <> 0 then raise exception 'FALHOU: ao excluir a capa, outra foto virou capa sozinha.'; end if;
  -- ...até a próxima foto enviada, que vira a capa.
  insert into public.obras_fotos (id, obra_id, etapa, caminho, caminho_miniatura, largura, altura, tamanho_bytes)
    values (f3, ob, 'instalacao', ob || '/' || f3 || '.jpg', ob || '/' || f3 || '-mini.jpg', 1600, 900, 300000);
  select id into capa_de from public.obras_fotos where obra_id = ob and capa;
  if capa_de is distinct from f3 then raise exception 'FALHOU: depois de excluir a capa, a próxima foto enviada não virou capa.'; end if;

  -- 9) Obra com fotos não pode ser apagada.
  begin
    delete from public.obras where id = ob;
    raise exception 'FALHOU: uma obra com fotos foi apagada.';
  exception when foreign_key_violation or insufficient_privilege then null;
  end;

  -- 10) Storage: o logado registra um arquivo na pasta de uma obra...
  insert into storage.objects (bucket_id, name) values ('fotos-obras', ob || '/' || f3 || '.jpg');
  -- ...mas não numa pasta que não é obra.
  begin
    insert into storage.objects (bucket_id, name) values ('fotos-obras', 'qualquer-pasta/x.jpg');
    raise exception 'FALHOU: o storage aceitou um arquivo fora da pasta de uma obra.';
  exception when insufficient_privilege then null;
  end;
end $$;

-- 11) Quem não está logado (anon) não lê nem grava nada.
reset role;
set local role anon;
do $$
declare
  n int;
begin
  begin
    perform 1 from public.obras_fotos limit 1;
    raise exception 'FALHOU: o papel anon conseguiu ler a tabela de fotos.';
  exception when insufficient_privilege then null;
  end;

  begin
    perform public.definir_capa_da_foto(gen_random_uuid());
    raise exception 'FALHOU: o papel anon conseguiu chamar definir_capa_da_foto.';
  exception when insufficient_privilege then null;
  end;

  -- No storage, o anon não enxerga nenhum arquivo do bucket (o RLS esconde)...
  -- (Se o projeto nem der select em storage.objects ao anon, melhor ainda.)
  begin
    select count(*) into n from storage.objects where bucket_id = 'fotos-obras';
    if n <> 0 then raise exception 'FALHOU: o papel anon enxerga arquivos do bucket fotos-obras.'; end if;
  exception when insufficient_privilege then null;
  end;
  -- ...e não consegue enviar.
  begin
    insert into storage.objects (bucket_id, name)
      values ('fotos-obras', (select id from ids_teste where nome = 'obra') || '/anon.jpg');
    raise exception 'FALHOU: o papel anon enviou um arquivo para o bucket fotos-obras.';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;

-- Consulta de apoio (fora do teste): arquivos ÓRFÃOS, que ficaram no
-- storage sem a linha da foto (ex.: o storage falhou depois de a foto ser
-- excluída). Rodar como administrador no SQL Editor; o resultado esperado é
-- nenhuma linha. Para apagar um órfão, use o painel do Storage.
--
-- select o.name, o.created_at
-- from storage.objects o
-- where o.bucket_id = 'fotos-obras'
--   and not exists (
--     select 1 from public.obras_fotos f
--     where o.name in (f.caminho, f.caminho_miniatura)
--   );

rollback;
