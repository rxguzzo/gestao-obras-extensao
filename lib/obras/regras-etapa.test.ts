import { describe, expect, it } from "vitest";
import {
  MENSAGEM_CONCLUIDA,
  MENSAGEM_PEDIDO_ANTES_DO_PLANEJAMENTO,
  pedidoLiberado,
  podeAlterarCompra,
  podeAvancar,
  podeIrPara,
  verificarCoerencia,
  type CompraParaRegras,
  type ObraParaRegras,
} from "./regras-etapa";

const HOJE = "2026-11-17";

// Obra com todas as datas no passado e tudo pronto: cada teste muda só o que interessa.
const base: ObraParaRegras = {
  etapa: "contramarco",
  dataContramarco: "2026-11-01",
  dataMedicao: "2026-11-05",
  dataInicioProducao: "2026-11-10",
  dataEntrega: "2026-11-15",
};
const chegou: CompraParaRegras[] = [{ nomeMaterial: "Vidro", chegada: "2026-11-08" }];

describe("podeAvancar: Contramarco → Medição", () => {
  it("contramarco no passado → pode", () => {
    expect(podeAvancar(base, [], HOJE)).toEqual({ ok: true, faltando: [] });
  });

  it("contramarco hoje → pode", () => {
    expect(podeAvancar({ ...base, dataContramarco: HOJE }, [], HOJE).ok).toBe(true);
  });

  it("sem data do contramarco → falta a data", () => {
    expect(podeAvancar({ ...base, dataContramarco: null }, [], HOJE)).toEqual({
      ok: false,
      faltando: ["Data do contramarco"],
    });
  });

  it("contramarco no futuro → ainda não aconteceu", () => {
    expect(podeAvancar({ ...base, dataContramarco: "2026-11-20" }, [], HOJE)).toEqual({
      ok: false,
      faltando: ["O contramarco ainda não aconteceu (está marcado para 20/11)."],
    });
  });
});

describe("podeAvancar: Medição → Planejamento e compras", () => {
  const obra = { ...base, etapa: "medicao" as const };

  it("tudo certo → pode", () => {
    expect(podeAvancar(obra, [], HOJE).ok).toBe(true);
  });

  it("sem medição, sem início e sem entrega → lista as três", () => {
    const r = podeAvancar({ ...obra, dataMedicao: null, dataInicioProducao: null, dataEntrega: null }, [], HOJE);
    expect(r).toEqual({
      ok: false,
      faltando: ["Data da medição", "Data de início da produção", "Data de entrega"],
    });
  });

  it("medição no futuro → ainda não aconteceu", () => {
    expect(podeAvancar({ ...obra, dataMedicao: "2026-11-25" }, [], HOJE).faltando).toEqual([
      "A medição ainda não aconteceu (está marcada para 25/11).",
    ]);
  });
});

describe("podeAvancar: Planejamento e compras → Produção", () => {
  const obra = { ...base, etapa: "planejamento_compras" as const };

  it("compras chegaram e a produção já começou → pode", () => {
    expect(podeAvancar(obra, chegou, HOJE).ok).toBe(true);
  });

  it("sem nenhuma compra → falta", () => {
    expect(podeAvancar(obra, [], HOJE).faltando).toEqual(["Nenhuma compra cadastrada"]);
  });

  // O nome do material é livre: sem artigo ("do"/"da"), para não errar o gênero.
  it("compras sem chegada → uma linha por material", () => {
    const compras = [
      { nomeMaterial: "Vidro", chegada: null },
      { nomeMaterial: "Alumínio", chegada: "2026-11-08" },
      { nomeMaterial: "Acessórios", chegada: null },
    ];
    expect(podeAvancar(obra, compras, HOJE).faltando).toEqual(["Chegada: Vidro", "Chegada: Acessórios"]);
  });

  // 4c-3: a produção pode começar antes do planejado (o realizado é gravado
  // como hoje no avanço; o planejado não muda).
  it("produção planejada para depois de hoje → pode (adiantar é permitido)", () => {
    expect(podeAvancar({ ...obra, dataInicioProducao: "2026-11-30", dataEntrega: "2026-12-10" }, chegou, HOJE)).toEqual({
      ok: true,
      faltando: [],
    });
  });

  it("sem data de início da produção → falta a data", () => {
    expect(podeAvancar({ ...obra, dataInicioProducao: null }, chegou, HOJE).faltando).toEqual([
      "Data de início da produção",
    ]);
  });
});

