// Agenda da semana (Etapa 4): a semana e o endereço da página. Funções PURAS.
//
// A semana vai de segunda a domingo e é identificada pela data da segunda
// ("aaaa-mm-dd"). As datas são só de dia e trafegam como TEXTO: nada de
// new Date("aaaa-mm-dd"), que vira meia-noite em UTC e, em São Paulo, cai no
// dia anterior. As contas usam os helpers que trabalham em UTC sobre o texto
// (somarDias, diaDaSemana), em que o fuso do computador não entra.
//
// Import relativo porque o Vitest não conhece o atalho "@/".

import { somarDias } from "../compras/datas";
import { dataNoPeriodo, diaDaSemana, rotuloDia, validarData } from "../obras/datas";

export type Visao = "semana" | "lista";

// Quantos dias voltar até a segunda: seg 0, ter 1, ..., dom 6.
const VOLTAR_ATE_SEGUNDA: Record<string, number> = { seg: 0, ter: 1, qua: 2, qui: 3, sex: 4, sáb: 5, dom: 6 };

export function segundaDaSemana(data: string): string {
  return somarDias(data, -VOLTAR_ATE_SEGUNDA[diaDaSemana(data)]);
}

const primeiro = (parametro: string | string[] | undefined) => (Array.isArray(parametro) ? parametro[0] : parametro);

// ?semana=aaaa-mm-dd: qualquer dia leva à segunda da semana dele. Ausente,
// inválido ou fora de 2020–2100: a semana de hoje (São Paulo, vindo de fora).
export function lerSemana(parametro: string | string[] | undefined, hoje: string): string {
  const valor = primeiro(parametro) ?? "";
  const data = validarData(valor) && dataNoPeriodo(valor) ? valor : hoje;
  return segundaDaSemana(data);
}

export function diasDaSemana(segunda: string): string[] {
  return Array.from({ length: 7 }, (_, i) => somarDias(segunda, i));
}

const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

function partes(data: string) {
  const [ano, mes, dia] = data.split("-").map(Number);
  return { ano, mes: MESES[mes - 1], dia };
}

// "14 a 20 de dezembro de 2026"; "30 de novembro a 6 de dezembro de 2026";
// "28 de dezembro de 2026 a 3 de janeiro de 2027". Só o que muda se repete.
export function rotuloIntervalo(segunda: string): string {
  const a = partes(segunda);
  const b = partes(somarDias(segunda, 6));
  if (a.ano !== b.ano) return `${a.dia} de ${a.mes} de ${a.ano} a ${b.dia} de ${b.mes} de ${b.ano}`;
  if (a.mes !== b.mes) return `${a.dia} de ${a.mes} a ${b.dia} de ${b.mes} de ${b.ano}`;
  return `${a.dia} a ${b.dia} de ${b.mes} de ${b.ano}`;
}

// ?visao=semana|lista. Sem escolha (null), cada tamanho de tela usa o seu
// padrão: Semana no computador e Lista no celular.
export function lerVisao(parametro: string | string[] | undefined): Visao | null {
  const valor = primeiro(parametro);
  return valor === "semana" || valor === "lista" ? valor : null;
}

// ?parcelas=1 liga o filtro opcional das parcelas (desligado por padrão).
export function lerFiltroParcelas(parametro: string | string[] | undefined): boolean {
  return primeiro(parametro) === "1";
}

export type EstadoAgenda = { semana: string | null; visao: Visao | null; parcelas: boolean };

// Endereço da Agenda. semana null = a semana atual (link limpo, que continua
// valendo amanhã); a visão e o filtro sempre vão juntos nos links.
export function hrefAgenda({ semana, visao, parcelas }: EstadoAgenda): string {
  const busca = new URLSearchParams();
  if (semana) busca.set("semana", semana);
  if (visao) busca.set("visao", visao);
  if (parcelas) busca.set("parcelas", "1");
  const texto = busca.toString();
  return `/agenda${texto ? `?${texto}` : ""}`;
}

// Título de cada dia na Lista: "Hoje", "Amanhã" ou "qua, 17/12".
export function rotuloDiaDaLista(data: string, hoje: string): string {
  if (data === hoje) return "Hoje";
  if (data === somarDias(hoje, 1)) return "Amanhã";
  return rotuloDia(data);
}

const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

// Cabeçalho da coluna de cada dia na Semana: "seg" e "14 dez".
export function rotuloCabecalhoDia(data: string): { semana: string; dia: string } {
  const [, mes, dia] = data.split("-").map(Number);
  return { semana: diaDaSemana(data), dia: `${dia} ${MESES_CURTOS[mes - 1]}` };
}

// "Sem compromissos", "1 compromisso", "3 compromissos".
export function textoQuantidade(n: number): string {
  if (n === 0) return "Sem compromissos";
  return `${n} ${n === 1 ? "compromisso" : "compromissos"}`;
}

// Dias cheios na visão Semana: a partir de 5 compromissos no mesmo dia, a
// coluna mostra os 4 primeiros (na ordem do dia) e um link "+ N
// compromissos" para a Lista da mesma semana, já no dia (âncora). Assim uma
// coluna não fica muito mais alta que as outras. A Lista mostra todos.
export const LIMITE_POR_DIA = 4;

export function limitarEventosDoDia<T>(eventos: T[]): { visiveis: T[]; restantes: number } {
  if (eventos.length <= LIMITE_POR_DIA) return { visiveis: eventos, restantes: 0 };
  return { visiveis: eventos.slice(0, LIMITE_POR_DIA), restantes: eventos.length - LIMITE_POR_DIA };
}

export function textoMais(n: number): string {
  return `+ ${n} ${n === 1 ? "compromisso" : "compromissos"}`;
}

// id do dia na Lista ("dia-2026-12-08"), destino do "+ N compromissos".
export function ancoraDoDia(data: string): string {
  return `dia-${data}`;
}

export function hrefMaisDoDia(data: string, { semana, parcelas }: { semana: string | null; parcelas: boolean }): string {
  return `${hrefAgenda({ semana, visao: "lista", parcelas })}#${ancoraDoDia(data)}`;
}
