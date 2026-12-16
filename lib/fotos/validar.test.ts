import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LIMITES, limparJpeg, segmentosDoCabecalho } from "./validar";

// Monta um JPEG mínimo (só a estrutura do cabeçalho): SOI, segmentos
// opcionais, SOF0 com as medidas, SOS e alguns bytes de imagem. Não é uma
// imagem que abre, mas tem a mesma estrutura de um JPEG de verdade.
function segmento(marcador: number, dados: number[]): number[] {
  const tamanho = dados.length + 2;
  return [0xff, marcador, tamanho >> 8, tamanho & 0xff, ...dados];
}
function texto(valor: string): number[] {
  return [...valor].map((letra) => letra.charCodeAt(0));
}
function sof(largura: number, altura: number): number[] {
  return segmento(0xc0, [8, altura >> 8, altura & 0xff, largura >> 8, largura & 0xff, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]);
}
const APP0 = segmento(0xe0, [...texto("JFIF"), 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]);
const SOS = segmento(0xda, [3, 1, 0, 2, 0x11, 3, 0x11, 0, 0x3f, 0]);
// Dados da imagem com um FF 00 (byte escapado) e um "FF E1" que NÃO é
// segmento: depois do SOS, tudo é copiado como veio.
const DADOS_IMAGEM = [0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56, 0xff, 0xd9];
function jpeg(largura: number, altura: number, extras: number[][] = []): Uint8Array {
  return new Uint8Array([0xff, 0xd8, ...APP0, ...extras.flat(), ...sof(largura, altura), ...SOS, ...DADOS_IMAGEM]);
}

// APP1 Exif com uma entrada GPS (tag 0x8825), como a de uma foto do celular.
const EXIF_COM_GPS = segmento(0xe1, [
  ...texto("Exif"), 0, 0,
  0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 0x88, 0x25, 0, 4, 0, 0, 0, 1, 0, 0, 0, 0x1a, 0, 0, 0, 0,
  ...texto("GPS -23.0903 -47.2181"),
]);
// APP1 Exif mínimo, sem GPS (só a orientação), como o que o canvas do Safari
// do iPhone grava.
const EXIF_SEM_GPS = segmento(0xe1, [...texto("Exif"), 0, 0, 0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0]);
const XMP = segmento(0xe1, texto("http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>exif:GPSLatitude</x:xmpmeta>"));
const ICC = segmento(0xe2, [...texto("ICC_PROFILE"), 0, 1, 1, 9, 9, 9, 9]);
const IPTC = segmento(0xed, texto("Photoshop 3.0\0 8BIM local"));
const COMENTARIO = segmento(0xfe, texto("Rua das Palmeiras, 220"));
const ADOBE = segmento(0xee, [...texto("Adobe"), 0, 100, 0, 0, 0, 0, 1]);

function temSequencia(bytes: Uint8Array, procurada: number[]): boolean {
  for (let i = 0; i + procurada.length <= bytes.length; i++) {
    if (procurada.every((byte, j) => bytes[i + j] === byte)) return true;
  }
  return false;
}
function ok(resultado: ReturnType<typeof limparJpeg>) {
  if (!resultado.ok) throw new Error(`esperava ok, veio ${resultado.erro}`);
  return resultado;
}

