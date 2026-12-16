-- Dados de DEMONSTRAÇÃO do Gestão de Obras (NÃO é migration).
-- Rodar à mão no SQL Editor do Supabase, no dia da demonstração.
--
-- ATENÇÃO: apaga TODAS as parcelas, compras, obras e clientes e os materiais que não
-- sejam Vidro, Alumínio e Acessórios antes de inserir. Só use enquanto o
-- banco tiver apenas dados fictícios.
--
-- Todas as datas são relativas a "hoje" em São Paulo (America/Sao_Paulo),
-- então o script pode ser rodado em qualquer dia e o Início sempre mostra
-- a mesma situação. Respeita os CHECKs das migrations e as regras do
-- CLAUDE.md que só o servidor confere (pedido e chegada nunca no futuro,
-- pedido só de Planejamento e compras em diante, compras chegadas antes da
-- Produção, datas realizadas nunca no futuro).

begin;

-- Um bloco DO (PL/pgSQL) permite declarar variáveis: o "hoje" e os ids
-- gerados em cada insert (returning ... into).
do $$
declare
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  vidro uuid;
  aluminio uuid;
  acessorios uuid;
  cliente uuid;
  obra uuid;
begin
  -- Ordem por causa das chaves estrangeiras: parcelas e compras → obras → clientes.
  delete from public.parcelas;
  delete from public.compras;
  delete from public.obras;
  delete from public.clientes;

  -- Materiais de teste (sem compras agora, depois do delete acima) saem;
  -- ficam só os três da demonstração.
  delete from public.materiais where lower(nome) not in ('vidro', 'alumínio', 'acessórios');

  -- Materiais da demonstração, sem duplicar: o índice único é lower(nome),
  -- então o "on conflict" usa a mesma expressão. Se já existirem, o prazo
  -- volta ao valor usado nas contas abaixo.
  insert into public.materiais (nome, prazo_dias) values
    ('Vidro', 10),
    ('Alumínio', 7),
    ('Acessórios', 3)
  on conflict ((lower(nome))) do update set prazo_dias = excluded.prazo_dias;

  select id into vidro from public.materiais where lower(nome) = 'vidro';
  select id into aluminio from public.materiais where lower(nome) = 'alumínio';
  select id into acessorios from public.materiais where lower(nome) = 'acessórios';

  -- Data de iniciar de cada compra = início da produção − prazo (Vidro 10,
  -- Alumínio 7, Acessórios 3). Nenhuma compra tem data ajustada.
  -- Financeiro (Etapa 5): valores de compra fictícios (algumas compras sem
  -- valor, para o "N compras sem valor") e parcelas que somam o valor
  -- fechado, menos no Edifício Solar (aviso de soma diferente).
  -- "Cadastrada em" (criado_em): uma semana antes do contramarco, às 10h.

  -- 1. Carlos Teixeira: Produção; entrega do contrato há 5 dias → ATRASADA.
  insert into public.clientes (nome, telefone) values ('Carlos Teixeira', '11991234501')
    returning id into cliente;
  insert into public.obras (cliente_id, endereco, valor_fechado, etapa_atual,
      data_contramarco, data_medicao, data_inicio_producao, data_entrega,
      data_inicio_producao_real, data_entrega_real, criado_em)
    values (cliente, 'Rua Pedro de Toledo, 18 - Vila Nova', 64800.00, 'producao',
      hoje - 45, hoje - 35, hoje - 20, hoje - 5,
      hoje - 20, null, (hoje - 52 + time '10:00') at time zone 'America/Sao_Paulo')
    returning id into obra;
  insert into public.compras (obra_id, material_id, data_pedido, data_chegada_real, valor) values
    (obra, vidro,      hoje - 30, hoje - 21, 14200.00),
    (obra, aluminio,   hoje - 27, hoje - 21, 18600.00),
    (obra, acessorios, hoje - 23, hoje - 21, 3150.00);
  -- Parcelas: sinal e 2ª recebidos; a última venceu há 5 dias (vencida).
  insert into public.parcelas (obra_id, valor, vencimento, recebida_em) values
    (obra, 32400.00, hoje - 45, hoje - 45),
    (obra, 19440.00, hoje - 20, hoje - 18),
    (obra, 12960.00, hoje - 5,  null);

  -- 2. Paula Nogueira: Planejamento; Vidro pedido há 12 dias (chegada
  --    prevista há 2 dias → atrasada); Alumínio chegou; Acessórios sem
  --    pedido com iniciar = hoje (início da produção em hoje + 3).
  insert into public.clientes (nome, telefone) values ('Paula Nogueira', '11992345602')
    returning id into cliente;
  insert into public.obras (cliente_id, endereco, valor_fechado, etapa_atual,
      data_contramarco, data_medicao, data_inicio_producao, data_entrega, criado_em)
    values (cliente, 'Rua das Palmeiras, 220 - Jardim das Flores', 32400.00, 'planejamento_compras',
      hoje - 25, hoje - 15, hoje + 3, hoje + 25,
      (hoje - 32 + time '10:00') at time zone 'America/Sao_Paulo')
    returning id into obra;
  insert into public.compras (obra_id, material_id, data_pedido, data_chegada_real, valor) values
    (obra, vidro,      hoje - 12, null,     null),
    (obra, aluminio,   hoje - 8,  hoje - 1, 9800.00),
    (obra, acessorios, null,      null,     null);
  insert into public.parcelas (obra_id, valor, vencimento, recebida_em) values
    (obra, 16200.00, hoje - 25, hoje - 25),
    (obra, 16200.00, hoje + 25, null);

  -- 3. Marina Costa: Planejamento; Alumínio sem pedido com iniciar há 2 dias
  --    (pedido esquecido); Vidro pedido há 8 dias (a caminho, chegada
  --    prevista em hoje + 2, antes do início da produção em hoje + 5).
  insert into public.clientes (nome, telefone) values ('Marina Costa', '11993456703')
    returning id into cliente;
  insert into public.obras (cliente_id, endereco, valor_fechado, etapa_atual,
      data_contramarco, data_medicao, data_inicio_producao, data_entrega, criado_em)
    values (cliente, 'Av. Conceição, 1480 - Vila Esperança', 48900.00, 'planejamento_compras',
      hoje - 30, hoje - 20, hoje + 5, hoje + 30,
      (hoje - 37 + time '10:00') at time zone 'America/Sao_Paulo')
    returning id into obra;
  insert into public.compras (obra_id, material_id, data_pedido, data_chegada_real, valor) values
    (obra, aluminio, null,     null, null),
    (obra, vidro,    hoje - 8, null, 12100.00);
  -- A 2ª parcela vence hoje.
  insert into public.parcelas (obra_id, valor, vencimento, recebida_em) values
    (obra, 24450.00, hoje - 30, hoje - 30),
    (obra, 24450.00, hoje,      null);

  -- 4. João Ribeiro: Medição; medição = hoje; compras sem pedido
  --    (Aguardando medição: o pedido só a partir de Planejamento e compras).
  insert into public.clientes (nome, telefone) values ('João Ribeiro', '11994567804')
    returning id into cliente;
  insert into public.obras (cliente_id, endereco, valor_fechado, etapa_atual,
      data_contramarco, data_medicao, data_inicio_producao, data_entrega, criado_em)
    values (cliente, 'Rua Tiradentes, 712 - Centro', 21300.00, 'medicao',
      hoje - 6, hoje, hoje + 20, hoje + 40,
      (hoje - 13 + time '10:00') at time zone 'America/Sao_Paulo')
    returning id into obra;
  insert into public.compras (obra_id, material_id) values
    (obra, vidro),
    (obra, aluminio),
    (obra, acessorios);
  insert into public.parcelas (obra_id, valor, vencimento, recebida_em) values
    (obra, 10650.00, hoje - 6,  hoje - 6),
    (obra, 10650.00, hoje + 40, null);

  -- 5. Ana Lúcia Prado: Contramarco = hoje; sem compras.
  insert into public.clientes (nome, telefone) values ('Ana Lúcia Prado', '11995678905')
    returning id into cliente;
  insert into public.obras (cliente_id, endereco, valor_fechado, etapa_atual,
      data_contramarco, data_medicao, data_inicio_producao, data_entrega, criado_em)
    values (cliente, 'Rua XV de Novembro, 90 - Jardim Primavera', 18750.00, 'contramarco',
      hoje, hoje + 7, hoje + 25, hoje + 50,
      (hoje - 7 + time '10:00') at time zone 'America/Sao_Paulo')
    returning id into obra;
  -- O sinal vence em hoje + 3 (aparece em "Próximas datas").
  insert into public.parcelas (obra_id, valor, vencimento, recebida_em) values
    (obra, 9375.00, hoje + 3,  null),
    (obra, 9375.00, hoje + 50, null);

  -- 6. Paulo Mendes: Planejamento; tudo chegou; produção em hoje + 2.
  insert into public.clientes (nome, telefone) values ('Paulo Mendes', '11996789006')
    returning id into cliente;
  insert into public.obras (cliente_id, endereco, valor_fechado, etapa_atual,
      data_contramarco, data_medicao, data_inicio_producao, data_entrega, criado_em)
    values (cliente, 'Rua Bahia, 44 - Jardim dos Ipês', 87500.00, 'planejamento_compras',
      hoje - 30, hoje - 18, hoje + 2, hoje + 20,
      (hoje - 37 + time '10:00') at time zone 'America/Sao_Paulo')
    returning id into obra;
  insert into public.compras (obra_id, material_id, data_pedido, data_chegada_real, valor) values
    (obra, vidro,      hoje - 9, hoje - 1, 21000.00),
    (obra, aluminio,   hoje - 6, hoje - 2, 26500.00),
    (obra, acessorios, hoje - 2, hoje - 1, 4200.00);
  insert into public.parcelas (obra_id, valor, vencimento, recebida_em) values
    (obra, 35000.00, hoje - 30, hoje - 30),
    (obra, 35000.00, hoje + 2,  null),
    (obra, 17500.00, hoje + 20, null);

  -- 7. Clínica Bem Viver: Instalação; entregue há 3 dias, contrato em
  --    hoje + 4 → ENTREGUE NO PRAZO (7 dias antes).
  insert into public.clientes (nome, telefone) values ('Clínica Bem Viver', '11997890107')
    returning id into cliente;
  insert into public.obras (cliente_id, endereco, valor_fechado, etapa_atual,
      data_contramarco, data_medicao, data_inicio_producao, data_entrega,
      data_inicio_producao_real, data_entrega_real, criado_em)
    values (cliente, 'Av. Brasil, 2300 - Parque Industrial', 126400.00, 'instalacao',
      hoje - 50, hoje - 40, hoje - 20, hoje + 4,
      hoje - 18, hoje - 3, (hoje - 57 + time '10:00') at time zone 'America/Sao_Paulo')
    returning id into obra;
  insert into public.compras (obra_id, material_id, data_pedido, data_chegada_real, valor) values
    (obra, vidro,      hoje - 30, hoje - 21, 30000.00),
    (obra, aluminio,   hoje - 27, hoje - 21, 38000.00),
    (obra, acessorios, hoje - 23, hoje - 21, 6400.00);
  -- Obra já entregue com a última parcela vencida há 3 dias.
  insert into public.parcelas (obra_id, valor, vencimento, recebida_em) values
    (obra, 63200.00, hoje - 50, hoje - 50),
    (obra, 63200.00, hoje - 3,  null);

  -- 8. Edifício Solar: Concluída; entregue há 20 dias, contrato há 15.
  insert into public.clientes (nome, telefone) values ('Edifício Solar', '11998901208')
    returning id into cliente;
  insert into public.obras (cliente_id, endereco, valor_fechado, etapa_atual,
      data_contramarco, data_medicao, data_inicio_producao, data_entrega,
      data_inicio_producao_real, data_entrega_real, criado_em)
    values (cliente, 'Rua Ipê Roxo, 35 - Vila Aurora', 129900.00, 'concluida',
      hoje - 80, hoje - 70, hoje - 45, hoje - 15,
      hoje - 45, hoje - 20, (hoje - 87 + time '10:00') at time zone 'America/Sao_Paulo')
    returning id into obra;
  insert into public.compras (obra_id, material_id, data_pedido, data_chegada_real, valor) values
    (obra, vidro,      hoje - 55, hoje - 46, 31000.00),
    (obra, aluminio,   hoje - 52, hoje - 46, 40500.00),
    (obra, acessorios, hoje - 48, hoje - 46, 7300.00);
  -- Parcelas somam R$ 124.950,00 e o valor fechado é R$ 129.900,00: a
  -- ficha avisa a diferença (R$ 4.950,00 sem parcela).
  insert into public.parcelas (obra_id, valor, vencimento, recebida_em) values
    (obra, 64950.00, hoje - 80, hoje - 80),
    (obra, 60000.00, hoje - 20, hoje - 20);
