// Onde os arquivos de uma foto ficam no bucket: sempre na pasta da obra e
// com o id da foto (gerado no servidor). O nome do arquivo do celular
// ("IMG_4821.HEIC") nunca entra no caminho. O CHECK da migration exige
// exatamente este formato.
export function caminhosDaFoto(obraId: string, fotoId: string) {
  return {
    caminho: `${obraId}/${fotoId}.jpg`,
    caminhoMiniatura: `${obraId}/${fotoId}-mini.jpg`,
  };
}
