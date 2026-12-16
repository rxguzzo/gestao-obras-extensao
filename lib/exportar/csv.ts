// Montagem do CSV da exportação (/exportar). Função PURA, sem biblioteca.
//
// Feito para abrir certo no Excel brasileiro com um duplo clique:
// - separador ";" (o Excel em português usa a vírgula para os decimais);
// - UTF-8 com BOM (sem o BOM, o Excel lê "ConceiÃ§Ã£o" em vez de "Conceição");
// - linhas terminadas em \r\n (o padrão do CSV);
// - números com vírgula decimal e datas dd/mm/aaaa, para o Excel reconhecer
//   como número e data (e não como texto).
//
// Proteção contra INJEÇÃO DE FÓRMULA: uma célula de texto que começa com
// = + - @ (ou tab / \r) é lida pelo Excel como fórmula. Um nome de cliente
// "=HYPERLINK(...)" viraria um link clicável na planilha dos sócios. Por
// isso essas células ganham um apóstrofo na frente: o Excel mostra o texto
// como texto. Vale SÓ para as colunas de texto; número e data saem limpos.

export type TipoColuna = "texto" | "numero" | "data";
export type Coluna = { titulo: string; tipo: TipoColuna };
export type Celula = string | number | null;

const SEPARADOR = ";";
const FIM_DE_LINHA = "\r\n";
const BOM = "﻿";

const COMECA_COM_FORMULA = /^[=+\-@\t\r]/;
// O que uma coluna de número ou de data pode conter. Qualquer outra coisa
// (um erro de programação, um dado estranho) é tratada como texto, com a
// proteção: a coluna nunca vira uma porta para fórmula.
const NUMERO = /^-?\d+(,\d+)?$/;
const DATA = /^\d{2}\/\d{2}\/\d{4}$/;

export function celulaCsv(valor: Celula, tipo: TipoColuna): string {
  if (valor === null || valor === "") return "";
  const texto = String(valor);
  const ehValido = tipo === "numero" ? NUMERO.test(texto) : tipo === "data" ? DATA.test(texto) : false;
  const seguro = !ehValido && COMECA_COM_FORMULA.test(texto) ? `'${texto}` : texto;
  // Aspas só quando precisa: com ";", aspas ou quebra de linha dentro.
  return /[;"\r\n]/.test(seguro) ? `"${seguro.replaceAll('"', '""')}"` : seguro;
}

// "12500.00" (decimal do banco) → "12500,00": vírgula decimal, sem ponto de
// milhar e sem "R$", para o Excel somar a coluna.
export function decimalCsv(decimal: string): string {
  return decimal.replace(".", ",");
}

export function montarCsv(colunas: Coluna[], linhas: Celula[][]): string {
  const cabecalho = colunas.map((coluna) => celulaCsv(coluna.titulo, "texto")).join(SEPARADOR);
  const corpo = linhas.map((linha) => {
    if (linha.length !== colunas.length) {
      throw new Error(`Linha com ${linha.length} células para ${colunas.length} colunas.`);
    }
    return linha.map((valor, i) => celulaCsv(valor, colunas[i].tipo)).join(SEPARADOR);
  });
  return BOM + [cabecalho, ...corpo].map((linha) => linha + FIM_DE_LINHA).join("");
}
