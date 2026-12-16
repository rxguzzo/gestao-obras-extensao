import Link from "next/link";
import { IconeSetaEsquerda } from "@/components/icones";
import type { imagemDaObra } from "@/lib/fotos/capa";
import { proximaEtapa, rotuloEtapa, type Etapa } from "@/lib/obras/etapas";
import { textoDaSituacao, type Situacao } from "@/lib/obras/situacao";
import type { EstadoEtapa } from "../actions-etapa";
import { AvancarEtapa } from "../formularios-etapa";
import { SeloSituacao } from "../selo-situacao";
import { BotaoEditar } from "./gaveta";
import { LINK_TEXTO } from "@/components/link-texto";

// Cabeçalho da ficha (Tarefa 6b): cliente, selo da situação com o primeiro
// motivo, endereço, etapa atual e os dois botões ("Editar dados" e "Avançar para").
// Logo abaixo, ANTES do clique, a caixa "Falta para avançar".

type Props = {
  nomeCliente: string;
  endereco: string;
  etapa: Etapa;
  situacao: Situacao;
  acaoAvancar: (estado: EstadoEtapa, formData: FormData) => Promise<EstadoEtapa>;
  // O que falta para avançar (podeAvancar, com os dados do banco). Vazio = pode.
  faltando: string[];
  // Miniatura à esquerda do nome (Etapa 4): a capa ou, sem capa, a foto de
  // sempre (lib/fotos/capa.ts).
  imagem: ReturnType<typeof imagemDaObra>;
};

const ID_FALTANDO = "falta-para-avancar";

export function CabecalhoFicha({ nomeCliente, endereco, etapa, situacao, acaoAvancar, faltando, imagem }: Props) {
  const proxima = proximaEtapa(etapa);
  const bloqueado = Boolean(proxima) && faltando.length > 0;
  const texto = textoDaSituacao(situacao);
  // Entregue: o motivo é a própria linha "Entregue em ...", que aparece em
  // "Dados da obra"; aqui basta o selo.
  const entregue = situacao.tipo === "entregue_no_prazo" || situacao.tipo === "entregue_com_atraso";
  const motivos = entregue ? [] : situacao.motivos;

  return (
    // Margem negativa no topo: o respiro do <main> (24/32px) somado à área de
    // toque do "← Obras" (44px, texto no meio) deixava um vão grande abaixo da
    // barra do topo. Sobe o link sem diminuir a área de toque.
    <header className="-mt-3 mb-6 min-[900px]:-mt-5">
      <Link
        href="/obras"
        className={`inline-flex min-h-11 items-center gap-2 text-sm ${LINK_TEXTO}`}
      >
        <IconeSetaEsquerda className="size-4" />
        Obras
      </Link>

      <div className="mt-2 flex flex-col gap-4 min-[900px]:flex-row min-[900px]:items-end min-[900px]:justify-between">
        <div className="flex min-w-0 items-start gap-3 min-[900px]:items-center min-[900px]:gap-5">
        {/* Decorativa (alt vazio): o nome da obra vem logo ao lado. <img>
            e não <Image>: a capa é um link assinado que vence em 10 minutos. */}
        {imagem.src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imagem.src}
            alt=""
            width={112}
            height={84}
            className="size-16 shrink-0 rounded-[10px] border border-line bg-bronze-soft object-cover min-[900px]:h-[84px] min-[900px]:w-28 min-[900px]:rounded-xl"
          />
        ) : (
          // Sem capa: um quadro ink liso no mesmo tamanho.
          <div
            aria-hidden="true"
            className="size-16 shrink-0 rounded-[10px] border border-line bg-ink min-[900px]:h-[84px] min-[900px]:w-28 min-[900px]:rounded-xl"
          />
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h1 className="text-[28px] leading-tight font-bold break-words">{nomeCliente}</h1>
            <SeloSituacao texto={texto} />
          </div>
          {/* O motivo mais grave (ou quanto falta para a entrega), em texto. */}
          {texto.detalhe && (
            <p className={`mt-1 text-sm font-semibold ${texto.entregaVencida ? "text-danger" : ""}`}>{texto.detalhe}</p>
          )}
          <p className="mt-1 break-words text-muted">{endereco}</p>
          {/* A etapa fica no cabeçalho: visível em todas as abas. */}
          <p className="mt-1 text-sm">
            Etapa atual: <span className="font-semibold">{rotuloEtapa(etapa)}</span>
          </p>
          {/* Os outros motivos ficam recolhidos (<details> abre sem JavaScript). */}
          {motivos.length > 1 && (
            <details className="mt-1">
              <summary className={`inline-flex min-h-11 cursor-pointer items-center text-sm ${LINK_TEXTO}`}>
                Ver todos os motivos ({motivos.length})
              </summary>
              <ul className="mb-2 list-disc pl-5 text-sm">
                {motivos.map((motivo) => (
                  <li key={motivo}>{motivo}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
          <BotaoEditar variante="botao" />
          {/* Concluída: não há para onde avançar, então o botão some.
              key={etapa}: ver formularios-etapa.tsx. */}
          {proxima && (
            <AvancarEtapa
              key={etapa}
              acao={acaoAvancar}
              etapaAtual={etapa}
              rotuloProxima={rotuloEtapa(proxima)}
              idListaFaltando={bloqueado ? ID_FALTANDO : undefined}
            />
          )}
        </div>
      </div>

      {/* O que falta para avançar, ANTES do clique. Texto + bolinha de aviso
          (nunca só cor). O botão aponta para esta caixa com aria-describedby
          e continua com aria-disabled; o servidor recusa mesmo assim. */}
      {bloqueado && proxima && (
        <div id={ID_FALTANDO} className="mt-4 rounded-lg border border-warning bg-surface p-3 text-sm">
          <p className="flex items-center gap-2 font-semibold text-warning-text">
            <span className="size-2 shrink-0 rounded-full bg-warning" aria-hidden="true" />
            Falta para avançar para {rotuloEtapa(proxima)}:
          </p>
          <ul className="mt-1 list-disc pl-9 text-ink">
            {faltando.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      )}
    </header>
  );
}
