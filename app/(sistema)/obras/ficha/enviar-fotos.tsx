"use client";

// "Adicionar fotos" da aba Fotos (Etapa 4; mockups docs/mockups/fotos/08 a 13).
//
// 1. O botão abre o seletor do sistema: <input type="file" accept="image/*"
//    multiple>, SEM capture, para o celular oferecer a câmera ou a galeria.
// 2. As fotos escolhidas aparecem numa gaveta (<dialog> nativo, como a
//    "Editar dados"), com a etapa já marcada com a etapa atual da obra.
// 3. "Enviar": uma foto por vez, reduzida no navegador (lado maior 1.600 px,
//    sem metadados) e enviada por XMLHttpRequest para a rota
//    /api/obras/<id>/fotos, que mostra o progresso real e confere tudo de novo.
// 4. Tudo certo: a gaveta fecha e a galeria é relida. Alguma falhou: as
//    outras já estão salvas, e "Tentar de novo" reenvia só as que falharam.

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Botao } from "@/components/botao";
import { classeSelect } from "@/components/campo";
import { IconeAlerta, IconeCamera, IconeCheck, IconeFechar, IconeMais } from "@/components/icones";
import {
  ERRO_HEIC,
  conferirEscolhido,
  ehErroEnvio,
  ehHeic,
  mensagemDoErro,
  separarEscolhidas,
  textoDoTamanho,
} from "@/lib/fotos/envio";
import { hrefDaGaleria } from "@/lib/fotos/galeria";
import { LADO_FOTO } from "@/lib/fotos/reduzir";
import { reduzirFoto } from "@/lib/fotos/reduzir-no-navegador";
import { ETAPAS, type Etapa } from "@/lib/obras/etapas";

type EstadoItem = "pronta" | "reduzindo" | "enviando" | "enviada" | "falhou" | "recusada";

type Item = {
  chave: string;
  arquivo: File;
  previa: string; // URL local (object URL) só para a miniatura da lista
  estado: EstadoItem;
  progresso: number; // 0 a 100, durante o envio
  erro?: string;
  tamanhoFinal?: number;
};

type Fase = "preparar" | "enviando" | "terminado";

let contador = 0;
const novaChave = () => `f${++contador}`;

// Envia uma foto já reduzida. Resolve com null (deu certo) ou a mensagem de erro.
function enviar(
  obraId: string,
  etapa: Etapa,
  foto: Blob,
  miniatura: Blob,
  aoProgredir: (porcento: number) => void,
  guardarXhr: (xhr: XMLHttpRequest | null) => void,
): Promise<{ erro: string | null; semLogin?: boolean }> {
  return new Promise((resolver) => {
    const corpo = new FormData();
    corpo.set("etapa", etapa);
    corpo.set("foto", foto, "foto.jpg");
    corpo.set("miniatura", miniatura, "miniatura.jpg");
    const xhr = new XMLHttpRequest();
    guardarXhr(xhr);
    xhr.open("POST", `/api/obras/${obraId}/fotos`);
    xhr.responseType = "json";
    xhr.upload.onprogress = (evento) => {
      if (evento.lengthComputable) aoProgredir(Math.round((evento.loaded / evento.total) * 100));
    };
    xhr.onload = () => {
      guardarXhr(null);
      // Sessão vencida: o proxy redireciona para /login (a resposta vira a
      // página de login) ou a rota responde 401.
      if (xhr.status === 401 || xhr.responseURL.includes("/login")) {
        resolver({ erro: mensagemDoErro("sem_login"), semLogin: true });
        return;
      }
      if (xhr.status === 201) {
        resolver({ erro: null });
        return;
      }
      const codigo = (xhr.response as { erro?: unknown } | null)?.erro;
      resolver({ erro: mensagemDoErro(ehErroEnvio(codigo) ? codigo : "falha") });
    };
    xhr.onerror = () => {
      guardarXhr(null);
      resolver({ erro: mensagemDoErro("falha") });
    };
    xhr.onabort = () => {
      guardarXhr(null);
      resolver({ erro: "Envio cancelado." });
    };
    xhr.send(corpo);
  });
}

