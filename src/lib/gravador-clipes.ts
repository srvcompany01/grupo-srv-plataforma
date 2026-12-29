"use client";

/** Gravação de tela e de voz do topo. Mora fora dos componentes para continuar quando a caixa fecha ou a tela muda. */
import { useSyncExternalStore } from "react";
import { prepararClipeAcao } from "@/acoes/atalhos";
import { EXTENSAO_CLIPE, type TipoClipe } from "@/dominio/atalhos";
import { escolherMime, MIMES_AUDIO, MIMES_VIDEO } from "@/dominio/gravacao";
import { enviarAnexo } from "./envios/anexo";

/** 20 minutos a 2,5 Mbps cabem com folga no limite de 500 MB por vídeo. */
export const DURACAO_MAX_CLIPE_S = 1200;

export type Gravacao = {
  fase: "parado" | "preparando" | "gravando" | "enviando" | "falhou";
  tipo: TipoClipe;
  inicio: number;
  pct: number;
  erro: string;
  nome: string;
  /** Só quando o envio falhou: cópia no navegador para baixar. */
  url: string;
  extensao: string;
  /** Sobe a cada gravação salva, para a lista se atualizar. */
  salvas: number;
  camera: MediaStream | null;
};

let estado: Gravacao = { fase: "parado", tipo: "tela", inicio: 0, pct: 0, erro: "", nome: "", url: "", extensao: "webm", salvas: 0, camera: null };
const ouvintes = new Set<() => void>();
const mudar = (m: Partial<Gravacao>) => { estado = { ...estado, ...m }; ouvintes.forEach((f) => f()); };
export const useGravacao = () => useSyncExternalStore((f) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => estado, () => estado);

let gravador: MediaRecorder | null = null;
let trilhas: MediaStreamTrack[] = [];
let pendente: Blob | null = null;
let limite = 0;
const segurar = (e: BeforeUnloadEvent) => e.preventDefault();

const soltarTrilhas = () => { trilhas.forEach((t) => t.stop()); trilhas = []; window.clearTimeout(limite); };

function mensagem(e: unknown, tipo: TipoClipe): string {
  const nome = (e as { name?: string }).name;
  if (nome === "NotAllowedError" || nome === "SecurityError") return tipo === "voz" ? "Permita o acesso ao microfone no navegador." : "A gravação foi cancelada ou o navegador não deu acesso à tela.";
  if (nome === "NotFoundError" || nome === "OverconstrainedError") return "Nenhum microfone encontrado.";
  return "Não foi possível iniciar a gravação neste navegador.";
}

const nomePadrao = (tipo: TipoClipe) => `${tipo === "tela" ? "Gravação de tela" : "Gravação de voz"} ${new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date())}`;

async function enviar(): Promise<void> {
  const gravado = pendente;
  if (!gravado) return;
  mudar({ fase: "enviando", pct: 0, erro: "" });
  try {
    const tipo = estado.tipo;
    await enviarAnexo((d) => prepararClipeAcao(tipo, d), gravado, estado.nome, (pct) => mudar({ pct }));
    pendente = null;
    window.removeEventListener("beforeunload", segurar);
    mudar({ fase: "parado", salvas: estado.salvas + 1 });
  } catch (e) {
    mudar({ fase: "falhou", erro: (e as Error).message, nome: estado.nome, extensao: EXTENSAO_CLIPE[gravado.type] ?? "webm", url: estado.url || URL.createObjectURL(gravado) });
  }
}

function comecar(stream: MediaStream, tipo: TipoClipe, mime: string, bits: number | undefined, nome: string) {
  const partes: Blob[] = [];
  const rec = new MediaRecorder(stream, { mimeType: mime, ...(bits ? { videoBitsPerSecond: bits } : {}) });
  rec.ondataavailable = (e) => { if (e.data.size) partes.push(e.data); };
  rec.onstop = () => {
    soltarTrilhas();
    gravador = null;
    pendente = new Blob(partes, { type: mime.split(";")[0] });
    void enviar();
  };
  gravador = rec;
  rec.start(1000);
  limite = window.setTimeout(parar, DURACAO_MAX_CLIPE_S * 1000);
  window.addEventListener("beforeunload", segurar);
  mudar({ fase: "gravando", tipo, inicio: Date.now(), nome: nome.trim() || nomePadrao(tipo), url: "", erro: "" });
}

const livre = () => estado.fase === "parado";
const formato = (lista: string[]) => (typeof MediaRecorder === "undefined" ? null : escolherMime(lista, (m) => MediaRecorder.isTypeSupported(m)));

export async function gravarVoz(microfone: string, nome = ""): Promise<void> {
  if (!livre()) return;
  mudar({ fase: "preparando", tipo: "voz", erro: "" });
  try {
    const mime = formato(MIMES_AUDIO);
    if (!mime) throw new Error("sem suporte");
    const mic = await navigator.mediaDevices.getUserMedia({ audio: microfone ? { deviceId: { exact: microfone } } : true });
    trilhas = mic.getTracks();
    comecar(mic, "voz", mime, undefined, nome);
  } catch (e) {
    soltarTrilhas();
    mudar({ fase: "parado", erro: mensagem(e, "voz") });
  }
}

export async function gravarTela(o: { fonte: "monitor" | "window"; altura: 720 | 1080; microfone: string | null; nome?: string }): Promise<void> {
  if (!livre()) return;
  mudar({ fase: "preparando", tipo: "tela", erro: "" });
  try {
    const mime = formato(MIMES_VIDEO);
    if (!mime || !navigator.mediaDevices?.getDisplayMedia) throw new Error("sem suporte");
    const tela = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: o.fonte, width: { max: (o.altura * 16) / 9 }, height: { max: o.altura }, frameRate: { max: 30 } } });
    trilhas = tela.getTracks();
    const stream = new MediaStream(tela.getVideoTracks());
    let aviso = "";
    if (o.microfone !== null) {
      try {
        const mic = await navigator.mediaDevices.getUserMedia({ audio: o.microfone ? { deviceId: { exact: o.microfone } } : true });
        trilhas.push(...mic.getTracks());
        mic.getAudioTracks().forEach((t) => stream.addTrack(t));
      } catch { aviso = "Sem acesso ao microfone: a tela está sendo gravada sem som."; }
    }
    // O botão "parar de compartilhar" do navegador também encerra.
    tela.getVideoTracks()[0]?.addEventListener("ended", parar);
    comecar(stream, "tela", mime, o.altura === 1080 ? 2_500_000 : 1_500_000, o.nome ?? "");
    if (aviso) mudar({ erro: aviso });
  } catch (e) {
    soltarTrilhas();
    mudar({ fase: "parado", erro: mensagem(e, "tela") });
  }
}

export function parar(): void { if (gravador && gravador.state !== "inactive") gravador.stop(); }
export const limparErro = () => mudar({ erro: "" });
export const reenviar = () => void enviar();
export function descartar(): void {
  pendente = null;
  if (estado.url) URL.revokeObjectURL(estado.url);
  window.removeEventListener("beforeunload", segurar);
  mudar({ fase: "parado", url: "", erro: "" });
}

export async function alternarCamera(): Promise<void> {
  if (estado.camera) { estado.camera.getTracks().forEach((t) => t.stop()); return mudar({ camera: null }); }
  try {
    mudar({ camera: await navigator.mediaDevices.getUserMedia({ video: { width: 480, height: 480 } }), erro: "" });
  } catch { mudar({ erro: "Permita o acesso à câmera no navegador." }); }
}
