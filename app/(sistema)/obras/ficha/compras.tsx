import Link from "next/link";
import type { ReactNode } from "react";
import type { CompraNaObra } from "@/lib/compras/dados";
import { formatarValor, valorParaCampo } from "@/lib/obras/valor";
import { acaoDaCompra, resumoDaAbaCompras, trilhaDaCompra, type PassoTrilha, type ResumoAbaCompras } from "@/lib/compras/trilha";
import { formatarCentavos } from "@/lib/financeiro/dinheiro";
import { CardDestaque } from "@/components/financeiro";
import { IconeCarrinho, IconeCheck } from "@/components/icones";
import { MenuMais, OpcaoMenu as Opcao } from "@/components/menu-mais";
import { estadoDaCompra, type EstadoCompra } from "@/lib/compras/estado";
import { listarMateriais } from "@/lib/materiais/dados";
import { formatarPrazo } from "@/lib/materiais/prazo";
import { formatarData } from "@/lib/obras/datas";
import type { Etapa } from "@/lib/obras/etapas";
import { emProducaoOuDepois, MENSAGEM_CONCLUIDA, pedidoLiberado } from "@/lib/obras/regras-etapa";
import { ehUuid } from "@/lib/uuid";
import { LINK_TEXTO } from "@/components/link-texto";
import {
  adicionarCompra,
  ajustarDataIniciar,
  corrigirPedido,
  definirValorCompra,
  desfazerChegada,
  desfazerPedido,
  registrarChegada,
  registrarChegadaHoje,
  registrarPedido,
  voltarAoCalculo,
} from "../actions-compras";
import { FormularioCompra } from "../formularios-compra";
import { EstadoDaCompra } from "../selo-situacao";

// Aba Compras da ficha (Tarefa 6b; mockup aprovado docs/mockups/ficha/02,
// DESIGN.md, "Ficha da obra"):
// - card escuro "Custo de material" e 3 cards pequenos (chegaram, a caminho,
//   próxima chegada), com os números de lib/compras/trilha.ts;
// - um card por material: estado, a trilha Pedido → A caminho → Chegou com
//   as datas, o valor em destaque e UMA ação à vista, conforme o estado:
//   a pedir / pedido esquecido → "Pedido feito" (só a partir de Planejamento
//   e compras); a caminho / chegada atrasada → "Marcar chegada" (grava hoje);
//   chegou → só o ⋯.
// O resto (corrigir, desfazer, outra data, valor, ajustar a data de iniciar)
// fica no menu ⋯. As travas e validações são as mesmas de antes: estão nas actions.

type Props = {
  obraId: string;
  etapa: Etapa;
  compras: CompraNaObra[];
  inicioProducao: string | null;
  hoje: string;
  // id da compra recém-adicionada (?adicionada=...). Só serve para PROCURAR
  // a compra na lista; o texto do aviso vem do banco, nunca da URL.
  adicionada?: string;
  // Faixa "Compra atualizada." (vem da página, que lê o ?compra=1).
  aviso?: ReactNode;
  fotoCapa: string | null; // miniatura da capa (link assinado) ou null
};

