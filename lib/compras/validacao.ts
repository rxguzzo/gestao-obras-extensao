// Regras das datas de pedido e chegada da compra. Funções puras: recebem
// "hoje" de fora (hojeEmSaoPaulo na action) e devolvem a mensagem de erro,
// ou null quando está tudo certo.
//
// "Não pode ser no futuro" fica SÓ aqui (no servidor): um CHECK do banco não
// pode depender de "hoje", porque valeria só no dia em que a linha foi gravada.

// Import relativo: o Vitest não conhece o atalho "@/".
import { dataNoPeriodo, ERRO_PERIODO, validarData } from "../obras/datas";

const ERRO_DATA = "Informe uma data válida.";

// "chegada" é a data de chegada que está no BANCO (lida pela action), ou
// null quando o material ainda não chegou.
export function validarPedido(data: string, chegada: string | null, hoje: string): string | null {
  if (!validarData(data)) return ERRO_DATA;
  if (!dataNoPeriodo(data)) return ERRO_PERIODO;
  // Comparar "aaaa-mm-dd" como texto = comparar as datas.
  if (data > hoje) return "A data do pedido não pode ser no futuro.";
  // O pedido vem antes da chegada. O CHECK do banco também recusa, mas aqui
  // a mensagem diz o que está errado (o CHECK só daria um erro genérico).
  if (chegada && data > chegada) return "O pedido não pode ser depois da chegada.";
  return null;
}

// "pedido" é a data do pedido que está no BANCO (lida pela action), não a
// que veio do navegador.
export function validarChegada(data: string, pedido: string | null, hoje: string): string | null {
  if (!validarData(data)) return ERRO_DATA;
  if (!dataNoPeriodo(data)) return ERRO_PERIODO;
  // Sem pedido não há o que chegar (também garantido por um CHECK do banco).
  if (!pedido) return "Registre o pedido antes da chegada.";
  if (data < pedido) return "A chegada não pode ser antes do pedido.";
  // Uma chegada no futuro faria a compra parecer recebida (e sumir do
  // "em risco" da Tarefa 5).
  if (data > hoje) return "A data de chegada não pode ser no futuro.";
  return null;
}
