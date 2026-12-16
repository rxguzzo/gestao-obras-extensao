import { numeroEtapa, TOTAL_ETAPAS, type Etapa } from "@/lib/obras/etapas";

// Barra de 7 segmentos de 3px: preenchidos (bronze) até a etapa atual, o
// resto na cor da borda. Em obra concluída, todos em success (verde).
//
// aria-hidden: a barra é só um reforço visual. O texto "n de 7" ao lado
// (ou o nome da etapa) é o que o leitor de tela anuncia.
export function BarraEtapas({ etapa, className = "" }: { etapa: Etapa; className?: string }) {
  const atual = numeroEtapa(etapa);
  const corPreenchida = etapa === "concluida" ? "bg-success" : "bg-bronze";

  return (
    <div className={`flex gap-1.5 ${className}`} aria-hidden="true">
      {Array.from({ length: TOTAL_ETAPAS }, (_, indice) => (
        <span
          key={indice}
          className={`h-[3px] flex-1 rounded-full ${indice < atual ? corPreenchida : "bg-line"}`}
        />
      ))}
    </div>
  );
}