export async function ComprasFicha({ obraId, etapa, compras, inicioProducao, hoje, adicionada, aviso, fotoCapa }: Props) {
  const somenteLeitura = etapa === "concluida";
  const materiais = await listarMateriais();
  // No "Adicionar compra", só os materiais que esta obra ainda não tem.
  const jaAdicionados = new Set(compras.map((compra) => compra.materialId));
  const disponiveis = materiais.filter((material) => !jaAdicionados.has(material.id));

  // "Prazo impossível" / "Obra já em produção" logo depois de adicionar.
  const nova = adicionada && ehUuid(adicionada) ? compras.find((compra) => compra.id === adicionada) : undefined;
  const emProducao = nova && emProducaoOuDepois(etapa);
  const prazoImpossivel = !emProducao && nova?.dataIniciar && nova.dataIniciar < hoje ? nova : undefined;

  const estados = compras.map((compra) => estadoDaCompra(compra, compra.prazoDias, compra.dataIniciar, hoje, etapa));
  const resumo = resumoDaAbaCompras(compras, estados, hoje);

  return (
    // id="compras": as actions voltam para cá com #compras. scroll-mt: folga no topo.
    <section id="compras" aria-labelledby="titulo-compras" className="scroll-mt-6 flex flex-col gap-4">
      {/* O título existe para o leitor de tela; na tela, o card escuro abre a aba (mockup). */}
      <h2 id="titulo-compras" className="sr-only">
        Compras
      </h2>
      {(aviso || somenteLeitura || emProducao || prazoImpossivel || !inicioProducao) && (
        <div className="flex flex-col gap-2 [&>*]:mt-0">
          {aviso}
          {somenteLeitura && <Aviso>{MENSAGEM_CONCLUIDA} O valor de cada compra continua editável.</Aviso>}
          {emProducao && <Aviso>Obra já em produção: esta compra está atrasada.</Aviso>}
          {prazoImpossivel?.dataIniciar && (
            <Aviso>
              Atenção: a data de iniciar a compra de {prazoImpossivel.nomeMaterial} (
              {formatarData(prazoImpossivel.dataIniciar).slice(0, 5)}) já passou.
            </Aviso>
          )}
          {!inicioProducao && <p className="text-sm text-muted">Defina o início da produção para calcular as compras.</p>}
        </div>
      )}

      <TopoCompras resumo={resumo} fotoCapa={fotoCapa} />

      {compras.length === 0 ? (
        <p className="rounded-xl border border-line bg-surface p-4 text-sm text-muted min-[900px]:px-6">
          Nenhuma compra cadastrada.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {compras.map((compra, i) => (
            // key derivada dos dados: depois de salvar, o card é recriado, o
            // menu ⋯ volta fechado e os campos mostram o que está no banco
            // (o <Activity> do Next.js guardaria o estado antigo).
            <li key={JSON.stringify(compra)} className="rounded-xl border border-line bg-surface">
              <CardCompra obraId={obraId} compra={compra} etapa={etapa} estado={estados[i]} somenteLeitura={somenteLeitura} />
            </li>
          ))}
        </ul>
      )}

      {!somenteLeitura && (
        <div className="rounded-xl border border-line bg-surface p-4 min-[900px]:px-6">
          {materiais.length === 0 ? (
            <p className="text-sm text-muted">
              Nenhum material cadastrado.{" "}
              <Link href="/materiais/novo" className={LINK_TEXTO}>
                Cadastrar material
              </Link>
            </p>
          ) : disponiveis.length === 0 ? (
            <p className="text-sm text-muted">Todos os materiais já foram adicionados.</p>
          ) : (
            // key: quando a lista de disponíveis muda, o select recomeça vazio.
            <FormularioCompra
              key={disponiveis.map((material) => material.id).join(",")}
              acao={adicionarCompra.bind(null, obraId)}
              id="adicionar-compra"
              rotuloBotao="Adicionar compra"
              variante="secundario"
              ocultos={{ etapaVista: etapa }}
              select={{
                rotulo: "Material da compra",
                opcoes: disponiveis.map((material) => ({
                  valor: material.id,
                  texto: `${material.nome} · ${formatarPrazo(material.prazo_dias)}`,
                })),
              }}
            />
          )}
        </div>
      )}
    </section>
  );
}

