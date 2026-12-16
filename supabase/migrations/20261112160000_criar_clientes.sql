-- Tarefa 2: tabela de clientes.
-- Rodar uma única vez no SQL Editor do Supabase.

-- 1) TABELA
-- Os CHECK repetem as regras de lib/clientes/validacao.ts. O servidor já
-- valida tudo, mas o banco é a última barreira: mesmo que alguém grave direto
-- pela API com a chave pública, dados fora da regra são recusados.
create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  nome text not null
    check (char_length(nome) between 1 and 120 and nome = btrim(nome)),
  -- Só dígitos, com DDD: 10 (fixo) ou 11 (celular). Vazio é null.
  telefone text
    check (telefone ~ '^[0-9]{10,11}$'),
  -- Vazio é null, por isso o mínimo é 1 quando existir.
  observacoes text
    check (char_length(observacoes) between 1 and 1000),
  criado_em timestamptz not null default now()
);

-- 2) RLS (Row Level Security)
-- Com o RLS ligado e sem nenhuma política, ninguém lê nem grava nada. Cada
-- permissão precisa ser liberada explicitamente pelas políticas do bloco 4.
alter table public.clientes enable row level security;

-- 3) PERMISSÕES DA TABELA (GRANT)
-- Começamos do zero: retiramos tudo de todos os papéis, sem depender do que o
-- projeto concede (ou não) sozinho a tabelas novas. O papel "anon" (quem não
-- está logado) fica sem acesso nenhum.
revoke all on table public.clientes from anon, authenticated, public;

-- Menor privilégio: quem está logado pode LER todas as colunas, mas só pode
-- ESCREVER nome, telefone e observacoes. O id e o criado_em são preenchidos
-- apenas pelo banco (pelos "default" acima); sem grant nessas colunas, um
-- insert ou update que tente escolher o id ou mudar a data de cadastro é
-- recusado pelo próprio Postgres.
grant select on public.clientes to authenticated;
grant insert (nome, telefone, observacoes) on public.clientes to authenticated;
grant update (nome, telefone, observacoes) on public.clientes to authenticated;
-- Sem DELETE no MVP: não há grant nem política de delete, então o banco
-- recusa qualquer tentativa de excluir um cliente.

-- 4) POLÍTICAS DE RLS
-- O GRANT diz QUAIS operações o papel pode tentar; a política diz EM QUAIS
-- LINHAS. Os dois sócios veem e editam todos os clientes (não existe "dono"
-- de um cliente), por isso as condições são "true" para quem está logado.
-- Atenção: "authenticated" = qualquer usuário que consiga logar neste
-- projeto. Por isso o cadastro público precisa ficar DESLIGADO no Supabase.
create policy "logados podem ver clientes"
  on public.clientes for select
  to authenticated
  using (true);

create policy "logados podem cadastrar clientes"
  on public.clientes for insert
  to authenticated
  with check (true);

-- using = quais linhas podem ser alteradas; with check = como a linha pode
-- ficar depois da alteração.
create policy "logados podem editar clientes"
  on public.clientes for update
  to authenticated
  using (true)
  with check (true);