export function EnviarFotos({ obraId, etapaAtual, rotulo = "Adicionar fotos", larguraTotal = false }: {
  obraId: string;
  etapaAtual: Etapa;
  rotulo?: string;
  larguraTotal?: boolean;
}) {
  const router = useRouter();
  const id = useId();
  const entrada = useRef<HTMLInputElement>(null);
  const dialogo = useRef<HTMLDialogElement>(null);
  const xhrAtual = useRef<XMLHttpRequest | null>(null);
  const cancelado = useRef(false);
  const [itens, setItens] = useState<Item[]>([]);
  const [etapa, setEtapa] = useState<Etapa>(etapaAtual);
  const [fase, setFase] = useState<Fase>("preparar");
  const [aviso, setAviso] = useState<string | null>(null);

  // Durante o envio, sair da página perderia as fotos que ainda não subiram.
  useEffect(() => {
    if (fase !== "enviando") return;
    const avisar = (evento: BeforeUnloadEvent) => evento.preventDefault();
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [fase]);

  function atualizar(chave: string, mudanca: Partial<Item>) {
    setItens((atuais) => atuais.map((item) => (item.chave === chave ? { ...item, ...mudanca } : item)));
  }

  function escolher(lista: FileList | null) {
    if (!lista || lista.length === 0) return;
    const { aceitas, deFora } = separarEscolhidas(Array.from(lista), itens.length);
    const novos: Item[] = aceitas.map((arquivo) => {
      const erro = conferirEscolhido(arquivo);
      return {
        chave: novaChave(),
        arquivo,
        previa: URL.createObjectURL(arquivo),
        estado: erro ? "recusada" : "pronta",
        progresso: 0,
        erro: erro ?? undefined,
      };
    });
    setItens((atuais) => [...atuais, ...novos]);
    setAviso(deFora > 0 ? `Dá para enviar até 20 fotos por vez: ${deFora === 1 ? "1 ficou" : `${deFora} ficaram`} de fora.` : null);
    setFase("preparar");
    if (!dialogo.current?.open) dialogo.current?.showModal();
  }

  function tirar(chave: string) {
    setItens((atuais) => {
      const item = atuais.find((i) => i.chave === chave);
      if (item) URL.revokeObjectURL(item.previa);
      return atuais.filter((i) => i.chave !== chave);
    });
  }

  function limparEFechar() {
    itens.forEach((item) => URL.revokeObjectURL(item.previa));
    setItens([]);
    setAviso(null);
    setFase("preparar");
    setEtapa(etapaAtual);
    dialogo.current?.close();
  }

  async function enviarTodas() {
    cancelado.current = false;
    setFase("enviando");
    setAviso(null);
    // As que faltam: as prontas e as que falharam antes (as recusadas não mudam).
    const fila = itens.filter((item) => item.estado === "pronta" || item.estado === "falhou");
    let falhas = 0;
    for (const item of fila) {
      if (cancelado.current) break;
      atualizar(item.chave, { estado: "reduzindo", progresso: 0, erro: undefined });
      let reduzida;
      try {
        reduzida = await reduzirFoto(item.arquivo);
      } catch {
        falhas += 1;
        atualizar(item.chave, {
          estado: "recusada",
          erro: ehHeic(item.arquivo) ? ERRO_HEIC : "Não deu para abrir esta foto.",
        });
        continue;
      }
      atualizar(item.chave, { estado: "enviando", tamanhoFinal: reduzida.foto.size });
      const resultado = await enviar(
        obraId,
        etapa,
        reduzida.foto,
        reduzida.miniatura,
        (porcento) => atualizar(item.chave, { progresso: porcento }),
        (xhr) => (xhrAtual.current = xhr),
      );
      if (resultado.erro) {
        falhas += 1;
        atualizar(item.chave, { estado: "falhou", erro: resultado.erro });
        if (resultado.semLogin) break;
      } else {
        atualizar(item.chave, { estado: "enviada", progresso: 100 });
      }
    }
    // A galeria mostra as que subiram, mesmo se alguma falhou.
    router.refresh();
    if (falhas === 0 && !cancelado.current) {
      itens.forEach((item) => URL.revokeObjectURL(item.previa));
      setItens([]);
      setFase("preparar");
      dialogo.current?.close();
      router.replace(hrefDaGaleria(obraId, null, 1, "fotos", { fotos: "1" }), { scroll: false });
      return;
    }
    setFase("terminado");
  }

  function cancelarEnvio() {
    cancelado.current = true;
    xhrAtual.current?.abort();
  }

  const pendentes = itens.filter((item) => item.estado === "pronta" || item.estado === "falhou").length;
  const enviadas = itens.filter((item) => item.estado === "enviada").length;
  const comErro = itens.filter((item) => item.estado === "falhou" || item.estado === "recusada");
  const naFila = itens.filter((item) => item.estado !== "recusada").length;
  const atual = itens.find((item) => item.estado === "enviando" || item.estado === "reduzindo");
  const progressoGeral = naFila === 0 ? 0 : Math.round(((enviadas + (atual ? atual.progresso / 100 : 0)) / naFila) * 100);
  const tamanhoTotal = itens.filter((i) => i.estado !== "recusada").reduce((soma, i) => soma + i.arquivo.size, 0);
  const idTitulo = `${id}-titulo`;
  const idEtapa = `${id}-etapa`;

  return (
    <>
      <Botao
        onClick={() => entrada.current?.click()}
        icone={<IconeMais />}
        className={larguraTotal ? "w-full" : "w-full min-[900px]:w-auto"}
      >
        {rotulo}
      </Botao>
      {/* O seletor do sistema. Sem "capture": no celular, a pessoa escolhe
          entre tirar a foto na hora ou pegar da galeria. */}
      <input
        ref={entrada}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(evento) => {
          escolher(evento.currentTarget.files);
          // Limpa para a mesma foto poder ser escolhida de novo.
          evento.currentTarget.value = "";
        }}
      />

      <dialog
        ref={dialogo}
        aria-labelledby={idTitulo}
        // Esc não fecha no meio do envio (as fotos parariam pela metade).
        onCancel={(evento) => {
          if (fase === "enviando") evento.preventDefault();
          else {
            evento.preventDefault();
            limparEFechar();
          }
        }}
        className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-[480px] flex-col overscroll-contain bg-surface p-0 text-ink shadow-xl backdrop:bg-ink/50 open:flex"
      >
        <div className="flex items-center justify-between gap-4 border-b border-line px-4 py-3 min-[900px]:px-6 min-[900px]:py-4">
          <h2 id={idTitulo} className="text-xl font-semibold">
            Adicionar fotos
          </h2>
          <button
            type="button"
            onClick={limparEFechar}
            disabled={fase === "enviando"}
            aria-label="Fechar"
            className="flex size-11 shrink-0 items-center justify-center rounded-lg text-ink hover:bg-bg focus-visible:outline-2 focus-visible:outline-bronze disabled:opacity-40"
          >
            <IconeFechar className="size-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 min-[900px]:px-6 min-[900px]:py-5">
          {fase === "preparar" ? (
            <>
              <label htmlFor={idEtapa} className="mb-1.5 block text-sm font-semibold">
                Etapa das fotos
              </label>
              <select
                id={idEtapa}
                value={etapa}
                onChange={(evento) => setEtapa(evento.currentTarget.value as Etapa)}
                className={classeSelect}
                aria-describedby={`${idEtapa}-ajuda`}
              >
                {ETAPAS.map(({ id: valor, rotulo: nome }) => (
                  <option key={valor} value={valor}>
                    {nome}
                  </option>
                ))}
              </select>
              <p id={`${idEtapa}-ajuda`} className="mt-1.5 text-sm text-muted">
                Já vem com a etapa atual da obra. Vale para todas as fotos deste envio; depois dá para mudar uma a uma.
              </p>
              <div className="mt-4 rounded-lg bg-bg px-3.5 py-3 text-sm">
                <p className="font-semibold tabular-nums">
                  {naFila === 1 ? "1 foto selecionada" : `${naFila} fotos selecionadas`}
                  {naFila > 0 && ` · ${textoDoTamanho(tamanhoTotal)}`}
                </p>
                <p className="mt-0.5 text-muted">
                  Antes do envio, cada foto é reduzida (lado maior de {LADO_FOTO.toLocaleString("pt-BR")} px) e perde a
                  localização do GPS.
                </p>
              </div>
            </>
          ) : fase === "enviando" ? (
            <div role="status" className="rounded-lg bg-bg px-3.5 py-3 text-sm">
              <p>
                <span className="font-semibold tabular-nums">
                  Enviando {Math.min(enviadas + 1, naFila)} de {naFila}…
                </span>{" "}
                Não feche esta página.
              </p>
              <Barra porcento={progressoGeral} alta />
            </div>
          ) : (
            comErro.length > 0 && (
              <div role="alert" className="flex gap-2.5 rounded-lg border border-danger/30 bg-danger/5 px-3.5 py-3 text-sm">
                <IconeAlerta className="mt-0.5 size-[18px] shrink-0 text-danger" />
                <div>
                  <p className="font-semibold text-danger">
                    {comErro.length === 1 ? "1 foto não foi enviada." : `${comErro.length} fotos não foram enviadas.`}
                  </p>
                  <p className="mt-0.5">
                    {enviadas === 1 ? "A outra foi salva." : enviadas > 1 ? `As outras ${enviadas} foram salvas.` : "Nenhuma foi salva."}{" "}
                    O motivo aparece em cada uma.
                  </p>
                </div>
              </div>
            )
          )}
          {fase !== "preparar" && (
            <p className="mt-3 text-sm text-muted">
              Etapa: <span className="font-semibold text-ink">{ETAPAS.find((e) => e.id === etapa)?.rotulo}</span>
            </p>
          )}
          {aviso && <p className="mt-3 text-sm font-semibold text-warning-text">{aviso}</p>}

          <ul aria-label="Fotos do envio" className="mt-4 border-b border-line">
            {itens.map((item) => (
              <LinhaItem key={item.chave} item={item} podeTirar={fase === "preparar"} aoTirar={() => tirar(item.chave)} />
            ))}
          </ul>

          {fase === "preparar" && (
            <Botao variante="secundario" icone={<IconeMais />} className="mt-3 w-full" onClick={() => entrada.current?.click()}>
              Escolher mais fotos
            </Botao>
          )}
        </div>

        <div className="flex gap-2.5 border-t border-line px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] min-[900px]:justify-end min-[900px]:px-6 min-[900px]:py-4 [&>*]:flex-1 min-[900px]:[&>*]:flex-none">
          {fase === "preparar" && (
            <>
              <Botao variante="secundario" onClick={limparEFechar}>
                Cancelar
              </Botao>
              <Botao icone={<IconeCamera />} onClick={enviarTodas} disabled={pendentes === 0}>
                {pendentes === 1 ? "Enviar 1 foto" : `Enviar ${pendentes} fotos`}
              </Botao>
            </>
          )}
          {fase === "enviando" && (
            <Botao variante="secundario" onClick={cancelarEnvio}>
              Cancelar envio
            </Botao>
          )}
          {fase === "terminado" && (
            <>
              <Botao variante="secundario" onClick={limparEFechar}>
                Fechar
              </Botao>
              {pendentes > 0 && <Botao onClick={enviarTodas}>Tentar de novo</Botao>}
            </>
          )}
        </div>
      </dialog>
    </>
  );
}