// Topo da aba: card escuro com o custo e os 3 cards pequenos (mockup 02).
function TopoCompras({ resumo, fotoCapa }: { resumo: ResumoAbaCompras; fotoCapa: string | null }) {
  const semValor = resumo.total - resumo.comValor;
  const explicacao =
    resumo.total === 0
      ? "Nenhuma compra cadastrada"
      : semValor === 0
        ? `${resumo.total === 1 ? "1 compra" : `${resumo.total} compras`} · todas com valor`
        : `${resumo.comValor} de ${resumo.total} com valor · ${semValor === 1 ? "1 sem valor" : `${semValor} sem valor`}`;
  const proxima = resumo.proximaChegada;
  return (
    <div className="grid gap-4 min-[900px]:grid-cols-[1.6fr_1fr]">
      <CardDestaque icone={<IconeCarrinho />} titulo="Custo de material" explicacao={explicacao} valor={formatarCentavos(resumo.custo)} foto={fotoCapa} />
      <dl className="grid grid-cols-2 gap-3">
        <CardPequeno rotulo="Chegaram">
          <span className={resumo.total > 0 && resumo.chegaram === resumo.total ? "text-success" : ""}>
            {resumo.chegaram} de {resumo.total}
          </span>
        </CardPequeno>
        <CardPequeno rotulo="A caminho">{resumo.aCaminho}</CardPequeno>
        <CardPequeno rotulo="Próxima chegada" largo>
          {proxima ? (
            <span className={proxima.atrasada ? "text-warning-text" : ""}>
              {proxima.material} · {formatarData(proxima.data).slice(0, 5)}
              {proxima.atrasada && <span className="text-sm font-semibold"> (atrasada)</span>}
            </span>
          ) : (
            <span className="text-base font-semibold text-muted">Nenhuma a caminho</span>
          )}
        </CardPequeno>
      </dl>
    </div>
  );
}

function CardPequeno({ rotulo, largo = false, children }: { rotulo: string; largo?: boolean; children: ReactNode }) {
  return (
    <div className={`rounded-xl border border-line bg-surface px-4 py-3 min-[900px]:px-5 min-[900px]:py-4 ${largo ? "col-span-2" : ""}`}>
      <dt className="text-sm text-muted">{rotulo}</dt>
      <dd className="mt-1 text-xl font-bold tabular-nums">{children}</dd>
    </div>
  );
}

type PropsLinha = {
  obraId: string;
  compra: CompraNaObra;
  etapa: Etapa;
  estado: EstadoCompra;
  somenteLeitura: boolean;
};

function CardCompra({ obraId, compra, etapa, estado, somenteLeitura }: PropsLinha) {
  return (
    <div className="flex flex-col gap-4 p-4 min-[900px]:grid min-[900px]:grid-cols-[12rem_minmax(0,1fr)_10rem_auto] min-[900px]:items-center min-[900px]:gap-6 min-[900px]:px-6 min-[900px]:py-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold">{compra.nomeMaterial}</h3>
          <p className="text-sm text-muted">Prazo {formatarPrazo(compra.prazoDias)}</p>
          <div className="mt-1">
            <EstadoDaCompra estado={estado} />
          </div>
          {compra.origem === "ajustada" && !compra.pedido && (
            <p className="text-xs text-muted">Data de iniciar ajustada</p>
          )}
        </div>
        {/* No celular, o valor fica ao lado do nome; no desktop, na coluna dele. */}
        <ValorCompra valor={compra.valor} className="min-[900px]:hidden" />
      </div>

      <div className="min-w-0">
        <Trilha passos={trilhaDaCompra(compra, estado)} nome={compra.nomeMaterial} />
        {compra.chegariaTarde && (
          <div className="mt-3">
            <Aviso>O material chegaria depois do início da produção.</Aviso>
          </div>
        )}
      </div>

      <ValorCompra valor={compra.valor} className="hidden min-[900px]:block" />

      {/* Obra concluída: só o valor da compra continua editável (a nota
          costuma chegar depois); o servidor recusa o resto. */}
      <div className="flex items-start gap-2 min-[900px]:justify-end">
        {!somenteLeitura && <AcaoPrincipal obraId={obraId} compra={compra} etapa={etapa} estado={estado} />}
        <MenuMaisAcoes obraId={obraId} compra={compra} etapa={etapa} somenteValor={somenteLeitura} />
      </div>
    </div>
  );
}

function ValorCompra({ valor, className }: { valor: string | null; className: string }) {
  return (
    <div className={`shrink-0 text-right ${className}`}>
      <p className="text-sm text-muted">Valor</p>
      {valor ? (
        <p className="text-lg font-bold whitespace-nowrap tabular-nums min-[900px]:text-[22px]">{formatarValor(valor)}</p>
      ) : (
        <p className="font-semibold text-muted">Sem valor</p>
      )}
    </div>
  );
}

