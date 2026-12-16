// Regras da galeria da aba Fotos (Etapa 4): filtro por etapa, ordem,
// contagem e páginas. Funções puras: o filtro e a página vêm da URL
// (?etapa=&pagina=) e nunca vão para o banco nem para a tela como texto.

import { hrefDaAba } from "@/lib/obras/abas";
import { ETAPAS, ehEtapa, rotuloEtapa, type Etapa } from "@/lib/obras/etapas";

export const FOTOS_POR_PAGINA = 12;

export type FotoDaGaleria = {
  id: string;
  etapa: Etapa;
  registradaEm: string; // aaaa-mm-dd (dia do envio em São Paulo)
  criadoEm: string; // timestamp, só para desempatar a ordem
  capa: boolean;
};

function primeiro(parametro: string | string[] | undefined): string {
  return (Array.isArray(parametro) ? parametro[0] : parametro) ?? "";
}

// Etapa do filtro ou null ("Todas").
export function lerFiltroDeEtapa(parametro: string | string[] | undefined): Etapa | null {
  const valor = primeiro(parametro);
  return ehEtapa(valor) ? valor : null;
}

// Página pedida: inteiro a partir de 1 (só dígitos); qualquer outra coisa, 1.
export function lerPagina(parametro: string | string[] | undefined): number {
  const valor = primeiro(parametro);
  if (!/^\d{1,4}$/.test(valor)) return 1;
  return Math.max(1, Number(valor));
}

// As mais recentes primeiro; no mesmo dia, a enviada por último; depois o
// id (ordem estável, igual em toda leitura).
export function ordenarFotos<T extends FotoDaGaleria>(fotos: T[]): T[] {
  return [...fotos].sort(
    (a, b) =>
      b.registradaEm.localeCompare(a.registradaEm) ||
      b.criadoEm.localeCompare(a.criadoEm) ||
      a.id.localeCompare(b.id),
  );
}

export type ContagemEtapa = { etapa: Etapa; rotulo: string; total: number };

// As pílulas: só as etapas que têm foto, na ordem do fluxo.
export function contagemPorEtapa(fotos: Pick<FotoDaGaleria, "etapa">[]): ContagemEtapa[] {
  return ETAPAS.map(({ id }) => ({
    etapa: id as Etapa,
    rotulo: rotuloEtapa(id),
    total: fotos.filter((foto) => foto.etapa === id).length,
  })).filter((item) => item.total > 0);
}

export type Pagina<T> = { itens: T[]; pagina: number; totalPaginas: number; inicio: number };

// Uma página da lista. Página depois da última vira a última (um link
// antigo, depois de excluir fotos, não cai numa página vazia).
export function paginar<T>(itens: T[], pagina: number, porPagina = FOTOS_POR_PAGINA): Pagina<T> {
  const totalPaginas = Math.max(1, Math.ceil(itens.length / porPagina));
  const atual = Math.min(Math.max(1, pagina), totalPaginas);
  const inicio = (atual - 1) * porPagina;
  return { itens: itens.slice(inicio, inicio + porPagina), pagina: atual, totalPaginas, inicio };
}

// Endereço da galeria com o filtro e a página (a página 1 fica sem parâmetro).
// Extras (ex.: a faixa ?fotos=1) vêm depois, antes da âncora.
export function hrefDaGaleria(
  obraId: string,
  etapa: Etapa | null,
  pagina: number,
  ancora?: string,
  extras: Record<string, string> = {},
): string {
  const busca: Record<string, string> = {};
  if (etapa) busca.etapa = etapa;
  if (pagina > 1) busca.pagina = String(pagina);
  return hrefDaAba(obraId, "fotos", ancora, { ...busca, ...extras });
}
