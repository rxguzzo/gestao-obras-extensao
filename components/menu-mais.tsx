import type { ReactNode } from "react";
import { classeBotao } from "./botao";

// Menu ⋯ ("mais ações") do sistema (DESIGN.md, "Botões"): a próxima ação fica
// à vista como botão e as outras ficam aqui. <details> nativo: abre e fecha
// sem JavaScript, funciona pelo teclado (Enter/Espaço no ⋯) e o leitor de
// tela anuncia "recolhido/expandido". O botão é o secundário (bege, 44px).
// O ⋯ fica sempre no fim da linha, então o painel abre alinhado à direita
// dele, para a esquerda, com a largura limitada à tela: 100vw − 4rem, porque
// o ⋯ fica até ~2rem da borda direita (padding do card) e ainda sobra 1rem
// à esquerda; com − 2rem o painel saía 10px pela esquerda na aba Compras.

// folhaNoCelular (fotos, Etapa 4): numa grade de 2 colunas, o ⋯ da coluna da
// esquerda não tem espaço para o painel abrir para a esquerda; abaixo de
// 900px o painel abre preso embaixo da tela, na largura toda.
// grupo: <details name> nativo; abrir um menu do grupo fecha o outro (numa
// grade, dois painéis abertos se sobrepõem).
export function MenuMais({
  rotulo,
  children,
  folhaNoCelular = false,
  grupo,
}: {
  rotulo: string;
  children: ReactNode;
  folhaNoCelular?: boolean;
  grupo?: string;
}) {
  return (
    <details className="relative" name={grupo}>
      <summary
        aria-label={rotulo}
        className={classeBotao("secundario", "size-11 cursor-pointer list-none px-0 [&::-webkit-details-marker]:hidden")}
      >
        <span aria-hidden="true" className="text-lg leading-none">
          ⋯
        </span>
      </summary>
      <div
        className={`absolute right-0 z-20 mt-2 flex w-[min(22rem,calc(100vw-4rem))] flex-col gap-4 rounded-xl border border-line bg-surface p-4 text-left shadow-lg ${
          folhaNoCelular ? "max-[899px]:fixed max-[899px]:inset-x-4 max-[899px]:top-auto max-[899px]:bottom-4 max-[899px]:w-auto" : ""
        }`}
      >
        {children}
      </div>
    </details>
  );
}

// Uma opção do menu: título pequeno em maiúsculas e o formulário embaixo.
export function OpcaoMenu({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted">{titulo}</p>
      {children}
    </div>
  );
}
