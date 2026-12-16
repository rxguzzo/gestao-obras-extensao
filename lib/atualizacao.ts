// Atualização entre as duas contas (Tarefa 8 da Sessão 1). Os dois sócios
// usam o sistema ao mesmo tempo: quando um volta para a aba (ou para o app
// no celular), a página recarrega os dados do servidor, para mostrar o que
// o outro mudou. Sem tempo real e sem biblioteca: só router.refresh().
//
// Função PURA (a decisão); quem escuta os eventos e lê os formulários é
// components/atualizar-ao-voltar.tsx.

// Voltar várias vezes seguidas para a aba (ou os dois eventos, "focus" e
// "visibilitychange", que chegam juntos) não pode virar uma sequência de
// idas ao servidor.
export const INTERVALO_MINIMO_MS = 30_000;

export function deveAtualizar({
  agora,
  ultima,
  visivel,
  alteracaoNaoSalva,
}: {
  agora: number; // ms
  ultima: number; // ms da última atualização (ou de quando a página abriu)
  visivel: boolean;
  alteracaoNaoSalva: boolean;
}): boolean {
  // Com algo digitado e não salvo, não atualizamos: a página poderia
  // recriar o formulário com os dados do servidor e a pessoa perderia o
  // que digitou. Fica para a próxima volta à aba.
  return visivel && !alteracaoNaoSalva && agora - ultima >= INTERVALO_MINIMO_MS;
}
