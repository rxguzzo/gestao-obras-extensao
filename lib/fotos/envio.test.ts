import { describe, expect, it } from "vitest";
import { MAX_FOTOS_POR_VEZ, conferirEscolhido, ehHeic, mensagemDoErro, separarEscolhidas, textoDoTamanho } from "./envio";

const MB = 1024 * 1024;

describe("conferirEscolhido (antes de reduzir, no navegador)", () => {
  it("aceita imagens até 30 MB", () => {
    expect(conferirEscolhido({ name: "IMG_1.JPG", type: "image/jpeg", size: 4 * MB })).toBeNull();
    expect(conferirEscolhido({ name: "IMG_2.HEIC", type: "image/heic", size: 3 * MB })).toBeNull();
    expect(conferirEscolhido({ name: "foto.png", type: "image/png", size: 30 * MB })).toBeNull();
  });
  it("recusa o que não é imagem", () => {
    expect(conferirEscolhido({ name: "contrato.pdf", type: "application/pdf", size: MB })).toBe("Não é uma imagem.");
    expect(conferirEscolhido({ name: "x", type: "", size: MB })).toBe("Não é uma imagem.");
  });
  it("recusa original muito grande", () => {
    expect(conferirEscolhido({ name: "a.jpg", type: "image/jpeg", size: 30 * MB + 1 })).toBe(
      "Arquivo muito grande (mais de 30 MB).",
    );
  });
});

describe("ehHeic", () => {
  it("pelo tipo ou pela extensão (alguns navegadores não informam o tipo)", () => {
    expect(ehHeic({ name: "IMG.HEIC", type: "" })).toBe(true);
    expect(ehHeic({ name: "a.heif", type: "" })).toBe(true);
    expect(ehHeic({ name: "a.jpg", type: "image/heic" })).toBe(true);
    expect(ehHeic({ name: "a.jpg", type: "image/jpeg" })).toBe(false);
  });
});

describe("separarEscolhidas (até 20 por vez)", () => {
  it("as que passam do limite ficam de fora, avisando quantas", () => {
    const arquivos = Array.from({ length: 23 }, (_, i) => i);
    expect(MAX_FOTOS_POR_VEZ).toBe(20);
    expect(separarEscolhidas(arquivos, 0)).toEqual({ aceitas: arquivos.slice(0, 20), deFora: 3 });
    expect(separarEscolhidas([1, 2, 3], 18)).toEqual({ aceitas: [1, 2], deFora: 1 });
    expect(separarEscolhidas([1], 20)).toEqual({ aceitas: [], deFora: 1 });
  });
});

describe("textoDoTamanho", () => {
  it("em KB abaixo de 1 MB e em MB com uma casa, com vírgula", () => {
    expect(textoDoTamanho(420 * 1024)).toBe("420 KB");
    expect(textoDoTamanho(3.14 * MB)).toBe("3,1 MB");
    expect(textoDoTamanho(500)).toBe("1 KB");
  });
});

describe("mensagemDoErro (o que a rota devolve, em português)", () => {
  it("cada erro tem a sua frase", () => {
    expect(mensagemDoErro("nao_e_jpeg")).toBe("O arquivo não é uma foto válida.");
    expect(mensagemDoErro("com_metadados")).toBe("Não foi possível tirar os dados extras da foto. Tente de novo.");
    expect(mensagemDoErro("grande_demais")).toBe("A foto ficou maior que o permitido. Tente de novo.");
    expect(mensagemDoErro("pesado_demais")).toBe("A foto ficou maior que o permitido. Tente de novo.");
    expect(mensagemDoErro("etapa_invalida")).toBe("Escolha a etapa das fotos.");
    expect(mensagemDoErro("obra_nao_encontrada")).toBe("Obra não encontrada. Recarregue a página.");
    expect(mensagemDoErro("sem_login")).toBe("Sua sessão expirou. Entre de novo para enviar.");
    expect(mensagemDoErro("falha")).toBe("Não foi possível enviar. Verifique a conexão e tente de novo.");
  });
});
