// Logger estruturado: cada evento vira UMA linha de JSON no console.
// Na Vercel, essas linhas aparecem no painel de logs e podem ser filtradas
// por campo (ex.: requestId), o que é bem mais fácil do que ler texto solto.
//
// Por que os campos são fixos (e não um objeto qualquer)?
// Para ser impossível mandar sem querer um objeto inteiro com nome, telefone,
// e-mail, senha ou token para o log. Só entra o que está listado aqui.

type Nivel = "info" | "warn" | "error";

type DadosLog = {
  requestId?: string;
  rota?: string;
  duracaoMs?: number;
  status?: number; // status HTTP, quando fizer sentido
  codigo?: string; // código técnico de erro (ex.: "invalid_credentials"), nunca dados do usuário
  clienteId?: string; // UUID do cliente: identifica o registro, mas não a pessoa
  obraId?: string; // UUID da obra (o endereço é dado pessoal e nunca vai para o log)
  materialId?: string; // UUID do material
  compraId?: string; // UUID da compra
  parcelaId?: string; // UUID da parcela (Etapa 5)
  fotoId?: string; // UUID da foto (Etapa 4); nunca o nome do arquivo
  metadadosRemovidos?: string[]; // tipos de segmento tirados do JPEG (ex.: "APP1 Exif"); nunca o conteúdo
  etapaAnterior?: string; // id da etapa (ex.: "medicao"): não é dado pessoal
  etapaNova?: string;
  conjunto?: string; // planilha exportada (ex.: "obras"): não é dado pessoal
  linhas?: number; // quantas linhas a planilha teve
  tipoLink?: string; // tipo do link do e-mail ("invite" ou "recovery"); nunca o token
  metodosLogin?: string[]; // métodos do "amr" da sessão (ex.: "password"): não é dado pessoal
  erro?: unknown;
};

function serializarErro(erro: unknown) {
  if (erro instanceof Error) {
    return { nome: erro.name, mensagem: erro.message, stack: erro.stack };
  }
  // Não fazemos JSON.stringify de valores desconhecidos: eles podem conter dados pessoais.
  return { nome: "ErroDesconhecido", mensagem: "valor lançado não é um Error" };
}

function registrar(nivel: Nivel, mensagem: string, dados: DadosLog = {}) {
  const { erro, ...resto } = dados;
  const linha = JSON.stringify({
    momento: new Date().toISOString(),
    nivel,
    mensagem,
    ...resto,
    ...(erro !== undefined ? { erro: serializarErro(erro) } : {}),
  });

  // console.error/warn fazem a Vercel marcar a linha com o nível certo.
  if (nivel === "error") console.error(linha);
  else if (nivel === "warn") console.warn(linha);
  else console.log(linha);
}

export const log = {
  info: (mensagem: string, dados?: DadosLog) => registrar("info", mensagem, dados),
  warn: (mensagem: string, dados?: DadosLog) => registrar("warn", mensagem, dados),
  error: (mensagem: string, dados?: DadosLog) => registrar("error", mensagem, dados),
};
