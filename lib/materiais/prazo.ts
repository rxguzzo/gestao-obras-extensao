// Prazo de entrega do material, como aparece na tela.
// 0 dias = o material já está disponível: no setor, "pronta entrega".
export function formatarPrazo(dias: number): string {
  if (dias === 0) return "Pronta entrega";
  return dias === 1 ? "1 dia" : `${dias} dias`;
}
