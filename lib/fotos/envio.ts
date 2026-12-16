// Regras do envio de fotos que valem no navegador e na rota (Etapa 4).
// Funções puras, testadas com o Vitest.

import type { ErroArquivo } from "./validar";

export const MAX_FOTOS_POR_VEZ = 20;
// Original acima disso nem é aberto: só para o celular não travar ao reduzir.
export const MAX_ORIGINAL_BYTES = 30 * 1024 * 1024;

type Escolhido = { name: string; type: string; size: number };

// Confere um arquivo escolhido, ANTES de reduzir. null = pode seguir.
export function conferirEscolhido(arquivo: Escolhido): string | null {
  const imagem = arquivo.type.startsWith("image/") || ehHeic(arquivo);
  if (!imagem) return "Não é uma imagem.";
  if (arquivo.size > MAX_ORIGINAL_BYTES) return "Arquivo muito grande (mais de 30 MB).";
  return null;
}

// HEIC/HEIF (padrão do iPhone). No iPhone, o seletor já entrega JPEG; fora
// dele, o Chrome e o Android não abrem HEIC (ver PLANO-TECNICO.md).
export function ehHeic(arquivo: { name: string; type: string }): boolean {
  return /image\/hei[cf]/i.test(arquivo.type) || /\.hei[cf]$/i.test(arquivo.name);
}

export const ERRO_HEIC = "Este navegador não abre fotos HEIC. Envie pelo iPhone ou converta para JPEG.";

// Até 20 fotos por envio, contando as que já estão na lista.
export function separarEscolhidas<T>(arquivos: T[], jaNaLista: number) {
  const vagas = Math.max(0, MAX_FOTOS_POR_VEZ - jaNaLista);
  return { aceitas: arquivos.slice(0, vagas), deFora: Math.max(0, arquivos.length - vagas) };
}

export function textoDoTamanho(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

export type ErroEnvio = ErroArquivo | "etapa_invalida" | "obra_nao_encontrada" | "sem_login" | "falha";

const MENSAGENS: Record<ErroEnvio, string> = {
  nao_e_jpeg: "O arquivo não é uma foto válida.",
  com_metadados: "Não foi possível tirar os dados extras da foto. Tente de novo.",
  grande_demais: "A foto ficou maior que o permitido. Tente de novo.",
  pesado_demais: "A foto ficou maior que o permitido. Tente de novo.",
  etapa_invalida: "Escolha a etapa das fotos.",
  obra_nao_encontrada: "Obra não encontrada. Recarregue a página.",
  sem_login: "Sua sessão expirou. Entre de novo para enviar.",
  falha: "Não foi possível enviar. Verifique a conexão e tente de novo.",
};

export function mensagemDoErro(erro: ErroEnvio): string {
  return MENSAGENS[erro];
}

export function ehErroEnvio(valor: unknown): valor is ErroEnvio {
  return typeof valor === "string" && valor in MENSAGENS;
}
