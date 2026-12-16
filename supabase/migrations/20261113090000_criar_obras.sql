-- Tarefa 3a: tabela de obras.
-- Rodar uma única vez no SQL Editor do Supabase (depois da migration de clientes).

-- 1) TABELA
-- Os CHECK repetem as regras de lib/obras (validação no servidor). O banco é
-- a última barreira: mesmo gravando direto pela API com a chave pública,
-- dados fora da regra são recusados.
create table public.obras (
  id uuid primary key default gen_random_uuid(),

  -- on delete restrict: o banco impede apagar um cliente que tem obras.
  -- (Hoje nem existe exclusão de cliente; isto protege o futuro.)
  cliente_id uuid not null references public.clientes (id) on delete restrict,

  endereco text not null
    check (char_length(endereco) between 1 and 200 and endereco = btrim(endereco)),

  -- numeric(12,2): valor exato (sem arredondamento de float), até
  -- 9.999.999.999,99, sempre com 2 casas.
  valor_fechado numeric(12, 2) not null check (valor_fechado >= 0),

  -- Mesma lista e ordem de lib/obras/etapas.ts. Toda obra nasce no contramarco.
  etapa_atual text not null default 'contramarco'
    check (etapa_atual in (
      'contramarco', 'medicao', 'planejamento_compras',
      'producao', 'entrega', 'instalacao', 'concluida'
    )),

  -- Tipo date: só o dia, sem hora nem fuso. Todas opcionais.
  data_contramarco date,
  data_medicao date,
  data_inicio_producao date,
  data_entrega date,

  criado_em timestamptz not null default now(),

  -- A entrega não pode ser antes do início da produção. Quando uma das duas
  -- está vazia (null), a comparação dá null e o CHECK deixa passar.
  constraint obras_entrega_depois_da_producao
    check (data_entrega >= data_inicio_producao)
);

-- O Postgres NÃO cria índice automático para chaves estrangeiras. Este índice
-- acelera "obras deste cliente" e a checagem do on delete restrict.
create index obras_cliente_id_idx on public.obras (cliente_id);

-- 2) RLS
-- Ligado e sem políticas = ninguém acessa nada. As políticas do bloco 4
-- liberam só o necessário.
alter table public.obras enable row level security;

-- 3) PERMISSÕES DA TABELA (GRANT)
-- Começamos do zero (sem depender do que o projeto concede sozinho a tabelas
-- novas). O papel anon (quem não está logado) fica sem acesso nenhum.
revoke all on table public.obras from anon, authenticated, public;

-- Menor privilégio, por coluna:
-- - Leitura de todas as colunas.
-- - INSERT só das colunas que o formulário preenche. id, criado_em e
--   etapa_atual vêm dos "default" do banco: toda obra nasce no contramarco.
-- - UPDATE das colunas do formulário MAIS etapa_atual, que será alterada
--   pelas actions "Avançar etapa" e "Corrigir etapa" (Tarefa 3b). O "Salvar"
--   do formulário não envia a etapa (evita que um formulário aberto há mais
--   tempo desfaça um avanço feito pelo outro sócio).
-- - id e criado_em nunca são alterados por ninguém da API.
grant select on public.obras to authenticated;
grant insert (cliente_id, endereco, valor_fechado,
              data_contramarco, data_medicao, data_inicio_producao, data_entrega)
  on public.obras to authenticated;
grant update (cliente_id, endereco, valor_fechado, etapa_atual,
              data_contramarco, data_medicao, data_inicio_producao, data_entrega)
  on public.obras to authenticated;
-- Sem DELETE no MVP: sem grant e sem política, o banco recusa a exclusão.

-- 4) POLÍTICAS DE RLS
-- O GRANT diz QUAIS operações; a política diz EM QUAIS LINHAS. Os dois sócios
-- veem e editam todas as obras, por isso "true" para quem está logado.
-- (Lembrete: o cadastro público precisa continuar desligado no Supabase.)
create policy "logados podem ver obras"
  on public.obras for select
  to authenticated
  using (true);

create policy "logados podem cadastrar obras"
  on public.obras for insert
  to authenticated
  with check (true);

create policy "logados podem editar obras"
  on public.obras for update
  to authenticated
  using (true)
  with check (true);
