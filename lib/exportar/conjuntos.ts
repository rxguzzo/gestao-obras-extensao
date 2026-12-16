// O que vai em cada planilha da exportação (/exportar): colunas e linhas,
// já com os textos da tela (etapa, situação e estado em português, telefone
// formatado, datas dd/mm/aaaa, valores com vírgula decimal). Funções PURAS:
// os dados vêm lidos do banco e "hoje" vem de fora (o dia em São Paulo).
// Import relativo porque o Vitest não conhece o atalho "@/".

import { formatarTelefone } from "../clientes/telefone";
import type { CompraNaObra } from "../compras/dados";
import { ROTULO_ESTADO, estadoDaCompra } from "../compras/estado";
import { ROTULO_PARCELA, estadoDaParcela, ordenarParcelas, type Parcela } from "../financeiro/parcelas";
import { formatarData } from "../obras/datas";
import { rotuloEtapa } from "../obras/etapas";
import type { Obra } from "../obras/dados";
import { situacaoDaObra, textoDaSituacao } from "../obras/situacao";
import { decimalCsv, type Celula, type Coluna } from "./csv";

export const CONJUNTOS = ["clientes", "obras", "compras", "parcelas", "materiais"] as const;
export type Conjunto = (typeof CONJUNTOS)[number];

export function ehConjunto(valor: string): valor is Conjunto {
  return (CONJUNTOS as readonly string[]).includes(valor);
}

export type Planilha = { colunas: Coluna[]; linhas: Celula[][] };

export type ClienteExportado = {
  nome: string;
  telefone: string | null; // só dígitos
  observacoes: string | null;
  cadastradoEm: string; // "aaaa-mm-dd" (dia em São Paulo)
};

export type MaterialExportado = { nome: string; prazoDias: number };

const data = (valor: string | null) => (valor ? formatarData(valor) : null);
const texto = (titulo: string): Coluna => ({ titulo, tipo: "texto" });
const numero = (titulo: string): Coluna => ({ titulo, tipo: "numero" });
const dia = (titulo: string): Coluna => ({ titulo, tipo: "data" });

// Nome do arquivo: gestao-obras-clientes-2026-12-05.csv (data de São Paulo).
export function nomeDoArquivo(conjunto: Conjunto, hoje: string): string {
  return `gestao-obras-${conjunto}-${hoje}.csv`;
}

export function planilhaClientes(clientes: ClienteExportado[]): Planilha {
  return {
    colunas: [texto("Nome"), texto("Telefone"), texto("Observações"), dia("Cadastrado em")],
    linhas: clientes.map((c) => [
      c.nome,
      c.telefone ? formatarTelefone(c.telefone) : null,
      c.observacoes,
      formatarData(c.cadastradoEm),
    ]),
  };
}

export function planilhaMateriais(materiais: MaterialExportado[]): Planilha {
  return {
    colunas: [texto("Material"), numero("Prazo (dias)")],
    linhas: materiais.map((m) => [m.nome, m.prazoDias]),
  };
}

// Obras: todas, também as concluídas, por cliente (A–Z) e, dentro do
// cliente, das mais recentes para as mais antigas (a ordem de /obras).
export function planilhaObras(obras: Obra[], comprasPorObra: Map<string, CompraNaObra[]>, hoje: string): Planilha {
  return {
    colunas: [
      texto("Cliente"),
      texto("Endereço"),
      numero("Valor fechado"),
      texto("Etapa"),
      texto("Situação"),
      dia("Contramarco"),
      dia("Medição"),
      dia("Início da produção (planejado)"),
      dia("Produção começou em"),
      dia("Entrega (contrato)"),
      dia("Entregue em"),
      dia("Cadastrada em"),
    ],
    linhas: ordenarObras(obras).map((obra) => [
      obra.nomeCliente,
      obra.endereco,
      decimalCsv(obra.valorFechado),
      rotuloEtapa(obra.etapa),
      textoDaSituacao(situacaoDaObra(obra, comprasPorObra.get(obra.id) ?? [], hoje)).rotulo,
      data(obra.dataContramarco),
      data(obra.dataMedicao),
      data(obra.dataInicioProducao),
      data(obra.dataInicioProducaoReal),
      data(obra.dataEntrega),
      data(obra.dataEntregaReal),
      data(obra.cadastradaEm),
    ]),
  };
}

// Compras: uma linha por compra, na ordem das obras e, dentro da obra, na
// ordem da ficha. A obra vai como "cliente + endereço" (o que os sócios
// reconhecem), e o estado é o mesmo da ficha.
export function planilhaCompras(obras: Obra[], comprasPorObra: Map<string, CompraNaObra[]>, hoje: string): Planilha {
  return {
    colunas: [
      texto("Cliente"),
      texto("Endereço da obra"),
      texto("Material"),
      numero("Prazo (dias)"),
      dia("Data de iniciar"),
      texto("Data de iniciar é"),
      dia("Pedido"),
      dia("Chegada"),
      texto("Estado"),
      // Etapa 5: valor da compra (opcional), com vírgula decimal.
      numero("Valor"),
    ],
    linhas: ordenarObras(obras).flatMap((obra) =>
      (comprasPorObra.get(obra.id) ?? []).map((compra) => [
        obra.nomeCliente,
        obra.endereco,
        compra.nomeMaterial,
        compra.prazoDias,
        data(compra.dataIniciar),
        compra.origem === "ajustada" ? "Ajustada" : compra.origem === "calculada" ? "Calculada" : "Sem data",
        data(compra.pedido),
        data(compra.chegada),
        ROTULO_ESTADO[estadoDaCompra(compra, compra.prazoDias, compra.dataIniciar, hoje, obra.etapa)],
        compra.valor === null ? null : decimalCsv(compra.valor),
      ]),
    ),
  };
}

// Parcelas (Etapa 5): uma linha por parcela, na ordem das obras e, dentro
// da obra, por vencimento (a ordem da ficha). Valor com vírgula decimal.
export function planilhaParcelas(obras: Obra[], parcelasPorObra: Map<string, Parcela[]>, hoje: string): Planilha {
  return {
    colunas: [
      texto("Cliente"),
      texto("Endereço da obra"),
      numero("Valor"),
      dia("Vencimento"),
      dia("Recebida em"),
      texto("Estado"),
    ],
    linhas: ordenarObras(obras).flatMap((obra) =>
      ordenarParcelas(parcelasPorObra.get(obra.id) ?? []).map((parcela) => [
        obra.nomeCliente,
        obra.endereco,
        decimalCsv(parcela.valor),
        formatarData(parcela.vencimento),
        data(parcela.recebidaEm),
        ROTULO_PARCELA[estadoDaParcela(parcela, hoje)],
      ]),
    ),
  };
}

function ordenarObras(obras: Obra[]): Obra[] {
  return [...obras].sort(
    (a, b) =>
      a.nomeCliente.localeCompare(b.nomeCliente, "pt-BR") ||
      // "aaaa-mm-dd" como texto: comparar o texto = comparar as datas.
      b.cadastradaEm.localeCompare(a.cadastradaEm),
  );
}
