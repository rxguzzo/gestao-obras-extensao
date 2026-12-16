"use client";

// Formulário de obra, usado no cadastro e na edição (quem chama escolhe a
// action e os valores iniciais). A etapa NÃO faz parte deste formulário:
// ela muda só pelas actions próprias (actions-etapa.ts).

import { useActionState, type ReactNode } from "react";
import { Botao } from "@/components/botao";
import { classeCampo, classeSelect } from "@/components/campo";
import { numeroEtapa, type Etapa } from "@/lib/obras/etapas";
import type { Comparacao, EntradaRealizadas, ErrosRealizadas } from "@/lib/obras/realizado";
import { MENSAGEM_CONCLUIDA } from "@/lib/obras/regras-etapa";
import { LIMITE_ENDERECO, type EntradaObra, type ErrosObra } from "@/lib/obras/validacao";
import type { EstadoFormularioObra } from "./actions";
import { LinhaComparacao } from "./comparacao";

type Props = {
  acao: (estado: EstadoFormularioObra, formData: FormData) => Promise<EstadoFormularioObra>;
  valoresIniciais: EntradaObra;
  clientes: { id: string; nome: string }[];
  // Conteúdo extra à esquerda do rodapé (na edição: o "Corrigir etapa").
  rodape?: ReactNode;
  // Só na edição: a etapa que a pessoa está vendo (vai num campo oculto; o
  // servidor julga as regras de coerência com ela e só grava se o banco
  // ainda estiver nela).
  etapa?: Etapa;
  // Obra concluída: tudo desabilitado, com o aviso de como reabrir.
  somenteLeitura?: boolean;
  // Só na edição (Tarefa 4c-3): as datas realizadas salvas e a comparação
  // com o planejado (mostrada embaixo de cada campo).
  valoresRealizados?: EntradaRealizadas;
  comparacoes?: { producao?: Comparacao; entrega?: Comparacao };
  // Tarefa 6b: dentro da gaveta da ficha, sem a moldura de card (a gaveta já é a moldura).
  semCartao?: boolean;
};

// id do <form>: o botão "Salvar" fica FORA dele (ver o rodapé) e se liga
// ao formulário por este id.
const ID_FORMULARIO = "formulario-obra";

const DATAS: { campo: keyof EntradaObra; rotulo: string; ajuda: string; obrigatorio?: string }[] = [
  { campo: "dataContramarco", rotulo: "Contramarco", ajuda: "Entrega do contramarco na obra" },
  { campo: "dataMedicao", rotulo: "Medição técnica", ajuda: "A partir dela conta o prazo" },
  { campo: "dataInicioProducao", rotulo: "Início da produção", ajuda: "Planejado. Base para calcular as compras." },
  { campo: "dataEntrega", rotulo: "Entrega", ajuda: "Compromisso do contrato.", obrigatorio: "obrigatória" },
];

// Datas realizadas (Tarefa 4c-3): aparecem só a partir da etapa em que existem.
const REALIZADAS: {
  campo: keyof EntradaRealizadas;
  rotulo: string;
  ajuda: string;
  aPartirDe: Etapa;
  comparacao: "producao" | "entrega";
}[] = [
  {
    campo: "dataInicioProducaoReal",
    rotulo: "Produção começou em",
    ajuda: "Quando a produção começou de fato.",
    aPartirDe: "producao",
    comparacao: "producao",
  },
  {
    campo: "dataEntregaReal",
    rotulo: "Entregue em",
    ajuda: "Quando a obra foi entregue de fato.",
    aPartirDe: "instalacao",
    comparacao: "entrega",
  },
];

