// Datas das obras. No banco são do tipo `date` (só dia, sem hora nem fuso),
// e trafegam como texto "aaaa-mm-dd", que é também o formato do
// <input type="date">.
//
// Regra de ouro: NÃO usar new Date("aaaa-mm-dd") para datas sem hora.
// O JavaScript interpreta esse texto como meia-noite em UTC; no Brasil
// (UTC−3) isso ainda é o dia anterior, e a tela mostraria um dia a menos.

const FORMATO = /^(\d{4})-(\d{2})-(\d{2})$/;

function diasNoMes(ano: number, mes: number): number {
  if (mes === 2) {
    // Bissexto: divisível por 4, exceto os de 100 que não são de 400.
    const bissexto = (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0;
    return bissexto ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(mes) ? 30 : 31;
}

// Confere o formato e se o dia existe de verdade (31/04 não existe).
export function validarData(texto: string): boolean {
  const partes = FORMATO.exec(texto);
  if (!partes) return false;
  const ano = Number(partes[1]);
  const mes = Number(partes[2]);
  const dia = Number(partes[3]);
  return mes >= 1 && mes <= 12 && dia >= 1 && dia <= diasNoMes(ano, mes);
}

// Datas de obra e de compra ficam entre 2020 e 2100: fora disso é quase
// certo erro de digitação (ex.: 0026 em vez de 2026). O banco tem o mesmo
// limite num CHECK. Comparar "aaaa-mm-dd" como texto = comparar as datas.
export const PRIMEIRA_DATA = "2020-01-01";
export const ULTIMA_DATA = "2100-12-31";
export const ERRO_PERIODO = "Use uma data entre 2020 e 2100.";

export function dataNoPeriodo(data: string): boolean {
  return data >= PRIMEIRA_DATA && data <= ULTIMA_DATA;
}

// "2026-11-13" → "13/11/2026", só reorganizando o texto (sem fuso envolvido).
export function formatarData(data: string): string {
  const [ano, mes, dia] = data.split("-");
  return `${dia}/${mes}/${ano}`;
}

// Quantos dias de "de" até "ate" (negativo se "ate" vem antes).
// Só funções UTC: em UTC todo dia tem 24h (sem horário de verão), então a
// divisão é sempre exata e o fuso do computador não entra na conta.
const MS_POR_DIA = 24 * 60 * 60 * 1000;

function instanteUtc(data: string): number {
  const [ano, mes, dia] = data.split("-").map(Number);
  return Date.UTC(ano, mes - 1, dia); // mês no Date começa em 0
}

export function diasEntre(de: string, ate: string): number {
  return Math.round((instanteUtc(ate) - instanteUtc(de)) / MS_POR_DIA);
}

// Dia da semana abreviado ("qui"), só pelo calendário: Date.UTC e
// getUTCDay não dependem do fuso do computador (mesma ideia do diasEntre).
const DIAS_DA_SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

export function diaDaSemana(data: string): string {
  return DIAS_DA_SEMANA[new Date(instanteUtc(data)).getUTCDay()];
}

// "2026-11-19" → "qui, 19/11" (cabeçalho de cada dia em "Próximas datas").
export function rotuloDia(data: string): string {
  return `${diaDaSemana(data)}, ${formatarData(data).slice(0, 5)}`;
}

// "2026-11-18" → "quarta-feira, 18/11" (ao lado da saudação do Início).
const DIAS_POR_EXTENSO = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];

export function dataPorExtenso(data: string): string {
  return `${DIAS_POR_EXTENSO[new Date(instanteUtc(data)).getUTCDay()]}, ${formatarData(data).slice(0, 5)}`;
}

// criado_em é timestamptz: um instante exato, guardado em UTC. Para saber
// em que DIA isso caiu em São Paulo, convertemos com o fuso explícito
// (America/Sao_Paulo), sem depender do fuso do servidor (a Vercel usa UTC).
// "en-CA" é só um truque para o Intl já devolver no formato aaaa-mm-dd.
const FORMATO_SAO_PAULO = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function dataLocalDeTimestamp(timestamp: string): string {
  return FORMATO_SAO_PAULO.format(new Date(timestamp));
}

// "Hoje" no fuso de São Paulo, como "aaaa-mm-dd". O servidor (Vercel) roda
// em UTC: entre 21h e meia-noite no Brasil, lá já é o dia seguinte.
//
// Recebe o "agora" como parâmetro em vez de ler o relógio por dentro: assim
// os testes fixam o instante, e quem chama decide quando ler o relógio
// (com o Cache Components, ler a hora só pode acontecer numa requisição).
export function hojeEmSaoPaulo(agora: Date): string {
  return FORMATO_SAO_PAULO.format(agora);
}