end
$$;

commit;

-- O QUE O INÍCIO DEVE MOSTRAR (no dia em que o script foi rodado)
--
-- Cards: Obras em andamento 7 (3 no prazo) · Atrasadas 1 (1 com entrega
-- vencida) · Em risco 2 · Pedidos para hoje 2 (1 esquecido).
--
-- O que fazer hoje (8 itens)
--   Ficou para trás (4):
--     - Parcela vencida: R$ 12.960,00 (venceu hoje − 5) · Carlos Teixeira
--     - Parcela vencida: R$ 63.200,00 (venceu hoje − 3) · Clínica Bem Viver
--       (obra entregue: as parcelas aparecem mesmo assim)
--     - Chegada atrasada: Vidro (prevista hoje − 2) · Paula Nogueira
--     - Pedido esquecido: Alumínio (era hoje − 2) · Marina Costa
--   Hoje (4):
--     - Medição técnica · João Ribeiro
--     - Contramarco · Ana Lúcia Prado
--     - Fazer pedido: Acessórios · Paula Nogueira
--     - Receber parcela: R$ 24.450,00 · Marina Costa
-- Obras atrasadas (1): Carlos Teixeira · "Entrega atrasada (contrato: hoje − 5)"
-- Próximas datas: hoje + 2 Início da produção e Receber parcela R$ 35.000,00
--   (Paulo Mendes) · hoje + 3 Início da produção (Paula Nogueira) e Receber
--   parcela R$ 9.375,00 (Ana Lúcia Prado) · hoje + 5 Início da produção
--   (Marina Costa) · hoje + 7 Medição técnica (Ana Lúcia Prado)
-- Não aparecem: as etapas e compras da Clínica Bem Viver (entregue) e do
--   Edifício Solar (concluída), o Vidro de Marina Costa (a caminho: chegada
--   prevista em hoje + 2, antes do início da produção em hoje + 5) e as
--   compras de João Ribeiro (Aguardando medição).

