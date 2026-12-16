// Datas das compras (ver "Regras de negócio" no CLAUDE.md).
//
// A data de iniciar a compra NÃO é guardada no banco: é calculada na leitura.
// Data efetiva = a ajustada manualmente, se existir; senão, o início da
// produção da obra menos o prazo do material. Assim, se o início da produção
// ou o prazo mudarem, as compras se atualizam sozinhas.

const MS_POR_DIA = 24 * 60 * 60 * 1000;

// Subtrai dias de uma data "aaaa-mm-dd".
//
// Por que Date.UTC? Precisamos do calendário (quantos dias tem cada mês,
// anos bissextos) e o Date já sabe isso. Usando SÓ funções UTC (Date.UTC e
// getUTC...), o fuso do computador nunca entra na conta: em UTC não existe
// horário de verão, então todo dia tem exatamente 24 horas. O que NÃO
// fazemos é new Date("aaaa-mm-dd") com getDate() local, que no Brasil pode
// voltar um dia.
function subtrairDias(data: string, dias: number): string {
  return somarDias(data, -dias);
}

// Soma dias (ou subtrai, com número negativo). Mesma ideia explicada acima:
// só funções UTC, para o fuso do computador nunca entrar na conta.
export function somarDias(data: string, dias: number): string {
  const [ano, mes, dia] = data.split("-").map(Number);
  const instante = Date.UTC(ano, mes - 1, dia) + dias * MS_POR_DIA; // mês no Date começa em 0
  const resultado = new Date(instante);
  const aaaa = String(resultado.getUTCFullYear()).padStart(4, "0");
  const mm = String(resultado.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(resultado.getUTCDate()).padStart(2, "0");
  return `${aaaa}-${mm}-${dd}`;
}

// Dia em que o material deveria chegar: pedido + prazo do material.
export function chegadaPrevista(pedido: string | null, prazoDias: number): string | null {
  return pedido ? somarDias(pedido, prazoDias) : null;
}

export function calcularDataIniciar(
  inicioProducao: string | null,
  prazoDias: number,
  ajustada: string | null,
): string | null {
  if (ajustada) return ajustada; // o ajuste manual sempre vence
  if (!inicioProducao) return null; // sem início da produção, não há como calcular
  return subtrairDias(inicioProducao, prazoDias);
}

// Ordem da seção COMPRAS: a data de iniciar mais próxima primeiro; compras
// sem data por último; empate pelo nome do material (A–Z, em português).
// Devolve uma lista nova (não altera a original).
export function ordenarCompras<T extends { nomeMaterial: string; dataIniciar: string | null }>(compras: T[]): T[] {
  return [...compras].sort((a, b) => {
    if (a.dataIniciar !== b.dataIniciar) {
      if (a.dataIniciar === null) return 1;
      if (b.dataIniciar === null) return -1;
      // "aaaa-mm-dd" em ordem alfabética = ordem das datas.
      return a.dataIniciar < b.dataIniciar ? -1 : 1;
    }
    return a.nomeMaterial.localeCompare(b.nomeMaterial, "pt-BR");
  });
}

// Aviso (não bloqueia): "O material chegaria depois do início da produção."
// É uma PREVISÃO, então:
// - se o material já chegou, não avisa (não há mais o que prever);
// - com pedido, a previsão é pedido + prazo (a mesma chegadaPrevista da
//   ficha e do cronograma): o pedido feito vence a data ajustada;
// - sem pedido, a previsão é a data ajustada + prazo;
// - sem pedido e sem ajuste, o cálculo automático faz chegar exatamente no
//   início, então não avisa; sem início da produção, não há com o que comparar.
// No próprio dia do início não é atraso: só avisa se a previsão for DEPOIS.
export function chegariaDepoisDoInicio(compra: {
  ajustada: string | null;
  pedido: string | null;
  chegada: string | null;
  prazoDias: number;
  inicio: string | null; // início da produção PLANEJADO
}): boolean {
  const { ajustada, pedido, chegada, prazoDias, inicio } = compra;
  if (!inicio || chegada) return false;
  const prevista = chegadaPrevista(pedido, prazoDias) ?? (ajustada ? somarDias(ajustada, prazoDias) : null);
  return prevista !== null && prevista > inicio;
}
