import { revalidatePath } from "next/cache";
import { caminhosDaFoto } from "@/lib/fotos/caminho";
import { BUCKET_FOTOS } from "@/lib/fotos/dados";
import type { ErroEnvio } from "@/lib/fotos/envio";
import { LIMITES, limparJpeg } from "@/lib/fotos/validar";
import { log } from "@/lib/log";
import { ehEtapa } from "@/lib/obras/etapas";
import { msDesde, obterRequestId } from "@/lib/requisicao";
import { criarClienteServidor } from "@/lib/supabase/server";
import { ehUuid } from "@/lib/uuid";

// Envio de UMA foto de uma obra (Etapa 4; docs/mockups/fotos/PLANO-TECNICO.md).
//
// Por que uma rota e não uma server action: o navegador envia com
// XMLHttpRequest para mostrar o progresso real de cada foto, e a server
// action recusa corpo maior que 1 MB por padrão. Aqui vale o limite da
// Vercel (4,5 MB), folgado para uma foto já reduzida (até 3 MB) + miniatura.
//
// O navegador já redesenhou a foto num canvas, mas nada disso é confiado: a
// rota lê os próprios bytes e TIRA os metadados que sobraram (limparJpeg; o
// canvas do Safari do iPhone grava um Exif mínimo), e só então salva. Os arquivos sobem com
// a sessão da pessoa (as políticas do storage valem) e nunca com a chave
// service_role. O log não leva nome de arquivo nem dado de cliente.

// Teto do corpo inteiro (foto + miniatura + campos), antes de ler.
const MAX_CORPO = LIMITES.foto.bytes + LIMITES.miniatura.bytes + 64 * 1024;

function resposta(status: number, corpo: { id?: string; erro?: ErroEnvio }) {
  return Response.json(corpo, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request, { params }: RouteContext<"/api/obras/[id]/fotos">) {
  const inicio = performance.now();
  const requestId = await obterRequestId();
  const rota = "/api/obras/[id]/fotos";
  const { id: obraId } = await params;

  const supabase = await criarClienteServidor();
  // Primeiro a sessão, antes de ler o corpo (o proxy já barra quem não está
  // logado; isto é a segunda barreira).
  const { data: sessao } = await supabase.auth.getClaims();
  if (!sessao?.claims?.sub) {
    log.warn("envio de foto sem sessão", { requestId, rota, status: 401 });
    return resposta(401, { erro: "sem_login" });
  }
  if (!ehUuid(obraId)) return resposta(404, { erro: "obra_nao_encontrada" });

  const tamanho = Number(request.headers.get("content-length") ?? "0");
  if (tamanho > MAX_CORPO) return resposta(413, { erro: "pesado_demais" });

  let formulario: FormData;
  try {
    formulario = await request.formData();
  } catch {
    return resposta(400, { erro: "nao_e_jpeg" });
  }
  const etapa = formulario.get("etapa");
  const foto = formulario.get("foto");
  const miniatura = formulario.get("miniatura");
  if (typeof etapa !== "string" || !ehEtapa(etapa)) return resposta(400, { erro: "etapa_invalida" });
  if (!(foto instanceof File) || !(miniatura instanceof File)) return resposta(400, { erro: "nao_e_jpeg" });

  const bytesFoto = new Uint8Array(await foto.arrayBuffer());
  const bytesMini = new Uint8Array(await miniatura.arrayBuffer());
  const conferenciaFoto = limparJpeg(bytesFoto, LIMITES.foto);
  if (!conferenciaFoto.ok) {
    log.warn("foto recusada", { requestId, rota, obraId, codigo: conferenciaFoto.erro, status: 400 });
    return resposta(400, { erro: conferenciaFoto.erro });
  }
  const conferenciaMini = limparJpeg(bytesMini, LIMITES.miniatura);
  if (!conferenciaMini.ok) {
    log.warn("miniatura recusada", { requestId, rota, obraId, codigo: conferenciaMini.erro, status: 400 });
    return resposta(400, { erro: conferenciaMini.erro });
  }

  const contexto = { requestId, rota, obraId };
  // Só o TIPO dos segmentos tirados (ex.: "APP1 Exif"), nunca o conteúdo.
  const metadadosRemovidos = [...new Set([...conferenciaFoto.removidos, ...conferenciaMini.removidos])];
  try {
    const { data: obra, error: erroObra } = await supabase.from("obras").select("id").eq("id", obraId).maybeSingle();
    if (erroObra) throw erroObra;
    if (!obra) return resposta(404, { erro: "obra_nao_encontrada" });

    // O id da foto é gerado AQUI: é o nome dos arquivos e o id da linha.
    const fotoId = crypto.randomUUID();
    const { caminho, caminhoMiniatura } = caminhosDaFoto(obraId, fotoId);
    const storage = supabase.storage.from(BUCKET_FOTOS);
    const opcoes = { contentType: "image/jpeg", upsert: false, cacheControl: "3600" };

    const envioFoto = await storage.upload(caminho, conferenciaFoto.bytes, opcoes);
    if (envioFoto.error) {
      log.error("falha ao enviar a foto ao storage", { ...contexto, codigo: envioFoto.error.name, duracaoMs: msDesde(inicio) });
      return resposta(500, { erro: "falha" });
    }
    const envioMini = await storage.upload(caminhoMiniatura, conferenciaMini.bytes, opcoes);
    if (envioMini.error) {
      await storage.remove([caminho]);
      log.error("falha ao enviar a miniatura ao storage", { ...contexto, codigo: envioMini.error.name, duracaoMs: msDesde(inicio) });
      return resposta(500, { erro: "falha" });
    }

    // A data do registro, quem enviou e a capa vêm do banco (default e trigger).
    const { error: erroLinha } = await supabase.from("obras_fotos").insert({
      id: fotoId,
      obra_id: obraId,
      etapa,
      caminho,
      caminho_miniatura: caminhoMiniatura,
      largura: conferenciaFoto.largura,
      altura: conferenciaFoto.altura,
      tamanho_bytes: conferenciaFoto.bytes.length,
    });
    if (erroLinha) {
      // Sem a linha, os arquivos não servem para nada: apaga.
      await storage.remove([caminho, caminhoMiniatura]);
      log.error("falha ao gravar a foto", { ...contexto, codigo: erroLinha.code, duracaoMs: msDesde(inicio) });
      return resposta(500, { erro: "falha" });
    }

    revalidatePath(`/obras/${obraId}`);
    log.info("foto enviada", { ...contexto, fotoId, metadadosRemovidos, status: 201, duracaoMs: msDesde(inicio) });
    return resposta(201, { id: fotoId });
  } catch (erro) {
    log.error("falha inesperada ao enviar foto", { ...contexto, duracaoMs: msDesde(inicio), erro });
    return resposta(500, { erro: "falha" });
  }
}