function Barra({ porcento, alta = false }: { porcento: number; alta?: boolean }) {
  return (
    <div className={`mt-2 overflow-hidden rounded-full bg-line ${alta ? "h-2" : "h-1.5"}`} aria-hidden="true">
      <div className="h-full bg-bronze" style={{ width: `${porcento}%` }} />
    </div>
  );
}

function LinhaItem({ item, podeTirar, aoTirar }: { item: Item; podeTirar: boolean; aoTirar: () => void }) {
  const nome = item.arquivo.name || "Foto";
  let detalhe: string = textoDoTamanho(item.arquivo.size);
  if (item.estado === "reduzindo") detalhe = "Reduzindo…";
  if (item.estado === "enviando") detalhe = "Enviando…";
  if (item.estado === "enviada" && item.tamanhoFinal) detalhe = textoDoTamanho(item.tamanhoFinal);
  if ((item.estado === "falhou" || item.estado === "recusada") && item.erro) detalhe = item.erro;

  return (
    <li className="grid grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-3 border-t border-line py-2.5">
      {/* A prévia usa o arquivo original, só neste aparelho (nada sai daqui
          antes do envio). HEIC fora do Safari não aparece: a imagem some
          (sem o ícone de imagem quebrada) e fica o fundo bege. */}
      <span className="block h-12 w-16 shrink-0 rounded-md bg-bronze-soft">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.previa}
          alt=""
          width={64}
          height={48}
          onError={(evento) => (evento.currentTarget.style.visibility = "hidden")}
          className="h-12 w-16 rounded-md object-cover"
        />
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{nome}</p>
        <p className={`text-sm ${item.estado === "falhou" || item.estado === "recusada" ? "text-danger" : "text-muted"}`}>
          {detalhe}
        </p>
        {item.estado === "enviando" && <Barra porcento={item.progresso} />}
      </div>
      {podeTirar ? (
        <button
          type="button"
          onClick={aoTirar}
          aria-label={`Tirar ${nome} da lista`}
          className="flex size-11 items-center justify-center rounded-lg text-muted hover:bg-bg hover:text-ink focus-visible:outline-2 focus-visible:outline-bronze"
        >
          <IconeFechar className="size-5" />
        </button>
      ) : (
        <EstadoDoItem item={item} />
      )}
    </li>
  );
}

function EstadoDoItem({ item }: { item: Item }) {
  if (item.estado === "enviada")
    return (
      <span className="flex items-center gap-1.5 text-sm font-semibold text-success">
        <IconeCheck className="size-4" />
        Enviada
      </span>
    );
  if (item.estado === "falhou" || item.estado === "recusada")
    return (
      <span className="flex items-center gap-1.5 text-sm font-semibold text-danger">
        <IconeAlerta className="size-4" />
        {item.estado === "falhou" ? "Falhou" : "Recusada"}
      </span>
    );
  if (item.estado === "enviando")
    return <span className="text-sm font-semibold text-muted tabular-nums">{item.progresso}%</span>;
  if (item.estado === "reduzindo") return <span className="text-sm text-muted">Reduzindo</span>;
  return <span className="text-sm text-muted">Na fila</span>;
}
