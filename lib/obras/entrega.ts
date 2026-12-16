// Obra NOVA com a entrega antes de hoje: pode ser obra antiga sendo
// cadastrada agora, ou erro de digitação. Não bloqueia, mas pede que a
// pessoa confirme (no próprio formulário, decidido no servidor).
//
// "hoje" vem de fora (hojeEmSaoPaulo na action) para os testes fixarem a data.
export function precisaConfirmarEntrega(entrega: string, hoje: string, confirmado: boolean): boolean {
  // "aaaa-mm-dd" como texto: a ordem alfabética é a ordem das datas.
  return entrega < hoje && !confirmado;
}
