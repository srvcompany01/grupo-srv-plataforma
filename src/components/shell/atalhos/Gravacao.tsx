"use client";

/** Caixas de gravar voz e tela, aviso de gravação em andamento e a lista de clipes. */
import { CircleDot, Download, Mic, Monitor, Play, PlaySquare, Square, Trash2, Video } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { excluirClipeAcao, listarClipesAcao, urlArquivoAcao } from "@/acoes/atalhos";
import type { Clipe } from "@/dominio/atalhos";
import { formatarRelogio } from "@/dominio/formatar";
import { meuId, nomeDaPessoa } from "@/lib/atalhos";
import { papelReal, quando, tamanho } from "@/lib/dados-reais";
import { alternarCamera, descartar, DURACAO_MAX_CLIPE_S, gravarTela, gravarVoz, limparErro, parar, reenviar, useGravacao } from "@/lib/gravador-clipes";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/field";
import { EmptyState, LoadingRows } from "@/components/ui/states";

/** Microfones do computador e o volume do escolhido, enquanto a caixa está aberta. */
function useMicrofone(escolhido: string, ligado: boolean) {
  const [lista, setLista] = useState<MediaDeviceInfo[]>([]);
  const [nivel, setNivel] = useState(0);
  const [erro, setErro] = useState("");
  useEffect(() => {
    if (!ligado) return;
    let vivo = true, fluxo: MediaStream | null = null, audio: AudioContext | null = null, relogio = 0;
    void (async () => {
      try {
        fluxo = await navigator.mediaDevices.getUserMedia({ audio: escolhido ? { deviceId: { exact: escolhido } } : true });
        if (!vivo) return fluxo.getTracks().forEach((t) => t.stop());
        const aparelhos = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "audioinput");
        if (!vivo) return;
        setLista(aparelhos); setErro("");
        audio = new AudioContext();
        const medidor = audio.createAnalyser();
        audio.createMediaStreamSource(fluxo).connect(medidor);
        const amostras = new Uint8Array(medidor.fftSize);
        relogio = window.setInterval(() => {
          medidor.getByteTimeDomainData(amostras);
          setNivel(Math.min(100, Math.round(Math.max(...amostras.map((x) => Math.abs(x - 128))) * 1.6)));
        }, 100);
      } catch { if (vivo) setErro("Permita o acesso ao microfone no navegador."); }
    })();
    return () => { vivo = false; window.clearInterval(relogio); fluxo?.getTracks().forEach((t) => t.stop()); void audio?.close(); setNivel(0); };
  }, [escolhido, ligado]);
  return { lista, nivel, erro };
}

function SeletorMicrofone({ valor, mudar, comSem }: { valor: string; mudar: (v: string) => void; comSem?: boolean }) {
  const semSom = valor === "nenhum";
  const { lista, nivel, erro } = useMicrofone(semSom ? "" : valor, !semSom);
  return (
    <div>
      <div className="flex items-center gap-2"><Mic size={16} aria-hidden className="shrink-0 text-muted" />
        <div className="min-w-0 flex-1">
          <Select aria-label="Microfone" value={valor} onChange={(e) => mudar(e.target.value)}>
            <option value="">Microfone padrão</option>
            {lista.filter((d) => d.deviceId && d.deviceId !== "default").map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || `Microfone ${i + 1}`}</option>)}
            {comSem ? <option value="nenhum">Sem microfone</option> : null}
          </Select>
          <div role="meter" aria-label="Volume do microfone" aria-valuemin={0} aria-valuemax={100} aria-valuenow={nivel} className="mx-1 mt-0.5 h-1 overflow-hidden rounded bg-subtle"><div className="h-full bg-ok" style={{ width: `${nivel}%` }} /></div>
        </div>
      </div>
      {erro && !semSom ? <p role="alert" className="mt-1 text-xs text-bad">{erro}</p> : null}
    </div>
  );
}

const botaoGravar = "!bg-bad !text-white hover:opacity-90";

export function PainelVoz({ fechar, verClipes }: { fechar: () => void; verClipes: () => void }) {
  const g = useGravacao();
  const [mic, setMic] = useState("");
  return (
    <div className="flex w-full flex-col gap-2 p-1.5">
      <SeletorMicrofone valor={mic} mudar={setMic} />
      <Button icon={CircleDot} className={botaoGravar} disabled={g.fase !== "parado"} onClick={() => { void gravarVoz(mic); fechar(); }}>Iniciar gravação</Button>
      <Button variant="ghost" icon={PlaySquare} onClick={() => { fechar(); verClipes(); }}>Clipes</Button>
    </div>
  );
}

