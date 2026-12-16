// Composição do valor fechado de uma obra (aba Financeiro da ficha): quanto
// do valor fechado foi para o custo de material e quanto sobra como "Lucro
// sobre o material" (NÃO é lucro líquido: não inclui mão de obra, instalação
// nem impostos). Função pura, em centavos inteiros; percentuais em DÉCIMOS
// de ponto (302 = 30,2%), também inteiros, para não haver float nas contas.
//
// Casos que não viram barra com percentuais (para não enganar):
// - valor fechado ≤ 0: não há o que dividir (o banco exige > 0; aqui só
//   evitamos a divisão por zero);
// - custo zero: uma barra "100% lucro" pareceria um resultado, mas só quer
//   dizer que nenhum valor de compra foi informado;
// - custo maior que o valor fechado: o lucro é negativo e percentuais acima
//   de 100% confundem; mostramos o excedente em reais.
// Com compras sem valor, qualquer resultado é PROVISÓRIO (o custo só pode
// subir quando os valores forem preenchidos).

type Entrada = { valorFechado: number; custoMaterial: number; comprasSemValor: number; totalCompras: number };

type Pendencias = { provisorio: boolean; comprasSemValor: number };

export type Composicao =
  | { tipo: "sem_valor_fechado" }
  | ({ tipo: "sem_custo"; totalCompras: number } & Pendencias)
  | ({ tipo: "custo_maior"; valorFechado: number; custo: number; excedente: number } & Pendencias)
  | ({
      tipo: "normal";
      valorFechado: number;
      custo: number;
      lucro: number;
      decimosCusto: number;
      decimosLucro: number;
    } & Pendencias);

export function composicaoDoValorFechado(resumo: Entrada): Composicao {
  const { valorFechado, custoMaterial: custo, comprasSemValor, totalCompras } = resumo;
  if (valorFechado <= 0) return { tipo: "sem_valor_fechado" };
  const pendencias = { provisorio: comprasSemValor > 0, comprasSemValor };
  if (custo <= 0) return { tipo: "sem_custo", ...pendencias, totalCompras };
  if (custo > valorFechado) return { tipo: "custo_maior", valorFechado, custo, excedente: custo - valorFechado, ...pendencias };

  const lucro = valorFechado - custo;
  // Arredonda o custo e o lucro completa 1000 (os dois somam sempre 100,0%).
  // Uma parte que existe nunca aparece como 0,0%: mínimo de 0,1%.
  let decimosCusto = Math.round((custo * 1000) / valorFechado);
  if (decimosCusto === 0) decimosCusto = 1;
  if (decimosCusto === 1000 && lucro > 0) decimosCusto = 999;
  return {
    tipo: "normal",
    valorFechado,
    custo,
    lucro,
    decimosCusto,
    decimosLucro: 1000 - decimosCusto,
    ...pendencias,
  };
}

// 302 → "30,2%" (vírgula decimal, como o resto do sistema).
export function formatarPercentual(decimos: number): string {
  return `${Math.trunc(decimos / 10)},${Math.abs(decimos % 10)}%`;
}