// Trilha Pedido → A caminho → Chegou. Lista ordenada: o leitor de tela lê
// cada passo com a situação em texto ("feito", "agora", "depois"); as
// bolinhas e as linhas são decorativas. Atenção = warning (cor + o próprio
// estado em texto, acima), nunca só cor.
const TEXTO_SITUACAO: Record<PassoTrilha["situacao"], string> = { feito: "feito", atual: "agora", futuro: "depois" };

function Trilha({ passos, nome }: { passos: PassoTrilha[]; nome: string }) {
  return (
    <ol aria-label={`Andamento da compra de ${nome}`} className="grid grid-cols-3">
      {passos.map((p, i) => {
        const chegouFeito = p.passo === "chegou" && p.situacao === "feito";
        const anteriorFeito = i > 0 && passos[i - 1].situacao === "feito";
        const bolinha =
          p.situacao === "feito"
            ? chegouFeito
              ? "border-success bg-success text-white"
              : "border-bronze bg-bronze text-white"
            : p.situacao === "atual"
              ? p.atencao
                ? "border-warning bg-surface"
                : "border-bronze bg-surface"
              : "border-line bg-surface";
        return (
          <li key={p.passo} className="relative flex flex-col items-center text-center">
            {i > 0 && (
              <span
                aria-hidden="true"
                className={`absolute top-[13px] right-1/2 h-[3px] w-full ${anteriorFeito ? "bg-bronze" : "bg-line"}`}
              />
            )}
            {/* z-[1]: a linha do passo seguinte vem depois no HTML e passaria por cima
                desta bolinha, cobrindo metade do ✓ (sobrava um "ponto" branco). */}
            <span aria-hidden="true" className={`relative z-[1] flex size-7 items-center justify-center rounded-full border-[3px] ${bolinha}`}>
              {p.situacao === "feito" && <IconeCheck className="size-3.5" />}
              {p.situacao === "atual" && <span className={`size-2.5 rounded-full ${p.atencao ? "bg-warning" : "bg-bronze"}`} />}
            </span>
            <span className={`mt-2 text-sm font-semibold ${p.atencao ? "text-warning-text" : ""}`}>
              {p.rotulo}
              <span className="sr-only"> ({TEXTO_SITUACAO[p.situacao]})</span>
            </span>
            <span className="text-xs text-muted tabular-nums">{p.detalhe ?? "—"}</span>
          </li>
        );
      })}
    </ol>
  );
}

// A ação do momento, conforme o estado. Mesmos campos ocultos da trava.
function AcaoPrincipal({ obraId, compra, etapa, estado }: Omit<PropsLinha, "somenteLeitura">) {
  // Antes de Planejamento e compras o pedido ainda não pode ser feito (o
  // servidor recusa também): texto no lugar do botão, para explicar.
  const acao = acaoDaCompra(estado);
  if (acao === "aguardando") {
    return <p className="flex-1 self-center text-sm text-muted min-[900px]:max-w-40">Pedido a partir de Planejamento e compras</p>;
  }
  if (acao === "pedido") {
    return (
      <div className="flex-1 min-[900px]:flex-none">
        <FormularioCompra
          acao={registrarPedido.bind(null, obraId, compra.id)}
          id={`pedido-${compra.id}`}
          rotuloBotao="Pedido feito"
          ocultos={{ etapaVista: etapa, pedidoVisto: "" }}
        />
      </div>
    );
  }
  if (acao === "chegada") {
    return (
      <div className="flex-1 min-[900px]:flex-none">
        <FormularioCompra
          acao={registrarChegadaHoje.bind(null, obraId, compra.id)}
          id={`chegou-${compra.id}`}
          rotuloBotao="Marcar chegada"
          ocultos={{ etapaVista: etapa, chegadaVista: "" }}
        />
      </div>
    );
  }
  // Chegou: nada a fazer (corrigir ou desfazer ficam no menu ⋯).
  return <div className="flex-1 min-[900px]:flex-none" />;
}

