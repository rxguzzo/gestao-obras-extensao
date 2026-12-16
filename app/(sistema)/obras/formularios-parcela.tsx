"use client";

// Formulários pequenos da seção FINANCEIRO da ficha (Etapa 5). Um componente
// serve para todas as ações das parcelas: muda a action, os campos ocultos
// (o que a pessoa VIU, para a trava), os campos visíveis e o texto do botão.
// Componente de cliente por causa do useActionState (envio e erros).

import { useActionState, type ReactNode } from "react";
import { Botao } from "@/components/botao";
import { classeCampo } from "@/components/campo";
import type { EstadoParcela } from "./actions-parcelas";

type Acao = (estado: EstadoParcela, formData: FormData) => Promise<EstadoParcela>;

type Props = {
  acao: Acao;
  // id único na página: liga rótulos, campos e erros.
  id: string;
  rotuloBotao: string;
  // Texto curto do botão no celular (< 900px), ex.: "Receber". Com ele, o
  // nome completo vai no aria-label (o leitor de tela ouve a ação inteira).
  rotuloCurto?: string;
  rotuloAcessivel?: string; // aria-label do botão (ex.: "Registrar recebimento da parcela 2")
  variante?: "primario" | "secundario";
  // Ícone antes do texto do botão e classes extras (ex.: Excluir em vermelho).
  icone?: ReactNode;
  classeBotao?: string;
  ocultos?: Record<string, string>;
  // Valor e vencimento (adicionar e editar), com os valores iniciais.
  parcela?: { valor: string; vencimento: string };
  // Uma data só (recebida em outra data / corrigir o recebimento).
  data?: { rotulo: string; valorInicial: string };
};

const SEM_ERRO: EstadoParcela = { erro: null };

export function FormularioParcela({
  acao,
  id,
  rotuloBotao,
  rotuloCurto,
  rotuloAcessivel,
  variante = "primario",
  icone,
  classeBotao = "",
  ocultos,
  parcela,
  data,
}: Props) {
  const [estado, acaoDoForm, enviando] = useActionState(acao, SEM_ERRO);
  const erros = estado.erros ?? {};

  return (
    <form action={acaoDoForm} noValidate className="flex flex-col gap-2">
      {ocultos &&
        Object.entries(ocultos).map(([nome, valor]) => <input key={nome} type="hidden" name={nome} value={valor} />)}

      {parcela && (
        <div className="grid grid-cols-2 gap-2">
          <Campo id={`${id}-valor`} rotulo="Valor (R$)" erro={erros.valor}>
            <input
              id={`${id}-valor`}
              name="valor"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0,00"
              defaultValue={parcela.valor}
              {...ariaDoErro(`${id}-valor`, erros.valor)}
              className={`${classeCampo} tabular-nums`}
            />
          </Campo>
          <Campo id={`${id}-vencimento`} rotulo="Vencimento" erro={erros.vencimento}>
            <input
              id={`${id}-vencimento`}
              name="vencimento"
              type="date"
              defaultValue={parcela.vencimento}
              {...ariaDoErro(`${id}-vencimento`, erros.vencimento)}
              className={`${classeCampo} tabular-nums`}
            />
          </Campo>
        </div>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        {data && (
          <>
            <label htmlFor={id} className="sr-only">
              {data.rotulo}
            </label>
            <input
              id={id}
              name="data"
              type="date"
              defaultValue={data.valorInicial}
              {...ariaDoErro(id, estado.erro ?? undefined)}
              className={`${classeCampo} tabular-nums sm:w-auto`}
            />
          </>
        )}
        <Botao
          type="submit"
          variante={variante}
          icone={icone}
          disabled={enviando}
          aria-label={rotuloAcessivel}
          className={`${rotuloCurto ? "" : "w-full sm:w-auto"} ${classeBotao}`}
        >
          {enviando ? (
            "Salvando…"
          ) : rotuloCurto ? (
            <>
              <span className="min-[900px]:hidden">{rotuloCurto}</span>
              <span className="max-[899px]:hidden">{rotuloBotao}</span>
            </>
          ) : (
            rotuloBotao
          )}
        </Botao>
      </div>

      {estado.erro && (
        <p id={`erro-${id}`} role="alert" className="text-sm font-semibold text-danger">
          {estado.erro}
        </p>
      )}
    </form>
  );
}

function ariaDoErro(id: string, erro: string | undefined) {
  return erro ? { "aria-invalid": true, "aria-describedby": `erro-${id}` } : {};
}

function Campo({ id, rotulo, erro, children }: { id: string; rotulo: string; erro?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-sm font-semibold">
        {rotulo}
      </label>
      {children}
      {erro && (
        <p id={`erro-${id}`} role="alert" className="text-sm font-semibold text-danger">
          {erro}
        </p>
      )}
    </div>
  );
}