export function FormularioObra({
  acao,
  valoresIniciais,
  clientes,
  rodape,
  etapa,
  somenteLeitura = false,
  valoresRealizados,
  comparacoes,
  semCartao = false,
}: Props) {
  const [estado, acaoDoForm, enviando] = useActionState(acao, {
    erros: {},
    erroGeral: null,
    valores: valoresIniciais,
    realizadas: valoresRealizados,
  });
  const { erros, valores } = estado;
  const errosRealizadas: ErrosRealizadas = estado.errosRealizadas ?? {};
  // Quais campos realizados aparecem: só na edição e a partir da etapa certa.
  const realizadasVisiveis = etapa ? REALIZADAS.filter((item) => numeroEtapa(etapa) >= numeroEtapa(item.aPartirDe)) : [];

  return (
    // O card é uma <div>, e não o próprio <form>, porque o rodapé tem outro
    // formulário (o "Corrigir etapa") e HTML não permite <form> dentro de <form>.
    <div
      className={
        semCartao
          ? "flex flex-col gap-6"
          : "flex flex-[999_1_560px] flex-col gap-6 rounded-xl border border-line bg-surface p-6"
      }
    >
      {/* noValidate: as mensagens de erro vêm todas do servidor, em português. */}
      <form id={ID_FORMULARIO} action={acaoDoForm} noValidate className="flex flex-col gap-6">
        {estado.erroGeral && (
          <p role="alert" className="rounded-lg border border-danger p-3 text-sm font-semibold text-danger">
            {estado.erroGeral}
          </p>
        )}

        {somenteLeitura && (
          <p role="status" className="flex items-center gap-2 rounded-lg border border-warning p-3 text-sm font-semibold text-warning-text">
            <span className="size-2 shrink-0 rounded-full bg-warning" aria-hidden="true" />
            {MENSAGEM_CONCLUIDA}
          </p>
        )}
        {etapa && <input type="hidden" name="etapaVista" value={etapa} />}

        {/* <fieldset disabled> desabilita de uma vez todos os campos de dentro
            (obra concluída). min-w-0: o fieldset tem largura mínima própria
            no navegador e, sem isso, estoura a coluna no celular. */}
        <fieldset disabled={somenteLeitura} className="flex min-w-0 flex-col gap-6">
          <Grupo legenda="Cliente e local">
            <Campo id="clienteId" rotulo="Cliente" erro={erros.clienteId} obrigatorio="obrigatório">
              {/* Por que a key? Depois de cada envio, o React chama form.reset(), que
                  devolve cada campo ao seu valor padrão. Nos <input>, o React
                  atualiza esse padrão com os valores devolvidos pela action. No
                  <select>, o defaultValue só marca a opção na PRIMEIRA montagem:
                  sem a key, depois de um erro de validação o cliente escolhido
                  voltava para "Escolha o cliente". Com a key, o <select> é recriado
                  quando o cliente devolvido muda, já com a opção certa marcada. */}
              <select
                key={`cliente-${valores.clienteId}`}
                id="clienteId"
                name="clienteId"
                defaultValue={valores.clienteId}
                aria-required="true"
                {...ariaErro("clienteId", erros)}
                className={classeSelect}
              >
                <option value="">Escolha o cliente</option>
                {clientes.map((cliente) => (
                  <option key={cliente.id} value={cliente.id}>
                    {cliente.nome}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo id="endereco" rotulo="Endereço da obra" erro={erros.endereco} obrigatorio="obrigatório">
              <input
                id="endereco"
                name="endereco"
                type="text"
                autoComplete="off"
                maxLength={LIMITE_ENDERECO}
                defaultValue={valores.endereco}
                aria-required="true"
                {...ariaErro("endereco", erros)}
                className={classeCampo}
              />
            </Campo>
          </Grupo>

          <Grupo legenda="Valor">
            <Campo id="valor" rotulo="Valor fechado" erro={erros.valor} obrigatorio="obrigatório">
              {/* O "R$" é um prefixo fixo: a pessoa digita só o número. A borda
                  fica no contêiner; has-[...] pinta de vermelho quando há erro. */}
              <div className="flex h-11 max-w-[280px] overflow-hidden rounded-lg border border-line bg-surface focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-bronze has-[[aria-invalid=true]]:border-danger">
                <span className="flex items-center border-r border-line bg-bg px-3 text-muted" aria-hidden="true">
                  R$
                </span>
                <input
                  id="valor"
                  name="valor"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="12.500,00"
                  defaultValue={valores.valor}
                  aria-required="true"
                  {...ariaErro("valor", erros)}
                  className="min-w-0 flex-1 bg-transparent px-3 text-base tabular-nums text-ink outline-none"
                />
              </div>
            </Campo>
          </Grupo>

          <Grupo legenda="Datas">
            {/* auto-fit + minmax(220px): quantas colunas couberem, cada uma com pelo menos 220px. */}
            <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
              {DATAS.map(({ campo, rotulo, ajuda, obrigatorio }) => (
                <Campo key={campo} id={campo} rotulo={rotulo} erro={erros[campo]} ajuda={ajuda} obrigatorio={obrigatorio}>
                  <input
                    id={campo}
                    name={campo}
                    type="date"
                    defaultValue={valores[campo]}
                    aria-required={obrigatorio ? "true" : undefined}
                    {...ariaErro(campo, erros, ajuda)}
                    className={`${classeCampo} tabular-nums`}
                  />
                </Campo>
              ))}
            </div>

            {/* O que aconteceu de fato. O planejado acima nunca muda por causa
                disto (a entrega é o contrato). Embaixo de cada campo, a
                comparação com o planejado, calculada com o que está salvo. */}
            {realizadasVisiveis.length > 0 && (
              <div className="grid gap-4 border-t border-line pt-4 [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
                {realizadasVisiveis.map(({ campo, rotulo, ajuda, comparacao }) => {
                  const linha = comparacoes?.[comparacao];
                  return (
                    <Campo
                      key={campo}
                      id={campo}
                      rotulo={rotulo}
                      erro={errosRealizadas[campo]}
                      ajuda={linha ? <LinhaComparacao comparacao={linha} /> : ajuda}
                      obrigatorio="obrigatória"
                    >
                      <input
                        id={campo}
                        name={campo}
                        type="date"
                        defaultValue={estado.realizadas?.[campo] ?? ""}
                        aria-required="true"
                        {...ariaCampo(campo, Boolean(errosRealizadas[campo]))}
                        className={`${classeCampo} tabular-nums`}
                      />
                    </Campo>
                  );
                })}
              </div>
            )}
          </Grupo>

          {/* Só aparece quando o servidor pede (obra nova com entrega antes de
              hoje). Fica DENTRO do <form> para o checkbox ir junto no envio. */}
          {estado.confirmarEntrega && (
            <div role="alert" className="flex flex-col gap-3 rounded-lg border border-warning bg-surface p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-warning-text">
                <span className="size-2 shrink-0 rounded-full bg-warning" aria-hidden="true" />
                A entrega é antes de hoje. Confirma?
              </p>
              <label className="flex min-h-11 items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  name="confirmaEntregaPassada"
                  value="sim"
                  className="size-5 accent-ink focus-visible:outline-2 focus-visible:outline-bronze"
                />
                Sim, a entrega é antes de hoje
              </label>
            </div>
          )}
        </fieldset>
      </form>

      {/* Rodapé, fora do <form> principal. O "Salvar" usa o atributo HTML
          form="formulario-obra" para enviar aquele formulário mesmo estando
          fora dele. Assim o "Corrigir etapa" pode ser um <form> separado, e a
          etapa nunca é enviada junto com o "Salvar". */}
      <div
        className={`flex flex-col gap-4 border-t border-line pt-5 sm:flex-row sm:items-start ${
          rodape ? "sm:justify-between" : "sm:justify-end"
        }`}
      >
        {rodape}
        <Botao type="submit" form={ID_FORMULARIO} disabled={enviando || somenteLeitura} className="w-full sm:w-auto">
          {enviando ? "Salvando…" : "Salvar"}
        </Botao>
      </div>
    </div>
  );
}

// aria-invalid + aria-describedby: o leitor de tela lê o erro (ou a ajuda)
// junto com o campo.
function ariaErro(campo: keyof EntradaObra, erros: ErrosObra, ajuda?: string) {
  if (erros[campo]) return { "aria-invalid": true, "aria-describedby": `erro-${campo}` } as const;
  return ajuda ? { "aria-describedby": `ajuda-${campo}` } : {};
}

// Mesma ideia do ariaErro, para os campos realizados (que sempre têm ajuda).
function ariaCampo(campo: string, temErro: boolean) {
  if (temErro) return { "aria-invalid": true, "aria-describedby": `erro-${campo}` } as const;
  return { "aria-describedby": `ajuda-${campo}` };
}

function Grupo({ legenda, children }: { legenda: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="mb-4 text-xs font-semibold uppercase tracking-wider text-muted">{legenda}</legend>
      {children}
    </fieldset>
  );
}

type PropsCampo = {
  id: string;
  rotulo: string;
  erro?: string;
  // Texto simples (cinza) ou um conteúdo pronto, como a linha de comparação.
  ajuda?: ReactNode;
  // Texto do marcador no rótulo, no mesmo estilo do formulário de clientes:
  // "obrigatório" ou "obrigatória", para concordar com o nome do campo
  // ("Cliente (obrigatório)", "Entrega (obrigatória)"). Sem texto, o campo
  // é opcional. (O aria-required vai no próprio campo, para o leitor de tela.)
  obrigatorio?: string;
  children: ReactNode;
};

function Campo(props: PropsCampo) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={props.id} className="text-sm font-semibold">
        {props.rotulo}
        {props.obrigatorio && <span className="font-normal text-muted"> ({props.obrigatorio})</span>}
      </label>
      {props.children}
      {props.erro ? (
        <p id={`erro-${props.id}`} className="text-sm font-semibold text-danger">
          {props.erro}
        </p>
      ) : (
        props.ajuda &&
        (typeof props.ajuda === "string" ? (
          <p id={`ajuda-${props.id}`} className="text-sm text-muted">
            {props.ajuda}
          </p>
        ) : (
          <div id={`ajuda-${props.id}`}>{props.ajuda}</div>
        ))
      )}
    </div>
  );
}