// Menu ⋯: <details> nativo (abre e fecha sem JavaScript, funciona pelo
// teclado). Cada opção é um formulário pequeno, igual aos de antes.
function MenuMaisAcoes({
  obraId,
  compra,
  etapa,
  somenteValor,
}: {
  obraId: string;
  compra: CompraNaObra;
  etapa: Etapa;
  somenteValor: boolean; // obra concluída: o menu tem só "Valor da compra"
}) {
  const nome = compra.nomeMaterial;
  return (
    <MenuMais rotulo={`Mais ações: ${nome}`}>
        {!somenteValor && compra.pedido && pedidoLiberado(etapa) && (
          <Opcao titulo="Corrigir pedido">
            <FormularioCompra
              acao={corrigirPedido.bind(null, obraId, compra.id)}
              id={`corrigir-pedido-${compra.id}`}
              rotuloBotao="Salvar pedido"
              ocultos={{ etapaVista: etapa, pedidoVisto: compra.pedido }}
              data={{ rotulo: `Data do pedido de ${nome}`, valorInicial: compra.pedido }}
            />
          </Opcao>
        )}
        {!somenteValor && compra.pedido && (
          <Opcao titulo={compra.chegada ? "Corrigir chegada" : "Chegou em outra data"}>
            <FormularioCompra
              acao={registrarChegada.bind(null, obraId, compra.id)}
              id={`chegada-${compra.id}`}
              rotuloBotao="Salvar chegada"
              ocultos={{ etapaVista: etapa, chegadaVista: compra.chegada ?? "" }}
              data={{ rotulo: `Data de chegada de ${nome}`, valorInicial: compra.chegada ?? "" }}
            />
          </Opcao>
        )}
        <Opcao titulo="Valor da compra">
          <FormularioCompra
            acao={definirValorCompra.bind(null, obraId, compra.id)}
            id={`valor-${compra.id}`}
            rotuloBotao="Salvar valor"
            ocultos={{ etapaVista: etapa, valorVisto: compra.valor ?? "" }}
            valor={{ rotulo: `Valor da compra de ${nome} (R$)`, valorInicial: compra.valor ? valorParaCampo(compra.valor) : "" }}
          />
          <p className="text-xs text-muted">Deixe vazio para tirar o valor.</p>
        </Opcao>
        {!somenteValor && (
          <Opcao titulo="Ajustar data de iniciar">
            <FormularioCompra
              acao={ajustarDataIniciar.bind(null, obraId, compra.id)}
              id={`ajuste-${compra.id}`}
              rotuloBotao="Ajustar"
              ocultos={{ etapaVista: etapa, ajustadaVista: compra.ajustada ?? "" }}
              data={{
                rotulo: `Nova data de iniciar a compra de ${nome}`,
                valorInicial: compra.ajustada ?? compra.dataIniciar ?? "",
              }}
            />
            {compra.ajustada && (
              <FormularioCompra
                acao={voltarAoCalculo.bind(null, obraId, compra.id)}
                id={`voltar-${compra.id}`}
                rotuloBotao="Voltar ao cálculo automático"
                variante="secundario"
                ocultos={{ etapaVista: etapa, ajustadaVista: compra.ajustada }}
              />
            )}
          </Opcao>
        )}
        {/* Desfazer: por último, separados (são as ações que apagam uma data). */}
        {!somenteValor && (compra.chegada || compra.pedido) && (
          <div className="flex flex-col gap-2 border-t border-line pt-3">
            {compra.chegada && (
              <FormularioCompra
                acao={desfazerChegada.bind(null, obraId, compra.id)}
                id={`desfazer-chegada-${compra.id}`}
                rotuloBotao="Desfazer chegada"
                variante="secundario"
                ocultos={{ etapaVista: etapa, chegadaVista: compra.chegada }}
              />
            )}
            {compra.pedido && (
              <FormularioCompra
                acao={desfazerPedido.bind(null, obraId, compra.id)}
                id={`desfazer-pedido-${compra.id}`}
                rotuloBotao="Desfazer pedido"
                variante="secundario"
                ocultos={{ etapaVista: etapa, pedidoVisto: compra.pedido }}
              />
            )}
          </div>
        )}
    </MenuMais>
  );
}

// Aviso que NÃO bloqueia (DESIGN.md): bolinha warning + texto warning-text.
function Aviso({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <p className={`flex items-start gap-2 text-sm font-semibold text-warning-text ${className}`}>
      <span className="mt-1.5 size-2 shrink-0 rounded-full bg-warning" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}