export function PainelTela({ fechar, verClipes }: { fechar: () => void; verClipes: () => void }) {
  const g = useGravacao();
  const [fonte, setFonte] = useState<"monitor" | "window">("monitor");
  const [altura, setAltura] = useState<720 | 1080>(1080);
  const [mic, setMic] = useState("");
  const [nome, setNome] = useState("");
  const pode = typeof navigator !== "undefined" && !!navigator.mediaDevices?.getDisplayMedia;
  return (
    <div className="flex w-full flex-col gap-2 p-1.5">
      <div className="flex items-center gap-2"><Monitor size={16} aria-hidden className="shrink-0 text-muted" />
        <div className="min-w-0 flex-1"><Select aria-label="O que gravar" value={fonte} onChange={(e) => setFonte(e.target.value as "window")}><option value="monitor">Tela inteira</option><option value="window">Janela</option></Select></div>
        <div className="w-32"><Select aria-label="Qualidade" value={altura} onChange={(e) => setAltura(Number(e.target.value) as 720)}><option value={1080}>1080p Full HD</option><option value={720}>720p HD</option></Select></div>
      </div>
      <SeletorMicrofone valor={mic} mudar={setMic} comSem />
      <div className="flex items-center gap-2"><Video size={16} aria-hidden className="shrink-0 text-muted" /><Button size="sm" className="flex-1" aria-pressed={!!g.camera} onClick={() => void alternarCamera()}>{g.camera ? "Desligar câmera" : "Ligar câmera"}</Button></div>
      <Input aria-label="Nome do clipe" placeholder="Nome do clipe (opcional)" maxLength={80} value={nome} onChange={(e) => setNome(e.target.value)} />
      {pode ? null : <p role="note" className="text-xs text-warn">Este aparelho não grava a tela. Use o computador.</p>}
      <div className="flex gap-2">
        <Button icon={CircleDot} className={`${botaoGravar} flex-1`} disabled={!pode || g.fase !== "parado"} onClick={() => { void gravarTela({ fonte, altura, microfone: mic === "nenhum" ? null : mic, nome }); fechar(); }}>Gravar clipe</Button>
        <Button variant="ghost" icon={PlaySquare} onClick={() => { fechar(); verClipes(); }}>Clipes</Button>
      </div>
      <p className="text-xs text-faint">Até {DURACAO_MAX_CLIPE_S / 60} minutos. Os clipes ficam visíveis para a equipe.</p>
    </div>
  );
}

/** Fica no topo enquanto grava ou envia; a câmera aparece num canto da tela. */
export function EmAndamento() {
  const g = useGravacao();
  const video = useRef<HTMLVideoElement>(null);
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    if (g.fase !== "gravando") return;
    setAgora(Date.now());
    const i = window.setInterval(() => setAgora(Date.now()), 500);
    return () => window.clearInterval(i);
  }, [g.fase]);
  useEffect(() => { if (video.current && video.current.srcObject !== g.camera) video.current.srcObject = g.camera; });
  return (
    <>
      {g.fase === "gravando" ? (
        <button type="button" onClick={parar} aria-label="Parar gravação" className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-bad px-2 font-semibold tabular-nums text-white">
          <Square size={13} aria-hidden fill="currentColor" />{formatarRelogio(Math.max(0, Math.floor((agora - g.inicio) / 1000)))}
        </button>
      ) : g.fase === "preparando" ? <span role="status" className="text-xs text-muted">Aguardando permissão…</span>
        : g.fase === "enviando" ? <span role="status" className="whitespace-nowrap text-xs text-muted">Salvando clipe {g.pct}%</span> : null}
      {g.fase === "falhou" ? (
        <div role="alert" className="fixed right-2 top-14 z-50 flex w-[min(22rem,calc(100vw-1rem))] flex-col gap-2 rounded-xl border border-line bg-raised p-3 shadow-pop">
          <p className="font-semibold">A gravação não foi salva</p>
          <p className="text-sm text-muted">{g.erro}</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="primary" onClick={reenviar}>Tentar de novo</Button>
            <a className="inline-flex h-7 items-center rounded-lg border border-line-strong px-2.5 text-xs font-medium hover:bg-hover" href={g.url} download={`${g.nome}.${g.extensao}`}>Baixar</a>
            <Button size="sm" variant="ghost" onClick={descartar}>Descartar</Button>
          </div>
        </div>
      ) : null}
      {g.erro && g.fase !== "falhou" ? (
        <div role="alert" className="fixed right-2 top-14 z-50 flex w-[min(22rem,calc(100vw-1rem))] items-center gap-2 rounded-xl border border-line bg-raised p-3 shadow-pop">
          <span className="min-w-0 flex-1 text-sm">{g.erro}</span><Button size="sm" variant="ghost" onClick={limparErro}>Fechar</Button>
        </div>
      ) : null}
      {g.camera ? (
        <div className="fixed bottom-4 left-4 z-50 flex flex-col items-center gap-1">
          <video ref={video} autoPlay muted playsInline aria-label="Sua câmera" className="size-36 rounded-full border-2 border-surface bg-black object-cover shadow-pop [transform:scaleX(-1)]" />
          <span className="flex gap-1">
            <Button size="sm" onClick={() => void video.current?.requestPictureInPicture?.().catch(() => {})}>Flutuar</Button>
            <Button size="sm" onClick={() => void alternarCamera()}>Desligar câmera</Button>
          </span>
        </div>
      ) : null}
    </>
  );
}

