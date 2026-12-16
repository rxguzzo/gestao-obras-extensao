// Redução da foto NO NAVEGADOR, antes do envio (Etapa 4), só com APIs do
// próprio navegador (sem biblioteca):
// - createImageBitmap com imageOrientation "from-image" desenha a foto em pé,
//   como o celular mostra (a rotação vem dos metadados);
// - TODA foto é redesenhada num canvas, que gera um JPEG NOVO: o original
//   (com o EXIF, o GPS, o modelo do celular e a data) nunca é enviado. Não
//   há caminho que pule o canvas: se o navegador não abre a foto, ela fica
//   "Recusada" e não sobe.
// - o canvas do Chrome não grava metadados; o do Safari do iPhone grava um
//   Exif mínimo (sem GPS). O servidor tira qualquer metadado que sobrar
//   antes de salvar (limparJpeg, em lib/fotos/validar.ts).
// A conta das medidas é a função pura medidasReduzidas (com teste).

import { LADO_FOTO, LADO_MINIATURA, medidasReduzidas } from "./reduzir";

export const QUALIDADE_FOTO = 0.8;
export const QUALIDADE_MINIATURA = 0.75;

export type FotoReduzida = { foto: Blob; miniatura: Blob; largura: number; altura: number };

function desenhar(imagem: ImageBitmap, ladoMaior: number, qualidade: number): Promise<Blob> {
  const { largura, altura } = medidasReduzidas(imagem.width, imagem.height, ladoMaior);
  const canvas = document.createElement("canvas");
  canvas.width = largura;
  canvas.height = altura;
  const contexto = canvas.getContext("2d");
  if (!contexto) return Promise.reject(new Error("canvas indisponível"));
  contexto.imageSmoothingQuality = "high";
  contexto.drawImage(imagem, 0, 0, largura, altura);
  return new Promise((resolver, rejeitar) =>
    canvas.toBlob(
      // Um navegador que não gere JPEG devolveria PNG: recusa aqui mesmo.
      (blob) => (blob && blob.type === "image/jpeg" ? resolver(blob) : rejeitar(new Error("falha ao gerar o JPEG"))),
      "image/jpeg",
      qualidade,
    ),
  );
}

// Lança erro se o navegador não conseguir abrir a imagem (ex.: HEIC fora
// do Safari); quem chama mostra a mensagem certa.
export async function reduzirFoto(arquivo: File): Promise<FotoReduzida> {
  const imagem = await createImageBitmap(arquivo, { imageOrientation: "from-image" });
  try {
    const foto = await desenhar(imagem, LADO_FOTO, QUALIDADE_FOTO);
    const miniatura = await desenhar(imagem, LADO_MINIATURA, QUALIDADE_MINIATURA);
    const { largura, altura } = medidasReduzidas(imagem.width, imagem.height, LADO_FOTO);
    return { foto, miniatura, largura, altura };
  } finally {
    imagem.close();
  }
}
