-- Etapa 5 (Financeiro): parcelas a receber de cada obra e valor de cada compra.
-- Rodar uma única vez no SQL Editor do Supabase (depois das migrations
-- anteriores). Ver "Financeiro" nas Regras de negócio do CLAUDE.md.
--
-- Dinheiro: sempre numeric(12,2), nunca float (float não guarda centavos
-- com exatidão). Mesmo tipo e mesmo teto do valor fechado da obra
-- (até 9.999.999.999,99). O app lê como texto (valor::text) e faz as contas
-- em centavos inteiros.

-- 1) VALOR DA COMPRA (opcional)
-- Vazio (null) = "sem valor": as compras que já existem continuam válidas,
-- e o "Lucro sobre o material" avisa quantas compras estão sem valor.
alter table public.compras add column valor numeric(12, 2);
alter table public.compras add constraint compras_valor_positivo
  check (valor is null or valor > 0);
-- Só o valor entra no UPDATE permitido (as outras colunas já têm os seus grants).
grant update (valor) on public.compras to authenticated;

-- 2) TABELA DE PARCELAS
create table public.parcelas (
  id uuid primary key default gen_random_uuid(),

  -- on delete restrict: o banco impede apagar uma obra que tenha parcelas.
  -- (O app nem apaga obras; isto protege o futuro.)
  obra_id uuid not null references public.obras (id) on delete restrict,

  valor numeric(12, 2) not null,
  vencimento date not null,
  -- Recebimento de uma vez (decisão provisória, ver CLAUDE.md): null = a receber.
  recebida_em date,

  criado_em timestamptz not null default now(),

  constraint parcelas_valor_positivo check (valor > 0),
  -- Mesmo período das outras datas do sistema. "Não no futuro" para o
  -- recebimento é conferido só no servidor: um CHECK não pode depender de "hoje".
  constraint parcelas_datas_no_periodo check (
    vencimento between '2020-01-01' and '2100-12-31'
    and (recebida_em is null or recebida_em between '2020-01-01' and '2100-12-31')
  )
);

-- "As parcelas desta obra", em ordem de vencimento. Também acelera a
-- checagem do on delete restrict de obras.
create index parcelas_obra_vencimento_idx on public.parcelas (obra_id, vencimento);

-- 3) RLS
-- Ligado e sem políticas = ninguém acessa nada; o bloco 5 libera o necessário.
alter table public.parcelas enable row level security;

-- 4) PERMISSÕES DA TABELA (GRANT)
-- Começamos do zero; anon (quem não está logado) fica sem acesso nenhum.
revoke all on table public.parcelas from anon, authenticated, public;

-- Menor privilégio, por coluna:
-- - INSERT de obra_id, valor e vencimento: toda parcela nasce "a receber"
--   (id, recebida_em e criado_em vêm dos default do banco).
-- - UPDATE de valor, vencimento e recebida_em: a obra de uma parcela nunca muda.
-- - DELETE: uma parcela lançada por engano pode ser excluída (o app só
--   exclui parcela ainda não recebida).
grant select, delete on public.parcelas to authenticated;
grant insert (obra_id, valor, vencimento) on public.parcelas to authenticated;
grant update (valor, vencimento, recebida_em) on public.parcelas to authenticated;

-- 5) POLÍTICAS DE RLS
-- Os dois sócios veem e editam todas as parcelas (acesso completo, como no
-- resto do sistema).
create policy "logados podem ver parcelas"
  on public.parcelas for select
  to authenticated
  using (true);

create policy "logados podem cadastrar parcelas"
  on public.parcelas for insert
  to authenticated
  with check (true);

create policy "logados podem editar parcelas"
  on public.parcelas for update
  to authenticated
  using (true)
  with check (true);

create policy "logados podem excluir parcelas"
  on public.parcelas for delete
  to authenticated
  using (true);
