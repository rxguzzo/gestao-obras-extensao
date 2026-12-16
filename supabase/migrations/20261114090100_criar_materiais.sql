-- Tarefa 4a: tabela de materiais (vidro, alumínio, acessórios...).
-- Rodar uma única vez no SQL Editor do Supabase, depois da migration de entrega.

-- 1) TABELA
-- Os CHECK repetem as regras de lib/materiais/validacao.ts (o banco é a
-- última barreira, mesmo gravando direto pela API com a chave pública).
create table public.materiais (
  id uuid primary key default gen_random_uuid(),
  nome text not null
    check (char_length(nome) between 1 and 60 and nome = btrim(nome)),
  -- Dias entre fazer o pedido e o material chegar. 0 = pronta entrega.
  prazo_dias integer not null check (prazo_dias between 0 and 365),
  criado_em timestamptz not null default now()
);

-- Nome único SEM diferenciar maiúsculas: "Vidro" e "vidro" são o mesmo
-- material. Um índice único sobre lower(nome) garante isso no banco, mesmo
-- se dois cadastros chegarem ao mesmo tempo. (Acentos continuam diferenciando:
-- "Aluminio" e "Alumínio" seriam nomes diferentes.)
create unique index materiais_nome_unico_idx on public.materiais (lower(nome));

-- 2) RLS
-- Ligado e sem políticas = ninguém acessa nada; o bloco 4 libera o necessário.
alter table public.materiais enable row level security;

-- 3) PERMISSÕES DA TABELA (GRANT)
-- Começamos do zero; anon (quem não está logado) fica sem acesso nenhum.
revoke all on table public.materiais from anon, authenticated, public;

-- Menor privilégio, por coluna: leitura de tudo; escrita só de nome e
-- prazo_dias. id e criado_em são preenchidos apenas pelo banco (default).
grant select on public.materiais to authenticated;
grant insert (nome, prazo_dias) on public.materiais to authenticated;
grant update (nome, prazo_dias) on public.materiais to authenticated;
-- Sem DELETE no MVP: sem grant e sem política, o banco recusa a exclusão.

-- 4) POLÍTICAS DE RLS
-- Os dois sócios veem e editam todos os materiais.
create policy "logados podem ver materiais"
  on public.materiais for select
  to authenticated
  using (true);

create policy "logados podem cadastrar materiais"
  on public.materiais for insert
  to authenticated
  with check (true);

create policy "logados podem editar materiais"
  on public.materiais for update
  to authenticated
  using (true)
  with check (true);

-- 5) DADOS INICIAIS
-- EXEMPLOS, a confirmar com a empresa.
-- Podem ser editados depois pela tela /materiais.
insert into public.materiais (nome, prazo_dias) values
  ('Vidro', 10),
  ('Alumínio', 7),
  ('Acessórios', 3);
