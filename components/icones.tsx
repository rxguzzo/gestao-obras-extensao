// Ícones em SVG escritos à mão, para não instalar uma biblioteca de ícones
// só por causa de alguns desenhos. aria-hidden: são decorativos; o texto ou o
// aria-label do botão é que diz o que eles significam.

type PropsIcone = { className?: string };

export function IconeOlho({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function IconeOlhoRiscado({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10.6 5.1A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-2.6 3.6M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
      <path d="m2 2 20 20" />
    </svg>
  );
}

export function IconeCheck({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export function IconeMenu({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

export function IconeMais({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function IconeSetaEsquerda({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 12H5M11 18l-6-6 6-6" />
    </svg>
  );
}

export function IconeSetaDireita({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

// Seta "para baixo" (chevron) de um controle que abre uma lista.
// Chevrons para os lados (semana anterior / próxima na Agenda).
export function IconeChevronEsquerda({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m15 6-6 6 6 6" />
    </svg>
  );
}

export function IconeChevronDireita({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}

export function IconeSetaBaixo({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function IconeCadeado({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

// Ícones do menu (Tarefa 6a): traço de 1.75 para ficarem leves ao lado do texto.
const TRACO = { fill: "none", stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export function IconeInicio({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </svg>
  );
}

export function IconeObras({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <path d="M4 10.5 12 4l8 6.5V20H4Z" />
      <path d="M9.5 20v-5.5h5V20" />
    </svg>
  );
}

export function IconeClientes({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <circle cx="9" cy="8.5" r="3.5" />
      <path d="M3 19.5c.8-3.2 3.2-5 6-5s5.2 1.8 6 5" />
      <path d="M15.5 5.2a3.5 3.5 0 0 1 0 6.6M17.5 14.8c1.7.7 3 2.3 3.5 4.7" />
    </svg>
  );
}

export function IconeMateriais({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <path d="M12 3.5 20 8v8l-8 4.5L4 16V8Z" />
      <path d="M4 8l8 4.5L20 8M12 12.5v8" />
    </svg>
  );
}

// Calendário: a folha, as duas argolas no topo e a linha do cabeçalho.
export function IconeAgenda({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M8 3v4M16 3v4M4 10h16" />
    </svg>
  );
}

// Gráfico de barras: três barras de alturas diferentes sobre a linha de base.
export function IconeIndicadores({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <path d="M4 20h16" />
      <path d="M7 20v-6M12 20V7M17 20v-10" />
    </svg>
  );
}

export function IconeFinanceiro({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <rect x="3" y="5.5" width="18" height="13" rx="2" />
      <path d="M3 10h18M7 15h4" />
    </svg>
  );
}

export function IconeBusca({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4.4-4.4" />
    </svg>
  );
}

// Baixar arquivo (exportação): seta para baixo sobre uma bandeja.
export function IconeBaixar({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5" />
      <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </svg>
  );
}

// --- Etapa 5 (financeiro; mockups em docs/mockups/etapa5) ---------------------

// Pilha de moedas (card "A receber" e "Saldo do cliente").
export function IconeMoedas({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <ellipse cx="9" cy="6.5" rx="5.5" ry="2.5" />
      <path d="M3.5 6.5v3.5c0 1.4 2.5 2.5 5.5 2.5s5.5-1.1 5.5-2.5V6.5" />
      <path d="M9.5 15.5c-.2 1.3 2.3 2.5 5.5 2.5 3 0 5.5-1.1 5.5-2.5V12c0-1.4-2.5-2.5-5.5-2.5" />
      <path d="M9.5 15.5V19c0 1.4 2.5 2.5 5.5 2.5s5.5-1.1 5.5-2.5v-3.5" />
    </svg>
  );
}

// Triângulo de alerta (parcelas vencidas, compras sem valor).
export function IconeAlerta({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <path d="M12 4 21 19.5H3Z" />
      <path d="M12 10v4.5M12 17.2v.1" />
    </svg>
  );
}

// Etiqueta de preço (valor fechado).
export function IconeEtiqueta({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <path d="M3.5 12.5V4h8.5l8.5 8.5-8.5 8.5Z" />
      <circle cx="8" cy="8.5" r="1.3" />
    </svg>
  );
}

// Carteira (saldo a receber).
export function IconeCarteira({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <path d="M4 7.5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" />
      <path d="M4 7.5V7a2 2 0 0 1 2-2h10v2.5" />
      <path d="M15.5 13.5h4.5" />
    </svg>
  );
}

// Carrinho (custo de material, compras).
export function IconeCarrinho({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <path d="M3 4.5h2.5l2 10.5h10l2-7.5H6.5" />
      <circle cx="9" cy="19" r="1.3" />
      <circle cx="16.5" cy="19" r="1.3" />
    </svg>
  );
}

// Lista com marcador (títulos das tabelas de parcelas).
export function IconeLista({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <rect x="5" y="3.5" width="14" height="17" rx="2" />
      <path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4" />
    </svg>
  );
}

// Lápis (editar).
export function IconeLapis({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <path d="M4 20h4L19 9l-4-4L4 16Z" />
    </svg>
  );
}

// Lixeira (excluir).
export function IconeLixeira({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13" />
      <path d="M10.5 11v5.5M13.5 11v5.5" />
    </svg>
  );
}

// Seta circular (desfazer).
export function IconeDesfazer({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <path d="M4.5 9.5A8 8 0 1 1 4 13" />
      <path d="M4.5 4.5v5h5" />
    </svg>
  );
}

// Círculo com visto (registrar recebimento).
export function IconeCheckCirculo({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" />
      <path d="m8.5 12 2.5 2.5 4.5-5" />
    </svg>
  );
}

// "i" num círculo (explicações).
export function IconeInfo({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5.5M12 7.8v.1" />
    </svg>
  );
}

// Gráfico subindo (lucro).
export function IconeTendencia({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <path d="m3.5 17 6-6 4 4 7-7.5" />
      <path d="M15 7.5h5.5V13" />
    </svg>
  );
}

// Local (endereço da obra), na aba Dados da obra.
export function IconeLocal({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </svg>
  );
}

// Agenda (Etapa 4): um ícone por tipo de compromisso.

// Contramarco: a moldura da esquadria (um quadro dentro do outro).
export function IconeContramarco({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <rect x="3.5" y="3.5" width="17" height="17" rx="1.5" />
      <rect x="7.5" y="7.5" width="9" height="9" rx="0.5" />
    </svg>
  );
}

// Medição técnica: régua inclinada com as marcas.
export function IconeMedicao({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <path d="M3.5 16.5 16.5 3.5l4 4-13 13Z" />
      <path d="m7.5 12.5 2 2M10.5 9.5l2 2M13.5 6.5l2 2" />
    </svg>
  );
}

// Início da produção: engrenagem.
export function IconeProducao({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8" />
      <circle cx="12" cy="12" r="6.5" />
    </svg>
  );
}

// Entrega (contrato): caminhão.
export function IconeEntrega({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <path d="M2.5 6.5h11v10h-11Z" />
      <path d="M13.5 9.5h4l3 3.5v3.5h-7" />
      <circle cx="6.5" cy="17.5" r="1.8" />
      <circle cx="16.5" cy="17.5" r="1.8" />
    </svg>
  );
}

// Chegada de material: caixa.
export function IconeCaixa({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <path d="M3.5 7.5 12 3.5l8.5 4v9L12 20.5l-8.5-4Z" />
      <path d="M3.5 7.5 12 11.5l8.5-4M12 11.5v9" />
    </svg>
  );
}

// Fotos (Etapa 4).

// Câmera: aba Fotos, "Adicionar fotos" e o placeholder sem foto.
export function IconeCamera({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <path d="M4 8h3l2-3h6l2 3h3v11H4Z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}

// Estrela: o selo "Capa" e "Definir como capa".
export function IconeEstrela({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.9Z" />
    </svg>
  );
}

// X: fechar (visualização ampliada, gaveta de envio) e tirar uma foto da lista.
export function IconeFechar({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

// Navegação nova (15/12/2026) -------------------------------------------

// Sino das notificações (ainda "Em breve": aparece cinza e desativado).
export function IconeSino({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15Z" />
      <path d="M10 20.5a2 2 0 0 0 4 0" />
    </svg>
  );
}

// Recolher/expandir o menu lateral: o painel com a coluna da esquerda.
export function IconePainelLateral({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
      <path d="M9.5 4.5v15" />
    </svg>
  );
}

// "Mais" da barra de abas do celular: três pontos.
export function IconeMaisOpcoes({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <circle cx="5.5" cy="12" r="1.25" />
      <circle cx="12" cy="12" r="1.25" />
      <circle cx="18.5" cy="12" r="1.25" />
    </svg>
  );
}

export function IconeSair({ className }: PropsIcone) {
  return (
    <svg className={className} viewBox="0 0 24 24" {...TRACO} aria-hidden="true">
      <path d="M14 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2H14" />
      <path d="M10.5 12H20M16.5 8.5 20 12l-3.5 3.5" />
    </svg>
  );
}
