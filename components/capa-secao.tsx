// Capa no topo das telas de lista, com fundo ink liso.
// No celular, faixa na largura toda com 120px de altura (baixa, para a lista
// aparecer mais cedo na tela); a partir de 900px, um card dentro do
// container (raio 12, 200px de altura). Como card, a foto fica bem menos
// ampliada que numa faixa de 1920px e não perde nitidez.
//
// O título é o <h1> da página: quem usa a capa não deve ter outro <h1>.

type Props = {
  titulo: string;
};

export function CapaSecao({ titulo }: Props) {
  return (
    // w-full: o conteúdo é flex em coluna, e sem isso o mx-auto encolheria a capa.
    <div className="w-full min-[900px]:mx-auto min-[900px]:max-w-[1440px] min-[900px]:px-6 min-[900px]:pt-8">
      <section className="relative h-[120px] overflow-hidden bg-ink min-[900px]:h-[200px] min-[900px]:rounded-xl">
        {/* Celular: o texto encosta embaixo (pb-5) para caber nos 120px. */}
        <div className="relative flex h-full flex-col justify-end px-4 pb-5 min-[900px]:px-8 min-[900px]:py-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-bronze-soft">Gestão de obras</p>
          <h1 className="mt-2 text-[36px] leading-tight font-bold text-white">{titulo}</h1>
          <div className="mt-3 h-0.5 w-12 bg-bronze" aria-hidden="true" />
        </div>
      </section>
    </div>
  );
}
