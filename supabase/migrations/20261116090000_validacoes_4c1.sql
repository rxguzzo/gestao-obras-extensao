-- Tarefa 4c-1: pedido da compra e validações novas no banco.
-- Rodar uma única vez no SQL Editor do Supabase.
--
-- O banco repete as regras que o servidor já confere (lib/...). Se algum
-- dado antigo estiver fora das regras, o comando correspondente falha e a
-- migration inteira é desfeita (nada muda). Por isso, ANTES de rodar:

-- =========================================================================
-- 0) CONSULTAS DE CONFERÊNCIA (rodar antes; todas devem devolver 0 linhas)
-- =========================================================================
--
-- a) Obras com valor zero (a regra nova exige valor > 0):
--   select id from public.obras where valor_fechado <= 0;
--
-- b) Obras com datas fora de ordem (contramarco ≤ medição ≤ início ≤ entrega):
--   select id from public.obras
--   where data_medicao < data_contramarco
--      or data_inicio_producao < data_contramarco
--      or data_inicio_producao < data_medicao
--      or data_entrega < data_contramarco
--      or data_entrega < data_medicao
--      or data_entrega < data_inicio_producao;
--
-- c) Obras com datas fora de 2020–2100:
--   select id from public.obras
--   where data_contramarco not between '2020-01-01' and '2100-12-31'
--      or data_medicao not between '2020-01-01' and '2100-12-31'
--      or data_inicio_producao not between '2020-01-01' and '2100-12-31'
--      or data_entrega not between '2020-01-01' and '2100-12-31';
--
-- d) Compras com datas fora de 2020–2100:
--   select id from public.compras
--   where data_iniciar_ajustada not between '2020-01-01' and '2100-12-31'
--      or data_chegada_real not between '2020-01-01' and '2100-12-31';
--
-- e) Compras com chegada registrada (a coluna data_pedido nasce vazia, e a
--    regra nova exige pedido para ter chegada; desfaça a chegada pelo app):
--   select id from public.compras where data_chegada_real is not null;
--
-- f) Telefones fora da regra nova (DDD 11–99; celular com 9 depois do DDD):
--   select id from public.clientes
--   where telefone is not null
--     and telefone !~ '^(1[1-9]|[2-9][0-9])(9[0-9]{8}|[0-9]{8})$';
--
-- g) Nomes e endereços com quebra de linha ou outro caractere de controle:
--   select 'cliente' as tabela, id from public.clientes where nome ~ '[[:cntrl:]]'
--   union all select 'obra', id from public.obras where endereco ~ '[[:cntrl:]]'
--   union all select 'material', id from public.materiais where nome ~ '[[:cntrl:]]';

-- =========================================================================
-- 1) COMPRAS: data do pedido
-- =========================================================================
-- O pedido é o passo entre "iniciar a compra" e "o material chegou".
-- Opcional: só existe depois que alguém clicou em "Pedido feito".
alter table public.compras add column data_pedido date;

-- Menor privilégio: quem está logado pode gravar a nova coluna (pedido
-- feito, corrigir, desfazer). As outras permissões não mudam.
grant update (data_pedido) on public.compras to authenticated;

-- A chegada só existe depois do pedido, e não pode ser antes dele.
-- (null passa: compra sem chegada não tem o que conferir.)
alter table public.compras add constraint compras_chegada_depois_do_pedido
  check (data_chegada_real is null or (data_pedido is not null and data_chegada_real >= data_pedido));

-- "Pedido e chegada não podem ser no futuro" NÃO vira CHECK: um CHECK não
-- pode depender de "hoje" (ele valeria só no dia em que a linha foi gravada).
-- Essa regra fica só no servidor (lib/compras/validacao.ts).

-- Datas das compras entre 2020 e 2100 (quase certo erro de digitação fora disso).
alter table public.compras add constraint compras_datas_no_periodo
  check (
    (data_iniciar_ajustada is null or data_iniciar_ajustada between '2020-01-01' and '2100-12-31')
    and (data_pedido is null or data_pedido between '2020-01-01' and '2100-12-31')
    and (data_chegada_real is null or data_chegada_real between '2020-01-01' and '2100-12-31')
  );

-- =========================================================================
-- 2) OBRAS: valor, ordem e período das datas, endereço de uma linha
-- =========================================================================
-- Valor fechado maior que zero (antes: >= 0). O CHECK antigo foi criado
-- junto com a coluna, sem nome; o Postgres o chamou de
-- "obras_valor_fechado_check".
alter table public.obras drop constraint if exists obras_valor_fechado_check;
alter table public.obras add constraint obras_valor_fechado_check check (valor_fechado > 0);

-- Ordem das datas: contramarco ≤ medição ≤ início da produção ≤ entrega.
-- Comparamos todos os pares (6 comparações) porque qualquer data pode estar
-- vazia: com null, a comparação dá null e o CHECK deixa passar. Assim,
-- "contramarco e entrega preenchidos, o resto vazio" também é conferido.
-- Substitui o CHECK antigo, que só comparava entrega com início da produção.
alter table public.obras drop constraint if exists obras_entrega_depois_da_producao;
alter table public.obras add constraint obras_datas_em_ordem
  check (
    data_contramarco <= data_medicao
    and data_contramarco <= data_inicio_producao
    and data_contramarco <= data_entrega
    and data_medicao <= data_inicio_producao
    and data_medicao <= data_entrega
    and data_inicio_producao <= data_entrega
  );

-- Datas da obra entre 2020 e 2100.
alter table public.obras add constraint obras_datas_no_periodo
  check (
    (data_contramarco is null or data_contramarco between '2020-01-01' and '2100-12-31')
    and (data_medicao is null or data_medicao between '2020-01-01' and '2100-12-31')
    and (data_inicio_producao is null or data_inicio_producao between '2020-01-01' and '2100-12-31')
    and data_entrega between '2020-01-01' and '2100-12-31'
  );

-- Endereço é campo de uma linha: sem quebra de linha nem outro caractere de
-- controle ([[:cntrl:]] = os "invisíveis", como \n e \t).
alter table public.obras add constraint obras_endereco_uma_linha
  check (endereco !~ '[[:cntrl:]]');

-- =========================================================================
-- 3) CLIENTES: telefone e nome de uma linha
-- =========================================================================
-- Telefone: DDD de 11 a 99; celular (11 dígitos) sempre com 9 depois do DDD;
-- fixo (10 dígitos) sem regra para o primeiro número. O CHECK antigo
-- (10 ou 11 dígitos) foi criado sem nome: "clientes_telefone_check".
alter table public.clientes drop constraint if exists clientes_telefone_check;
alter table public.clientes add constraint clientes_telefone_check
  check (telefone ~ '^(1[1-9]|[2-9][0-9])(9[0-9]{8}|[0-9]{8})$');

-- Nome do cliente: uma linha. (As observações continuam aceitando quebra
-- de linha: são um texto livre, digitado num campo de várias linhas.)
alter table public.clientes add constraint clientes_nome_uma_linha
  check (nome !~ '[[:cntrl:]]');

-- =========================================================================
-- 4) MATERIAIS: nome de uma linha
-- =========================================================================
alter table public.materiais add constraint materiais_nome_uma_linha
  check (nome !~ '[[:cntrl:]]');
