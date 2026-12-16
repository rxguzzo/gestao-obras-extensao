-- Etapa 4 (Fotos das obras): bucket PRIVADO no Storage, tabela obras_fotos,
-- RLS, permissões e a função que troca a capa numa transação só.
-- Rodar uma única vez no SQL Editor do Supabase do DESENVOLVIMENTO, depois
-- das migrations anteriores (e, na implantação, na produção, na mesma ordem).
-- Teste: supabase/testes/fotos.sql (com rollback).
-- Plano aprovado: docs/mockups/fotos/PLANO-TECNICO.md.

-- 1) BUCKET PRIVADO
-- public = false: nenhuma foto tem endereço público; o app só mostra as
-- fotos por links assinados que vencem em 10 minutos.
-- Os limites do bucket são a ÚLTIMA barreira (o servidor confere antes):
-- até 3 MB por arquivo e só JPEG (o navegador reduz e converte tudo para
-- JPEG antes de enviar).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos-obras', 'fotos-obras', false, 3145728, array['image/jpeg']);

-- 2) POLÍTICAS DO STORAGE (storage.objects já tem RLS ligado pelo Supabase)
-- Só para authenticated e só neste bucket. anon não tem nenhuma política,
-- então não lista, não baixa, não envia e não apaga nada.
-- Sem UPDATE: arquivo de foto não se altera (apaga e envia de novo).
create policy "logados veem fotos das obras"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'fotos-obras');

-- O caminho é <obra_id>/<foto_id>.jpg: a primeira pasta precisa ser o id
-- de uma obra que existe (nada de pasta solta no bucket).
create policy "logados enviam fotos de obras existentes"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'fotos-obras'
    and exists (
      select 1 from public.obras o
      where o.id::text = (storage.foldername(name))[1]
    )
  );

create policy "logados apagam fotos das obras"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'fotos-obras');

-- 3) TABELA DAS FOTOS
create table public.obras_fotos (
  -- Gerado no servidor: é o mesmo id do nome do arquivo.
  id uuid primary key,

  -- on delete restrict: obra com fotos não pode ser apagada (como nas parcelas).
  obra_id uuid not null references public.obras (id) on delete restrict,

  -- Mesmos ids de lib/obras/etapas.ts (e do CHECK de obras.etapa_atual).
  etapa text not null,

  caminho text not null unique,
  caminho_miniatura text not null unique,
  largura int not null,
  altura int not null,
  tamanho_bytes int not null,

  -- "Data do registro" = o dia do envio em São Paulo. Vem SEMPRE deste
  -- default (não há grant de insert nesta coluna): ninguém escolhe a data.
  registrada_em date not null default ((now() at time zone 'America/Sao_Paulo')::date),

  -- Quem enviou. Default do banco: o usuário da sessão.
  enviada_por uuid references auth.users (id) on delete set null default auth.uid(),

  -- Capa da obra. Também sem grant de insert: o trigger do bloco 5 decide.
  capa boolean not null default false,

  criado_em timestamptz not null default now(),

  constraint obras_fotos_etapa_valida check (
    etapa in ('contramarco', 'medicao', 'planejamento_compras', 'producao', 'entrega', 'instalacao', 'concluida')
  ),
  -- Os arquivos ficam SEMPRE na pasta da própria obra.
  constraint obras_fotos_caminho_da_obra check (
    caminho = obra_id::text || '/' || id::text || '.jpg'
    and caminho_miniatura = obra_id::text || '/' || id::text || '-mini.jpg'
  ),
  -- As medidas da foto já reduzida (lado maior até 1.600 px) e até 3 MB.
  constraint obras_fotos_medidas check (
    largura between 1 and 1600 and altura between 1 and 1600
    and tamanho_bytes between 1 and 3145728
  )
);

-- Uma capa por obra, garantida pelo banco.
create unique index obras_fotos_uma_capa_por_obra on public.obras_fotos (obra_id) where capa;