export function JanelaClipes({ aberta, fechar }: { aberta: boolean; fechar: () => void }) {
  const g = useGravacao();
  const [lista, setLista] = useState<Clipe[] | null>(null);
  const [erro, setErro] = useState("");
  const [vendo, setVendo] = useState<{ chave: string; url: string } | null>(null);
  const [excluir, setExcluir] = useState<string | null>(null);
  const carregar = useCallback(async () => {
    const r = await listarClipesAcao().catch(() => ({ dados: undefined, erro: "Não foi possível falar com o servidor." }));
    setLista(r.dados ?? []); setErro(r.erro ?? "");
  }, []);
  useEffect(() => { if (aberta) { setVendo(null); setExcluir(null); void carregar(); } }, [aberta, g.salvas, carregar]);
  const abrir = async (c: Clipe, baixar?: boolean) => {
    const r = await urlArquivoAcao(c.chave, baixar ? `${c.nome}.${c.chave.split(".").pop()}` : undefined);
    if (!r.url) return setErro(r.erro ?? "Não foi possível abrir.");
    if (baixar) window.location.assign(r.url); else setVendo({ chave: c.chave, url: r.url });
  };
  return (
    <Dialog open={aberta} onClose={fechar} title="Clipes">
      {erro ? <p role="alert" className="mb-2 text-bad">{erro}</p> : null}
      {lista === null ? <LoadingRows rows={4} /> : !lista.length ? <EmptyState icon={PlaySquare} title="Nenhum clipe ainda" text="Grave a tela ou a voz pelos ícones do topo." /> : (
        <ul className="divide-y divide-line">
          {lista.map((c) => (
            <li key={c.chave} className="py-2">
              <div className="flex items-center gap-2">
                {c.tipo === "tela" ? <Video size={16} aria-hidden className="shrink-0 text-muted" /> : <Mic size={16} aria-hidden className="shrink-0 text-muted" />}
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{c.nome}</span><span className="block text-xs text-muted">{nomeDaPessoa(c.autorId)} · {quando(new Date(c.em).toISOString())} · {tamanho(c.bytes)}</span></span>
                <IconButton icon={Play} label={`Abrir ${c.nome}`} onClick={() => void abrir(c)} />
                <IconButton icon={Download} label={`Baixar ${c.nome}`} onClick={() => void abrir(c, true)} />
                {c.autorId === meuId() || papelReal() === "admin" ? <IconButton icon={Trash2} label={`Excluir ${c.nome}`} onClick={() => setExcluir(c.chave)} /> : null}
              </div>
              {excluir === c.chave ? <div role="alert" className="mt-1 flex items-center gap-2 rounded-lg bg-bad-bg px-2 py-1.5"><span className="min-w-0 flex-1">Excluir de vez? Não dá para desfazer.</span><Button size="sm" variant="danger" onClick={() => void excluirClipeAcao(c.chave).then((r) => { if (r?.erro) setErro(r.erro); setExcluir(null); void carregar(); })}>Excluir</Button><Button size="sm" onClick={() => setExcluir(null)}>Manter</Button></div> : null}
              {vendo?.chave === c.chave ? (c.tipo === "tela" ? <video src={vendo.url} controls autoPlay className="mt-2 max-h-72 w-full rounded-lg bg-black" /> : <audio src={vendo.url} controls autoPlay className="mt-2 w-full" />) : null}
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