describe("limparJpeg", () => {
  it("JPEG com EXIF + GPS: tira o EXIF e salva o resto igual", () => {
    const original = jpeg(1600, 1200, [EXIF_COM_GPS]);
    const limpo = ok(limparJpeg(original, LIMITES.foto));

    expect(limpo).toMatchObject({ largura: 1600, altura: 1200, removidos: ["APP1 Exif"] });
    expect(temSequencia(limpo.bytes, texto("Exif"))).toBe(false);
    expect(temSequencia(limpo.bytes, texto("GPS"))).toBe(false);
    expect(Array.from(limpo.bytes)).toEqual(Array.from(jpeg(1600, 1200)));
    expect(segmentosDoCabecalho(limpo.bytes)).toEqual(["e0", "c0", "da"]);
  });

  it("JPEG do canvas do Safari do iPhone (Exif mínimo, sem GPS): aceito, sem o Exif", () => {
    const original = jpeg(1200, 1600, [EXIF_SEM_GPS, ICC]);
    const limpo = ok(limparJpeg(original, LIMITES.foto));

    expect(limpo.removidos).toEqual(["APP1 Exif"]);
    expect(Array.from(limpo.bytes)).toEqual(Array.from(jpeg(1200, 1600, [ICC])));
  });

  it("JPEG do canvas do WebKit (JFIF + perfil de cor ICC): aceito sem mudar nada", () => {
    const real = new Uint8Array(readFileSync(join(__dirname, "fixtures", "canvas-webkit.jpg")));
    const limpo = ok(limparJpeg(real, LIMITES.foto));

    expect(limpo).toMatchObject({ largura: 400, altura: 300, removidos: [] });
    expect(Buffer.from(limpo.bytes).equals(Buffer.from(real))).toBe(true);
  });

  it("o mesmo JPEG real do WebKit com um EXIF + GPS enxertado volta a ser o original", () => {
    const real = new Uint8Array(readFileSync(join(__dirname, "fixtures", "canvas-webkit.jpg")));
    const comGps = new Uint8Array([...real.subarray(0, 2), ...EXIF_COM_GPS, ...real.subarray(2)]);
    const limpo = ok(limparJpeg(comGps, LIMITES.foto));

    expect(limpo.removidos).toEqual(["APP1 Exif"]);
    expect(Buffer.from(limpo.bytes).equals(Buffer.from(real))).toBe(true);
  });

  it("tira também XMP, IPTC (APP13) e comentários; mantém JFIF, ICC e Adobe", () => {
    const limpo = ok(limparJpeg(jpeg(800, 600, [XMP, ICC, IPTC, COMENTARIO, ADOBE]), LIMITES.foto));

    expect(limpo.removidos).toEqual(["APP1 XMP", "APP13", "COM"]);
    expect(segmentosDoCabecalho(limpo.bytes)).toEqual(["e0", "e2", "ee", "c0", "da"]);
    expect(temSequencia(limpo.bytes, texto("GPS"))).toBe(false);
    expect(temSequencia(limpo.bytes, texto("Palmeiras"))).toBe(false);
  });

  it("os dados da imagem depois do SOS são copiados como vieram (mesmo um FF E1 ali)", () => {
    const original = jpeg(800, 600, [EXIF_COM_GPS]);
    const limpo = ok(limparJpeg(original, LIMITES.foto));
    expect(Array.from(limpo.bytes.subarray(limpo.bytes.length - DADOS_IMAGEM.length))).toEqual(DADOS_IMAGEM);
  });

  it("recusa o que não é JPEG pelos bytes (sem confiar no tipo informado)", () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    expect(limparJpeg(png, LIMITES.foto)).toEqual({ ok: false, erro: "nao_e_jpeg" });
    expect(limparJpeg(new Uint8Array([]), LIMITES.foto)).toEqual({ ok: false, erro: "nao_e_jpeg" });
    expect(limparJpeg(new TextEncoder().encode("oi"), LIMITES.foto)).toEqual({ ok: false, erro: "nao_e_jpeg" });
  });

  it("recusa JPEG sem as medidas ou sem o início da imagem (cabeçalho quebrado)", () => {
    expect(limparJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x40]), LIMITES.foto)).toEqual({
      ok: false,
      erro: "nao_e_jpeg",
    });
    const semSos = new Uint8Array([0xff, 0xd8, ...APP0, ...sof(800, 600)]);
    expect(limparJpeg(semSos, LIMITES.foto)).toEqual({ ok: false, erro: "nao_e_jpeg" });
  });

  it("recusa medidas acima do limite (foto 1.600 px, miniatura 480 px)", () => {
    expect(limparJpeg(jpeg(1601, 1000), LIMITES.foto)).toEqual({ ok: false, erro: "grande_demais" });
    expect(limparJpeg(jpeg(1000, 481), LIMITES.miniatura)).toEqual({ ok: false, erro: "grande_demais" });
  });

  it("recusa arquivo acima do tamanho máximo", () => {
    expect(limparJpeg(jpeg(800, 600), { ...LIMITES.foto, bytes: 50 })).toEqual({ ok: false, erro: "pesado_demais" });
  });

  it("os limites são os do plano", () => {
    expect(LIMITES.foto).toEqual({ lado: 1600, bytes: 3 * 1024 * 1024 });
    expect(LIMITES.miniatura).toEqual({ lado: 480, bytes: 300 * 1024 });
  });
});