-- CONFERÊNCIA 1: obras com etapa e datas (dias em relação a hoje).
with h as (select (now() at time zone 'America/Sao_Paulo')::date as hoje)
select c.nome as cliente,
       o.etapa_atual as etapa,
       o.valor_fechado as valor,
       o.data_contramarco - h.hoje as contramarco,
       o.data_medicao - h.hoje as medicao,
       o.data_inicio_producao - h.hoje as inicio_planejado,
       o.data_inicio_producao_real - h.hoje as inicio_real,
       o.data_entrega - h.hoje as entrega_contrato,
       o.data_entrega_real - h.hoje as entrega_real
from public.obras o
join public.clientes c on c.id = o.cliente_id
cross join h
order by o.data_entrega;

-- CONFERÊNCIA 2: compras de cada obra, em dias em relação a hoje: data de
-- iniciar (calculada), pedido, chegada prevista (pedido + prazo), chegada
-- real e se a chegada (real ou prevista) passa do início da produção: deve
-- ser false em todas as compras com pedido (vazio nas sem pedido); ex.:
-- Vidro de Marina Costa = +2, início da produção = +5.
with h as (select (now() at time zone 'America/Sao_Paulo')::date as hoje)
select c.nome as cliente,
       m.nome as material,
       coalesce(co.data_iniciar_ajustada, o.data_inicio_producao - m.prazo_dias) - h.hoje as iniciar,
       co.data_pedido - h.hoje as pedido,
       co.data_pedido + m.prazo_dias - h.hoje as chegada_prevista,
       co.data_chegada_real - h.hoje as chegada,
       o.data_inicio_producao - h.hoje as inicio_producao,
       coalesce(co.data_chegada_real, co.data_pedido + m.prazo_dias) > o.data_inicio_producao as chega_depois_do_inicio
from public.compras co
join public.obras o on o.id = co.obra_id
join public.clientes c on c.id = o.cliente_id
join public.materiais m on m.id = co.material_id
cross join h
order by c.nome, m.nome;
