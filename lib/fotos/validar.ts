// Conferência e LIMPEZA, NO SERVIDOR, de cada arquivo enviado (foto e
// miniatura). O navegador já redesenha a foto num canvas, mas o servidor não
// confia nisso: lê os bytes do próprio arquivo. Função pura (sem biblioteca):
// percorre os segmentos do cabeçalho do JPEG até o início da imagem (SOS).
//
// Por que limpar em vez de recusar: o canvas do Safari do iPhone grava um
// bloco Exif mínimo (sem GPS) no JPEG que ele gera, e a versão anterior, que
// recusava qualquer Exif, recusava todas as fotos do iPhone (PR #29). Agora:
// - recusa o que não é JPEG de verdade (começa com FF D8 FF e tem medidas e
//   SOS), seja qual for o tipo informado;
// - TIRA os segmentos de metadados (APP1 Exif/XMP, onde ficam a localização
//   do GPS, o modelo do celular e a data original; APP13 IPTC; comentários;
//   os outros APPn) e mantém só o que a imagem precisa para abrir com as cores
//   certas: APP0 JFIF, APP2 ICC_PROFILE e APP14 Adobe;
// - confere o resultado de novo: no cabeçalho limpo só podem sobrar esses;
// - recusa medidas (do SOF) e tamanho acima do limite.
// Os dados da imagem (do SOS em diante) são copiados como vieram.

export type Limites = { lado: number; bytes: number };

export const LIMITES = {
  foto: { lado: 1600, bytes: 3 * 1024 * 1024 },
  miniatura: { lado: 480, bytes: 300 * 1024 },
} as const satisfies Record<string, Limites>;

export type ErroArquivo = "nao_e_jpeg" | "com_metadados" | "grande_demais" | "pesado_demais";
export type JpegLimpo = {
  ok: true;
  bytes: Uint8Array;
  largura: number;
  altura: number;
  removidos: string[]; // ex.: "APP1 Exif" (só o tipo, para o log; nunca o conteúdo)
};
export type ResultadoJpeg = JpegLimpo | { ok: false; erro: ErroArquivo };

type Segmento = { marcador: number; inicio: number; fim: number }; // [inicio, fim) inclui FF e o marcador

const SOS = 0xda;

function comecaCom(bytes: Uint8Array, pos: number, prefixo: string): boolean {
  for (let i = 0; i < prefixo.length; i++) if (bytes[pos + i] !== prefixo.charCodeAt(i)) return false;
  return true;
}

// Marcadores SOF (início do quadro, onde estão as medidas): C0 a CF, menos
// C4 (tabela de Huffman), C8 (reservado) e CC (codificação aritmética).
function ehSof(marcador: number): boolean {
  return marcador >= 0xc0 && marcador <= 0xcf && marcador !== 0xc4 && marcador !== 0xc8 && marcador !== 0xcc;
}

// Lê os segmentos do cabeçalho, do SOI até o SOS (inclusive). null = não é
// um JPEG bem formado.
function lerCabecalho(bytes: Uint8Array): Segmento[] | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return null;
  const segmentos: Segmento[] = [];
  let pos = 2;
  while (pos + 4 <= bytes.length) {
    if (bytes[pos] !== 0xff) return null;
    const marcador = bytes[pos + 1];
    // Bytes de preenchimento (FF FF ...): pula.
    if (marcador === 0xff) {
      pos += 1;
      continue;
    }
    const tamanho = (bytes[pos + 2] << 8) | bytes[pos + 3];
    if (tamanho < 2 || pos + 2 + tamanho > bytes.length) return null;
    segmentos.push({ marcador, inicio: pos, fim: pos + 2 + tamanho });
    // SOS: daqui em diante vêm os dados da imagem; o cabeçalho acabou.
    if (marcador === SOS) return segmentos;
    pos += 2 + tamanho;
  }
  return null; // acabou sem SOS
}

// O que a imagem precisa para abrir com as cores certas. Todo o resto do
// cabeçalho que for APPn ou comentário é metadado e sai.
function mantem(bytes: Uint8Array, { marcador, inicio }: Segmento): boolean {
  const dados = inicio + 4;
  if (marcador === 0xe0) return comecaCom(bytes, dados, "JFIF\0") || comecaCom(bytes, dados, "JFXX\0");
  if (marcador === 0xe2) return comecaCom(bytes, dados, "ICC_PROFILE\0");
  if (marcador === 0xee) return comecaCom(bytes, dados, "Adobe");
  const ehMetadado = (marcador >= 0xe0 && marcador <= 0xef) || marcador === 0xfe;
  return !ehMetadado;
}

function nomeDoRemovido(bytes: Uint8Array, { marcador, inicio }: Segmento): string {
  if (marcador === 0xfe) return "COM";
  const nome = `APP${marcador - 0xe0}`;
  if (marcador === 0xe1) {
    if (comecaCom(bytes, inicio + 4, "Exif")) return `${nome} Exif`;
    if (comecaCom(bytes, inicio + 4, "http://ns.adobe.com/xap/")) return `${nome} XMP`;
  }
  return nome;
}

// Para os testes e a conferência: os marcadores do cabeçalho, em hexadecimal.
export function segmentosDoCabecalho(bytes: Uint8Array): string[] {
  return (lerCabecalho(bytes) ?? []).map(({ marcador }) => marcador.toString(16));
}

export function limparJpeg(bytes: Uint8Array, limites: Limites): ResultadoJpeg {
  const cabecalho = lerCabecalho(bytes);
  if (!cabecalho) return { ok: false, erro: "nao_e_jpeg" };

  const sof = cabecalho.find(({ marcador }) => ehSof(marcador));
  if (!sof || sof.fim - sof.inicio < 9) return { ok: false, erro: "nao_e_jpeg" };
  const altura = (bytes[sof.inicio + 5] << 8) | bytes[sof.inicio + 6];
  const largura = (bytes[sof.inicio + 7] << 8) | bytes[sof.inicio + 8];
  if (largura === 0 || altura === 0) return { ok: false, erro: "nao_e_jpeg" };
  if (largura > limites.lado || altura > limites.lado) return { ok: false, erro: "grande_demais" };

  // Monta o arquivo limpo: SOI, os segmentos que ficam e, do SOS em diante,
  // tudo como veio.
  const removidos: string[] = [];
  const partes: Uint8Array[] = [bytes.subarray(0, 2)];
  for (const segmento of cabecalho) {
    if (segmento.marcador === SOS) break;
    if (mantem(bytes, segmento)) partes.push(bytes.subarray(segmento.inicio, segmento.fim));
    else removidos.push(nomeDoRemovido(bytes, segmento));
  }
  partes.push(bytes.subarray(cabecalho[cabecalho.length - 1].inicio));
  const limpo = new Uint8Array(partes.reduce((soma, parte) => soma + parte.length, 0));
  let pos = 0;
  for (const parte of partes) {
    limpo.set(parte, pos);
    pos += parte.length;
  }

  // Conferência do resultado: o cabeçalho limpo lê de novo e só tem o que
  // fica (nenhum Exif/XMP/IPTC/comentário, logo nenhum GPS).
  const conferido = lerCabecalho(limpo);
  if (!conferido || conferido.some((segmento) => !mantem(limpo, segmento))) return { ok: false, erro: "com_metadados" };

  if (limpo.length > limites.bytes) return { ok: false, erro: "pesado_demais" };
  return { ok: true, bytes: limpo, largura, altura, removidos };
}
