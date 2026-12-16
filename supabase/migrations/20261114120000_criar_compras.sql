-- Tarefa 4b: compras de material por obra.
-- Rodar uma única vez no SQL Editor do Supabase (depois das migrations de
-- obras e de materiais).

-- 1) TABELA
-- A data de iniciar a compra NÃO é guardada: é calculada na leitura
-- (início da produção da obra − prazo do material). Aqui fica só o AJUSTE
-- manual, quando existir. Assim, se o início da produção ou o prazo
-- mudarem, as compras se atualizam sozinhas (ver CLAUDE.md).
create table public.compras (
  id uuid primary key default gen_random_uuid(),

  -- on delete restrict: o banco impede apagar uma obra ou um material que
  -- tenha compras. (Hoje nem existe exclusão; isto protege o futuro.)
  obra_id uuid not null references public.obras (id) on delete restrict,
  material_id uuid not null references public.materiais (id) on delete restrict,

  data_iniciar_ajustada date, -- opcional: só quando alguém ajustou à mão
  data_chegada_real date,     -- opcional: só depois que o material chegou

  criado_em timestamptz not null default now(),

  -- Um mesmo material só aparece uma vez em cada obra.
  constraint compras_material_unico_por_obra unique (obra_id, material_id)
);

-- Índices. O unique acima já cria um índice que COMEÇA por obra_id, e o
-- Postgres o usa para "as compras desta obra"; um índice só de obra_id
-- seria repetido (e deixaria cada gravação um pouco mais lenta).
-- Para material_id, que é o segundo campo do unique, criamos um próprio:
-- ele acelera a checagem do on delete restrict de materiais.
create index compras_material_id_idx on public.compras (material_id);

-- 2) RLS
-- Ligado e sem políticas = ninguém acessa nada; o bloco 4 libera o necessário.
alter table public.compras enable row level security;

-- 3) PERMISSÕES DA TABELA (GRANT)
-- Começamos do zero; anon (quem não está logado) fica sem acesso nenhum.
revoke all on table public.compras from anon, authenticated, public;

-- Menor privilégio, por coluna:
-- - INSERT só de obra_id e material_id: toda compra nasce sem ajuste e sem
--   chegada (id e criado_em vêm dos default do banco).
-- - UPDATE só das duas datas: a obra e o material de uma compra nunca mudam.
grant select on public.compras to authenticated;
grant insert (obra_id, material_id) on public.compras to authenticated;
grant update (data_iniciar_ajustada, data_chegada_real) on public.compras to authenticated;
-- Sem DELETE no MVP: sem grant e sem política, o banco recusa a exclusão.

-- 4) POLÍTICAS DE RLS
-- Os dois sócios veem e editam todas as compras.
create policy "logados podem ver compras"
  on public.compras for select
  to authenticated
  using (true);

create policy "logados podem cadastrar compras"
  on public.compras for insert
  to authenticated
  with check (true);

create policy "logados podem editar compras"
  on public.compras for update
  to authenticated
  using (true)
  with check (true);
