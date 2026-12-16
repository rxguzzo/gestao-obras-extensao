import { somarDias } from "../compras/datas";
import { diasEntre } from "../obras/datas";
import { centavosDeDecimal, somarCentavos } from "./dinheiro";
import { estadoDaParcela, resumoFinanceiro, somarResumos, type Parcela, type ResumoFinanceiro } from "./parcelas";

// Visão geral do financeiro (página /financeiro; Etapa 5). Função pura: recebe
// as obras já com parcelas e compras (lidas em lote, sem N+1) e o "hoje" de
// São Paulo, e devolve tudo calculado em centavos. Nada é guardado no banco.
//
// Entram TODAS as obras, também as concluídas: o pagamento costuma vir
// depois da entrega, e o saldo continua valendo.

export const DIAS_PROXIMOS_VENCIMENTOS = 30;

export type ObraFinanceira = {
  id: string;
  nomeCliente: string;
  endereco: string;
  valorFechado: string; // decimal em texto ("12500.00")
  parcelas: Parcela[];
  compras: { valor: string | null }[];
};

export type ItemParcela = {
  obraId: string;
  nomeCliente: string;
  endereco: string;
  parcela: Parcela;
  diasDeAtraso: number; // 0 quando ainda não venceu
};

export type VisaoFinanceira = {
  totais: ResumoFinanceiro;
  vencidas: ItemParcela[]; // mais antiga primeiro
  proximas: ItemParcela[]; // de hoje até hoje + 30, mais próxima primeiro
  proximas30: { quantidade: number; total: number };
  saldoPorObra: { obraId: string; nomeCliente: string; endereco: string; resumo: ResumoFinanceiro }[];
};

function compararItens(a: ItemParcela, b: ItemParcela): number {
  if (a.parcela.vencimento !== b.parcela.vencimento) return a.parcela.vencimento < b.parcela.vencimento ? -1 : 1;
  const cliente = a.nomeCliente.localeCompare(b.nomeCliente, "pt-BR");
  if (cliente !== 0) return cliente;
  return a.parcela.id < b.parcela.id ? -1 : a.parcela.id > b.parcela.id ? 1 : 0;
}

export function montarVisaoFinanceira(obras: ObraFinanceira[], hoje: string): VisaoFinanceira {
  const limite = somarDias(hoje, DIAS_PROXIMOS_VENCIMENTOS);
  const vencidas: ItemParcela[] = [];
  const proximas: ItemParcela[] = [];
  const saldoPorObra: VisaoFinanceira["saldoPorObra"] = [];
  const resumos: ResumoFinanceiro[] = [];

  for (const obra of obras) {
    const resumo = resumoFinanceiro({ valorFechado: obra.valorFechado, parcelas: obra.parcelas, compras: obra.compras, hoje });
    resumos.push(resumo);
    if (resumo.saldoAReceber > 0 || resumo.recebidoAMais > 0) {
      saldoPorObra.push({ obraId: obra.id, nomeCliente: obra.nomeCliente, endereco: obra.endereco, resumo });
    }
    for (const parcela of obra.parcelas) {
      const estado = estadoDaParcela(parcela, hoje);
      if (estado === "recebida") continue;
      const item: ItemParcela = {
        obraId: obra.id,
        nomeCliente: obra.nomeCliente,
        endereco: obra.endereco,
        parcela,
        diasDeAtraso: estado === "vencida" ? diasEntre(parcela.vencimento, hoje) : 0,
      };
      if (estado === "vencida") vencidas.push(item);
      else if (parcela.vencimento <= limite) proximas.push(item);
    }
  }

  // Do maior saldo para o menor; as obras com recebido a mais (saldo 0) no
  // fim, da maior diferença para a menor.
  saldoPorObra.sort(
    (a, b) =>
      b.resumo.saldoAReceber - a.resumo.saldoAReceber ||
      b.resumo.recebidoAMais - a.resumo.recebidoAMais ||
      a.nomeCliente.localeCompare(b.nomeCliente, "pt-BR"),
  );

  return {
    totais: somarResumos(resumos),
    vencidas: vencidas.sort(compararItens),
    proximas: proximas.sort(compararItens),
    proximas30: {
      quantidade: proximas.length,
      total: somarCentavos(proximas.map((item) => centavosDeDecimal(item.parcela.valor))),
    },
    saldoPorObra,
  };
}