describe("podeAvancar: Produção → Entrega", () => {
  const obra = { ...base, etapa: "producao" as const };

  it("produção já começou → pode", () => {
    expect(podeAvancar(obra, [], HOJE).ok).toBe(true);
  });

  it("início planejado no futuro → pode (a produção já começou de fato)", () => {
    expect(podeAvancar({ ...obra, dataInicioProducao: "2026-11-30", dataEntrega: "2026-12-10" }, [], HOJE).ok).toBe(true);
  });
});

describe("podeAvancar: Entrega → Instalação", () => {
  const obra = { ...base, etapa: "entrega" as const };

  it("entrega já passou → pode", () => {
    expect(podeAvancar(obra, [], HOJE).ok).toBe(true);
  });

  it("entrega do contrato no futuro → pode (entregar antes do prazo)", () => {
    expect(podeAvancar({ ...obra, dataEntrega: "2026-12-10" }, [], HOJE).ok).toBe(true);
  });
});

describe("podeAvancar: Instalação → Concluída e depois", () => {
  it("instalação → concluída não exige nada (nem datas)", () => {
    const obra: ObraParaRegras = {
      etapa: "instalacao",
      dataContramarco: null,
      dataMedicao: null,
      dataInicioProducao: null,
      dataEntrega: null,
    };
    expect(podeAvancar(obra, [], HOJE)).toEqual({ ok: true, faltando: [] });
  });

  it("concluída não avança", () => {
    expect(podeAvancar({ ...base, etapa: "concluida" }, [], HOJE)).toEqual({
      ok: false,
      faltando: ["Esta obra já está concluída."],
    });
  });
});

describe("podeIrPara (Corrigir etapa para frente)", () => {
  it("para trás é sempre livre", () => {
    expect(podeIrPara({ ...base, etapa: "entrega", dataContramarco: null }, [], HOJE, "contramarco")).toEqual({
      ok: true,
    });
  });

  it("para a mesma etapa → ok (quem recusa é a action, com outra mensagem)", () => {
    expect(podeIrPara(base, [], HOJE, "contramarco")).toEqual({ ok: true });
  });

  it("para frente com tudo cumprido → ok", () => {
    expect(podeIrPara(base, chegou, HOJE, "entrega")).toEqual({ ok: true });
  });

  // Não pode pular: para chegar em Entrega, precisa cumprir cada etapa no caminho.
  it("para frente, parando na primeira etapa bloqueada", () => {
    expect(podeIrPara(base, [], HOJE, "entrega")).toEqual({
      ok: false,
      etapaBloqueada: "producao",
      faltando: ["Nenhuma compra cadastrada"],
    });
  });
});

describe("verificarCoerencia (depois de avançar)", () => {
  const SUFIXO = "Para mudar isso, volte a etapa pelo Corrigir etapa.";
  const datas = {
    dataContramarco: "2026-11-01",
    dataMedicao: "2026-11-05",
    dataInicioProducao: "2026-11-10",
    dataEntrega: "2026-11-15",
  };

  it("em Contramarco não há exigência (pode apagar e pôr no futuro)", () => {
    expect(verificarCoerencia("contramarco", { ...datas, dataContramarco: null }, HOJE)).toEqual({});
  });

  it("depois do contramarco: data vazia → erro", () => {
    expect(verificarCoerencia("medicao", { ...datas, dataContramarco: null }, HOJE)).toEqual({
      dataContramarco: `O contramarco já aconteceu: a data não pode ficar vazia. ${SUFIXO}`,
    });
  });

  it("depois do contramarco: data no futuro → erro", () => {
    expect(verificarCoerencia("medicao", { ...datas, dataContramarco: "2026-11-18" }, HOJE)).toEqual({
      dataContramarco: `O contramarco já aconteceu: a data não pode ficar no futuro. ${SUFIXO}`,
    });
  });

  it("em Medição, a medição ainda pode mudar livremente", () => {
    expect(verificarCoerencia("medicao", { ...datas, dataMedicao: null }, HOJE)).toEqual({});
  });

  it("depois da medição: data no futuro → erro", () => {
    expect(verificarCoerencia("planejamento_compras", { ...datas, dataMedicao: "2026-11-25" }, HOJE)).toEqual({
      dataMedicao: `A medição já aconteceu: a data não pode ficar no futuro. ${SUFIXO}`,
    });
  });

  it("em Planejamento: início e entrega não podem ficar vazios", () => {
    expect(
      verificarCoerencia("planejamento_compras", { ...datas, dataInicioProducao: null, dataEntrega: null }, HOJE),
    ).toEqual({
      dataInicioProducao: `A obra já está em planejamento: a data não pode ficar vazia. ${SUFIXO}`,
      dataEntrega: `A obra já está em planejamento: a data não pode ficar vazia. ${SUFIXO}`,
    });
  });

  it("em Planejamento, o início da produção pode ir para o futuro", () => {
    expect(verificarCoerencia("planejamento_compras", { ...datas, dataInicioProducao: "2026-11-30" }, HOJE)).toEqual({});
  });
});