-- A ordem da galeria: as mais recentes primeiro (no empate, a enviada por último).
create index obras_fotos_obra_ordem_idx on public.obras_fotos (obra_id, registrada_em desc, criado_em desc);

-- 4) RLS E PERMISSÕES
alter table public.obras_fotos enable row level security;

revoke all on table public.obras_fotos from anon, authenticated, public;

-- Menor privilégio, por coluna:
-- - INSERT só dos dados do arquivo (registrada_em, enviada_por, capa e
--   criado_em vêm do banco);
-- - UPDATE só da etapa e da capa (a capa muda pela função do bloco 6);
-- - DELETE: excluir a foto (o app apaga os arquivos logo depois).
grant select, delete on public.obras_fotos to authenticated;
grant insert (id, obra_id, etapa, caminho, caminho_miniatura, largura, altura, tamanho_bytes)
  on public.obras_fotos to authenticated;
grant update (etapa, capa) on public.obras_fotos to authenticated;

-- Os dois sócios veem e editam todas as fotos (acesso completo, como no resto).
create policy "logados podem ver fotos"
  on public.obras_fotos for select
  to authenticated
  using (true);

create policy "logados podem cadastrar fotos"
  on public.obras_fotos for insert
  to authenticated
  with check (true);

create policy "logados podem editar fotos"
  on public.obras_fotos for update
  to authenticated
  using (true)
  with check (true);

create policy "logados podem excluir fotos"
  on public.obras_fotos for delete
  to authenticated
  using (true);

-- 5) A PRIMEIRA FOTO VIRA CAPA (decisão de projeto, 15/12/2026)
-- Quando a obra não tem capa, a foto que chega vira a capa. Isso vale também
-- depois de a capa ser excluída: a obra fica sem capa até a PRÓXIMA foto
-- enviada (nenhuma das que já estão lá é escolhida sozinha).
-- O trava (advisory lock por obra) faz dois envios ao mesmo tempo na mesma
-- obra esperarem um pelo outro, para não nascerem duas capas (o índice
-- único recusaria a segunda).
-- SECURITY INVOKER (o padrão): roda com as permissões de quem enviou, sob o RLS.
create function public.obras_fotos_capa_automatica()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('obras_fotos_capa:' || new.obra_id::text, 0));
  new.capa := not exists (
    select 1 from public.obras_fotos f where f.obra_id = new.obra_id and f.capa
  );
  return new;
end;
$$;

revoke all on function public.obras_fotos_capa_automatica() from public, anon, authenticated;

create trigger obras_fotos_capa_automatica
  before insert on public.obras_fotos
  for each row execute function public.obras_fotos_capa_automatica();

-- 6) DEFINIR A CAPA NUMA TRANSAÇÃO SÓ (decisão de projeto, 15/12/2026)
-- Tira a capa antiga e marca a nova dentro da mesma função: ou as duas
-- mudanças acontecem, ou nenhuma. SECURITY INVOKER: respeita o RLS e os
-- grants de quem chama (precisa do update da coluna capa). search_path vazio:
-- todo nome vai com o schema, e ninguém troca uma tabela por outra.
-- Devolve false se a foto não existe (o app mostra "Foto não encontrada.").
create function public.definir_capa_da_foto(p_foto uuid)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_obra uuid;
begin
  select f.obra_id into v_obra from public.obras_fotos f where f.id = p_foto;
  if v_obra is null then
    return false;
  end if;

  -- O mesmo trava do trigger: uma troca de capa e um envio na mesma obra
  -- não se cruzam.
  perform pg_advisory_xact_lock(hashtextextended('obras_fotos_capa:' || v_obra::text, 0));

  -- Primeiro tira a antiga (o índice único não deixa existirem duas)...
  update public.obras_fotos set capa = false
    where obra_id = v_obra and capa and id <> p_foto;
  -- ...depois marca a nova.
  update public.obras_fotos set capa = true where id = p_foto;
  return true;
end;
$$;

revoke all on function public.definir_capa_da_foto(uuid) from public, anon;
grant execute on function public.definir_capa_da_foto(uuid) to authenticated;
