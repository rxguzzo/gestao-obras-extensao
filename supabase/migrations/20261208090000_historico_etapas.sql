-- Etapa 1, Sessão 2 (Tarefa 3): histórico de etapas das obras.
-- Rodar uma única vez no SQL Editor do Supabase, em cada projeto
-- (desenvolvimento e, na implantação, produção).
--
-- Para quê: é a base dos indicadores da Etapa 2 ("tempo médio de cada
-- etapa"). Precisa ser gravado desde o 1º dia de uso: o que não for gravado
-- agora não dá para reconstruir depois.
--
-- Como: um TRIGGER na tabela obras grava uma linha sempre que a obra nasce
-- ou a coluna etapa_atual muda. O app não precisa lembrar de gravar (nem
-- consegue: ninguém da API tem permissão de escrever nesta tabela). Assim, o
-- histórico vale para o "Avançar", o "Corrigir etapa" e qualquer caminho
-- futuro, e não dá para apagar ou editar o que aconteceu.

-- 1) TABELA
create table public.obras_etapas_historico (
  id bigint generated always as identity primary key,

  -- on delete cascade: o app não apaga obras (sem grant de DELETE). Quem
  -- apaga é só o seed de demonstração (supabase/seed/demo.sql, no SQL
  -- Editor); sem o cascade, ele quebraria.
  obra_id uuid not null references public.obras (id) on delete cascade,

  -- Mesma lista de lib/obras/etapas.ts e do CHECK de obras.etapa_atual.
  -- etapa_anterior é null na criação da obra e no ponto de partida.
  etapa_anterior text
    check (etapa_anterior in (
      'contramarco', 'medicao', 'planejamento_compras',
      'producao', 'entrega', 'instalacao', 'concluida'
    )),
  etapa_nova text not null
    check (etapa_nova in (
      'contramarco', 'medicao', 'planejamento_compras',
      'producao', 'entrega', 'instalacao', 'concluida'
    )),

  -- Momento exato (com hora). Para mostrar o dia, converter para
  -- America/Sao_Paulo, como o criado_em.
  alterado_em timestamptz not null default now(),

  -- Quem mudou: o usuário logado (auth.uid()). Fica null quando a mudança
  -- não veio de um usuário do app (SQL Editor, seed) e se a conta for
  -- apagada um dia (on delete set null: o histórico continua).
  alterado_por uuid references auth.users (id) on delete set null,

  -- criacao: a obra nasceu (etapa_anterior null);
  -- mudanca: a etapa mudou (Avançar ou Corrigir etapa);
  -- inicio_historico: ponto de partida das obras que já existiam quando o
  --   histórico começou. Significa "a partir daqui sabemos": a obra já
  --   estava nessa etapa antes, então o tempo nela NÃO conta para médias.
  origem text not null check (origem in ('criacao', 'mudanca', 'inicio_historico')),

  -- Coerência: só a criação e o ponto de partida não têm etapa anterior, e
  -- uma mudança sempre muda de fato.
  constraint obras_etapas_historico_anterior_coerente
    check ((etapa_anterior is null) = (origem in ('criacao', 'inicio_historico'))),
  constraint obras_etapas_historico_muda_de_fato
    check (etapa_anterior is distinct from etapa_nova)
);

-- "Histórico desta obra, em ordem": o caso de uso dos indicadores.
create index obras_etapas_historico_obra_idx
  on public.obras_etapas_historico (obra_id, alterado_em);

-- 2) FUNÇÃO DO TRIGGER
-- SECURITY DEFINER: roda com os poderes do dono da função (não de quem
-- mudou a obra). É o que deixa o trigger gravar numa tabela em que o
-- usuário logado NÃO tem permissão de escrever.
-- set search_path = '': com SECURITY DEFINER, um search_path aberto deixaria
-- alguém criar um objeto com o mesmo nome em outro esquema e "sequestrar" a
-- função. Vazio, todo nome precisa vir com o esquema (public., auth.).
create function public.registrar_historico_etapa()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.obras_etapas_historico (obra_id, etapa_anterior, etapa_nova, alterado_por, origem)
    values (new.id, null, new.etapa_atual, auth.uid(), 'criacao');
  else
    -- O trigger de UPDATE só dispara quando a etapa mudou (cláusula WHEN
    -- abaixo); a checagem aqui é uma segunda garantia.
    if new.etapa_atual is distinct from old.etapa_atual then
      insert into public.obras_etapas_historico (obra_id, etapa_anterior, etapa_nova, alterado_por, origem)
      values (new.id, old.etapa_atual, new.etapa_atual, auth.uid(), 'mudanca');
    end if;
  end if;
  -- AFTER trigger: o valor de retorno é ignorado.
  return null;
end;
$$;

-- Ninguém da API chama a função diretamente (quem dispara é o banco).
-- "public" na lista: sem ele, anon e authenticated herdariam por PUBLIC.
revoke execute on function public.registrar_historico_etapa() from public, anon, authenticated;

-- 3) TRIGGERS
-- AFTER: só grava o histórico se a mudança da obra passou por todos os
-- CHECK (se a gravação da obra falhar, a linha do histórico some junto,
-- porque está na mesma transação).
create trigger obras_registrar_criacao
  after insert on public.obras
  for each row
  execute function public.registrar_historico_etapa();

-- "update of etapa_atual" + WHEN: salvar a obra sem mudar a etapa (o
-- "Salvar" do formulário nem envia a etapa) não grava nada; e mandar a
-- MESMA etapa também não.
create trigger obras_registrar_mudanca_de_etapa
  after update of etapa_atual on public.obras
  for each row
  when (old.etapa_atual is distinct from new.etapa_atual)
  execute function public.registrar_historico_etapa();

-- 4) RLS E PERMISSÕES
-- Ligado; os usuários logados só LEEM. Ninguém da API insere, altera ou
-- apaga: sem grant e sem política para isso, o banco recusa.
alter table public.obras_etapas_historico enable row level security;

revoke all on table public.obras_etapas_historico from anon, authenticated, public;
grant select on public.obras_etapas_historico to authenticated;

create policy "logados podem ver o histórico de etapas"
  on public.obras_etapas_historico for select
  to authenticated
  using (true);

-- 5) PONTO DE PARTIDA DAS OBRAS QUE JÁ EXISTEM
-- Uma linha por obra, com a etapa em que ela está agora. No projeto de
-- PRODUÇÃO o banco começa vazio, então lá isto não grava nada: todas as
-- obras terão a linha "criacao" desde o primeiro dia.
insert into public.obras_etapas_historico (obra_id, etapa_anterior, etapa_nova, alterado_por, origem)
select id, null, etapa_atual, null, 'inicio_historico'
from public.obras;

-- Para conferir depois de rodar:
--   select origem, count(*) from public.obras_etapas_historico group by origem;
--   (inicio_historico = número de obras; nenhuma outra origem ainda)
--   select has_function_privilege('authenticated', 'public.registrar_historico_etapa()', 'execute');  -- false
-- E rodar o teste: supabase/testes/historico_etapas.sql