describe("podeAlterarCompra", () => {
  it("obra concluída → nada pode, menos o valor da compra", () => {
    expect(podeAlterarCompra("concluida", "adicionar")).toBe(MENSAGEM_CONCLUIDA);
    expect(podeAlterarCompra("concluida", "chegada")).toBe(MENSAGEM_CONCLUIDA);
    expect(podeAlterarCompra("concluida", "desfazerPedido")).toBe(MENSAGEM_CONCLUIDA);
  });

  it("valor da compra (Etapa 5): pode em qualquer etapa, também com a obra concluída", () => {
    expect(podeAlterarCompra("concluida", "valor")).toBeNull();
    expect(podeAlterarCompra("contramarco", "valor")).toBeNull();
    expect(podeAlterarCompra("producao", "valor")).toBeNull();
    expect(podeAlterarCompra("instalacao", "valor")).toBeNull();
  });

  it("em Produção: desfazer pedido ou chegada → recusado", () => {
    const esperado =
      "Obra já em produção: não dá para desfazer o pedido nem a chegada. Para mudar isso, volte a etapa pelo Corrigir etapa.";
    expect(podeAlterarCompra("producao", "desfazerPedido")).toBe(esperado);
    expect(podeAlterarCompra("instalacao", "desfazerChegada")).toBe(esperado);
  });

  it("em Produção: adicionar, pedido e chegada continuam permitidos", () => {
    expect(podeAlterarCompra("producao", "adicionar")).toBeNull();
    expect(podeAlterarCompra("producao", "chegada")).toBeNull();
  });

  it("antes da Produção: desfazer é permitido", () => {
    expect(podeAlterarCompra("planejamento_compras", "desfazerChegada")).toBeNull();
  });

  // Tarefa 6b: o pedido só a partir de Planejamento e compras.
  it.each(["contramarco", "medicao"] as const)("em %s: fazer ou corrigir o pedido → recusado", (etapa) => {
    expect(podeAlterarCompra(etapa, "pedido")).toBe(MENSAGEM_PEDIDO_ANTES_DO_PLANEJAMENTO);
    expect(podeAlterarCompra(etapa, "corrigirPedido")).toBe(MENSAGEM_PEDIDO_ANTES_DO_PLANEJAMENTO);
    expect(MENSAGEM_PEDIDO_ANTES_DO_PLANEJAMENTO).toBe(
      "O pedido só pode ser feito a partir de Planejamento e compras.",
    );
  });

  it("antes do Planejamento: cadastrar, ajustar a data e mexer em compra que JÁ tem pedido continuam permitidos", () => {
    expect(podeAlterarCompra("contramarco", "adicionar")).toBeNull();
    expect(podeAlterarCompra("medicao", "ajustar")).toBeNull();
    expect(podeAlterarCompra("medicao", "voltarAoCalculo")).toBeNull();
    // Dados antigos (pedido feito antes da regra): nada é apagado ou travado.
    expect(podeAlterarCompra("medicao", "desfazerPedido")).toBeNull();
    expect(podeAlterarCompra("medicao", "chegada")).toBeNull();
    expect(podeAlterarCompra("medicao", "desfazerChegada")).toBeNull();
  });

  it("de Planejamento e compras em diante: pedido e correção permitidos", () => {
    expect(podeAlterarCompra("planejamento_compras", "pedido")).toBeNull();
    expect(podeAlterarCompra("producao", "corrigirPedido")).toBeNull();
  });
});

describe("pedidoLiberado", () => {
  it("só a partir de Planejamento e compras (e não na obra concluída)", () => {
    expect(pedidoLiberado("contramarco")).toBe(false);
    expect(pedidoLiberado("medicao")).toBe(false);
    expect(pedidoLiberado("planejamento_compras")).toBe(true);
    expect(pedidoLiberado("instalacao")).toBe(true);
    expect(pedidoLiberado("concluida")).toBe(false);
  });
});
