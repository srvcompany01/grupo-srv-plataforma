"use client";

import { Cloud, FileVideo, MapPin, Pencil, Play, RotateCcw, Settings, Upload, Wand2 } from "lucide-react";
import { useRef, useState } from "react";
import { Confirm, DeleteButton, FileDrop, Toolbar } from "@/components/blocks";
import { useApp } from "@/components/shell/app-context";
import { ClientSelect } from "@/components/shell/ClientSelect";
import { Badge, ClientTag, Progress } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, Field, Input, Select, Switch, Textarea } from "@/components/ui/field";
import { Card, EmptyState } from "@/components/ui/states";
import { Segmented } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { excluirVideo } from "@/lib/dados-marketing";
import { avisar, real } from "@/lib/dados-reais";
import { addDays, CLIENTS, clientOf, PEOPLE, TODAY } from "@/lib/example";
import { update, useStored } from "@/lib/store";
import { CLIENT_FILES } from "./cliente";
import { CREATIVES } from "./marketing";

type Destino = { espaco: string; pasta: string; lista: string; modo: "mae" | "subtarefa" | "existente"; tarefa: string };
type Video = { id: number; name: string; size: string; source: string; client: string; dest: string; progress: number; transcript: string; url?: string; type?: string; tag?: string; onde?: Destino | null; usado?: boolean };
const TAGS: [string, string][] = [["organico", "Conteúdo"], ["anuncio", "Criativo"]];
const MODOS: [Destino["modo"], string][] = [["mae", "Tarefa-mãe (nova, na lista)"], ["subtarefa", "Subtarefa (nova, dentro da tarefa)"], ["existente", "Dentro da tarefa que já existe"]];
const DRIVE = [
  { name: "video-do-drive-exemplo.mp4", size: "112.0 MB", tag: "organico", pasta: "Conteúdo orgânico / Reels" }, { name: "depoimento-cliente-exemplo.mp4", size: "86.4 MB", tag: "anuncio", pasta: "Anúncios" },
  { name: "tour-pela-loja-exemplo.mov", size: "203.1 MB", tag: "organico", pasta: "Conteúdo orgânico" }, { name: "bastidores-gravacao-exemplo.mp4", size: "57.9 MB", tag: "organico", pasta: "Bastidores" },
];
export const inboxRules: { dest: string; transcribe: boolean; list: string; owner: string; folder?: string } = { dest: "Criar tarefa de conteúdo", transcribe: true, list: "Máquina de Conteúdo", owner: "Carla Exemplo" };
const grande = (size: string) => size.includes("GB") || parseFloat(size) > 1024;

export function VideoInbox() {
  const app = useApp();
  const toast = useToast();
  const [videos, setVideos] = useStored<Video[]>("videos", [{ id: 1, name: "bastidores-exemplo.mp4", size: "48.2 MB", source: "Google Drive", client: "bemviver", dest: "Criar tarefa de conteúdo", progress: 100, tag: "organico", transcript: "Hoje vamos mostrar como é o primeiro atendimento aqui na clínica…" }]);
  const [aba, setAba] = useState("computador");
  const [tag, setTag] = useState("");
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState("todos");
  const [picked, setPicked] = useState<string[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const [previa, setPrevia] = useState<number | null>(null);
  const [destinando, setDestinando] = useState<number | null>(null);
  const [nome, setNome] = useState<{ id: number; v: string } | null>(null);
  const [pesados, setPesados] = useState<{ files: { name: string; size: string }[]; source: string; tag: string } | null>(null);
  const timers = useRef<number[]>([]);
  const set = (id: number, p: Partial<Video>) => setVideos((v) => v.map((x) => (x.id === id ? { ...x, ...p } : x)));

  const subir = (files: { name: string; size: string; url?: string; type?: string }[], source: string, t: string) => files.forEach((f, i) => {
    const id = Date.now() + i;
    setVideos((v) => [{ id, ...f, source, tag: t, client: app.client === "all" ? "" : app.client, dest: inboxRules.dest, progress: 0, transcript: "" }, ...v]);
    const timer = window.setInterval(() => setVideos((v) => v.map((x) => (x.id !== id || x.progress >= 100 ? x : { ...x, progress: x.progress + 20, transcript: x.progress + 20 >= 100 && inboxRules.transcribe ? "Transcrição de exemplo: texto que apareceria a partir do áudio do vídeo." : "" }))), 350);
    timers.current.push(timer);
    window.setTimeout(() => window.clearInterval(timer), 2500);
  });
  const add = (files: { name: string; size: string }[], source: string, t = tag) => {
    if (real()) return avisar("O envio de vídeos ainda não funciona nesta interface. Nada foi enviado.", "video-envio", 5_000);
    if (app.client === "all") return toast("Escolha o cliente deste material antes de enviar.");
    if (!t) return toast("Marque se o material é Conteúdo ou Criativo antes de enviar.");
    if (files.some((f) => grande(f.size))) return setPesados({ files, source, tag: t });
    subir(files, source, t);
  };
  const send = (v: Video) => {
    if (real()) return avisar("Enviar o vídeo ao destino ainda não funciona nesta interface. O vídeo continua na caixa.", "video-destino", 5_000);
    const file = { name: v.name, size: v.size, url: v.url, type: v.type ?? "video/mp4" };
    const titulo = v.name.replace(/\.[^.]+$/, "");
    if (v.dest === "Arquivos do cliente") update(`arquivos:${v.client}`, CLIENT_FILES, (list) => [file, ...list]);
    else if (v.dest === "Criativos de anúncio") update("criativos", CREATIVES, (list) => [...list, { id: Date.now(), client: v.client, title: titulo, format: "Vídeo curto", net: "Meta", status: "rascunho", media: v.url ? [file] : undefined }]);
    else app.addTask({ title: `Post: ${titulo}`, client: v.client, list: v.onde?.lista ?? inboxRules.list, parent: v.onde?.modo === "subtarefa" ? v.onde.tarefa : undefined, owners: [inboxRules.owner], format: "Vídeo curto", attachments: [file], post: { network: "Instagram", format: "Vídeo curto", caption: v.transcript, hashtags: "", date: addDays(TODAY, 3), time: "18:00", approval: "rascunho", media: v.url ? [file] : undefined } });
    set(v.id, { usado: true });
    toast(`Vídeo enviado para: ${v.dest.toLowerCase()} (exemplo).`);
  };

  const shown = videos.filter((v) => app.client === "all" || !v.client || v.client === app.client);
  const achados = DRIVE.filter((d) => d.name.toLowerCase().includes(busca.toLowerCase()) && (filtro === "todos" || d.tag === filtro));
  const pv = videos.find((v) => v.id === previa), dv = videos.find((v) => v.id === destinando);
  return (
    <div className="flex max-w-4xl flex-col gap-3">
      <Toolbar><span className="w-64 max-sm:w-full"><ClientSelect /></span><Segmented label="Origem do material" value={aba} onChange={setAba} items={[{ id: "computador", name: "Do computador" }, { id: "drive", name: "Do Google Drive" }]} /><Button variant="ghost" icon={Settings} className="ml-auto" onClick={() => app.navigate("configuracoes-da-caixa")}>Configurações da caixa</Button></Toolbar>
      {aba === "computador" ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2"><span className="text-muted">Este material é:</span><Segmented label="O que você está enviando" value={tag} onChange={setTag} items={TAGS.map(([id, name]) => ({ id, name }))} /></div>
          <FileDrop label={app.client === "all" ? "Escolha o cliente acima e envie os vídeos" : "Enviar vídeos"} accept="video/*" onFiles={(f) => add(f, "Upload")} />
          <p className="text-xs text-faint">MP4 ou MOV, até 4 GB cada, sem compressão (acima de 1 GB a plataforma avisa antes). Vários de uma vez.</p>
        </div>
      ) : app.client === "all" ? <Card><EmptyState icon={Cloud} title="Escolha o cliente" text="Escolha o cliente acima para procurar na pasta dele no Google Drive." /></Card> : (
        <Card title={`Google Drive: ${inboxRules.folder ?? "Vídeos brutos (exemplo)"}`}>
          <Toolbar className="mb-2"><Input aria-label="Nome do vídeo" placeholder="Nome do vídeo (opcional)" value={busca} onChange={(e) => setBusca(e.target.value)} className="!w-60" /><Select aria-label="Tipo" value={filtro} onChange={(e) => setFiltro(e.target.value)} className="!w-40"><option value="todos">Todos</option>{TAGS.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</Select><Button variant="primary" className="ml-auto" disabled={!picked.length} onClick={() => { achados.filter((d) => picked.includes(d.name)).forEach((d) => add([d], "Google Drive", d.tag)); setPicked([]); }}>Importar {picked.length || ""}</Button></Toolbar>
          {achados.length === 0 ? <p className="text-muted">Nenhum vídeo encontrado.</p> : achados.map((d) => <div key={d.name} className="flex min-h-10 items-center gap-2 border-b border-line last:border-0"><Checkbox label={d.name} checked={picked.includes(d.name)} onChange={(v) => setPicked(v ? [...picked, d.name] : picked.filter((x) => x !== d.name))} /><span className="text-xs text-faint">{d.pasta}</span><Badge className="ml-auto">{TAGS.find((t) => t[0] === d.tag)?.[1]}</Badge><span className="w-20 text-right text-xs text-faint">{d.size}</span></div>)}
        </Card>
      )}
      <p className="flex items-center font-semibold">Na caixa<span className="ml-auto text-xs text-faint">{shown.length}</span></p>
      {shown.length === 0 ? <Card><EmptyState icon={FileVideo} title="Caixa vazia" text="Envie um vídeo ou importe do Drive." /></Card> : shown.map((v) => (
        <Card key={v.id}>
          <div className="flex flex-wrap items-center gap-2">
            <FileVideo size={18} aria-hidden className="text-muted" />
            {nome?.id === v.id ? <Input autoFocus aria-label="Novo nome do vídeo" value={nome.v} className="min-w-40 flex-1" onChange={(e) => setNome({ id: v.id, v: e.target.value })} onBlur={() => { if (nome.v.trim()) set(v.id, { name: nome.v.trim() }); setNome(null); }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setNome(null); }} />
              : <span className="flex min-w-40 flex-1 items-center gap-1"><span className="truncate font-medium">{v.name}</span><IconButton icon={Pencil} size={13} label={`Renomear ${v.name}`} className="size-7" onClick={() => setNome({ id: v.id, v: v.name })} /></span>}
            {v.client ? <ClientTag id={v.client} /> : null}
            <span className="text-xs text-faint">{v.size}, {v.source}</span>
            <Select aria-label="Tag do material" value={v.tag ?? ""} onChange={(e) => set(v.id, { tag: e.target.value })} className="!w-32">{v.tag ? null : <option value="">Sem tag</option>}{TAGS.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</Select>
            <Badge tone={v.usado ? "info" : v.progress < 100 ? "warn" : "ok"}>{v.usado ? "Já virou post" : v.progress < 100 ? "Importando" : "Pronto para usar"}</Badge>
            <DeleteButton label={`Excluir ${v.name}`} text={`Excluir “${v.name}” para sempre? Não dá para desfazer.`} onConfirm={() => { excluirVideo(v); setVideos((x) => x.filter((y) => y.id !== v.id)); }} />
          </div>
          {v.progress < 100 ? <div className="mt-2"><Progress value={v.progress} label={`Enviando ${v.name}`} /><p className="text-xs text-muted">Enviando (simulação)… {v.progress}%</p></div> : (<>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <Badge tone="ok">Áudio extraído</Badge>
              <Badge tone={v.transcript ? "ok" : "neutral"}>{v.transcript ? "Transcrição pronta" : "Transcrição: aguardando"}</Badge>
              <Button size="sm" variant="ghost" icon={MapPin} onClick={() => setDestinando(v.id)}>{v.onde ? `${v.onde.lista} (${v.onde.modo === "mae" ? "tarefa-mãe" : v.onde.modo === "subtarefa" ? "subtarefa" : "na tarefa existente"})` : "Sem destino · escolher"}</Button>
              <span className="ml-auto flex flex-wrap gap-1">
                <Button size="sm" variant="ghost" icon={Play} onClick={() => setPrevia(v.id)}>Prévia</Button>
                <Button size="sm" variant="ghost" icon={Wand2} aria-expanded={open === v.id} onClick={() => { if (!v.transcript) set(v.id, { transcript: "Transcrição de exemplo: texto que apareceria a partir do áudio do vídeo." }); setOpen(open === v.id ? null : v.id); }}>{v.transcript ? "Transcrição" : "Transcrever"}</Button>
                {v.usado ? <><Button size="sm" variant="ghost" onClick={() => app.navigate("agendamentos")}>Ver post</Button><Button size="sm" icon={RotateCcw} onClick={() => set(v.id, { usado: false })}>Reutilizar</Button></> : null}
              </span>
            </div>
            {open === v.id ? <Textarea aria-label={`Transcrição de ${v.name}`} value={v.transcript} placeholder="Sem transcrição" onChange={(e) => set(v.id, { transcript: e.target.value })} /> : null}
            {v.usado ? null : <div className="mt-2 grid items-end gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <Field label="Cliente">{(p) => <Select {...p} value={v.client} onChange={(e) => set(v.id, { client: e.target.value })}><option value="">Escolher cliente</option>{CLIENTS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field>
              <Field label="Destino">{(p) => <Select {...p} value={v.dest} onChange={(e) => set(v.id, { dest: e.target.value })}>{["Criar tarefa de conteúdo", "Arquivos do cliente", "Criativos de anúncio"].map((d) => <option key={d}>{d}</option>)}</Select>}</Field>
              <Button variant="primary" disabled={!v.client} onClick={() => send(v)}>Enviar ao destino</Button>
            </div>}
          </>)}
        </Card>
      ))}
      <Dialog open={!!pv} onClose={() => setPrevia(null)} title="Prévia">
        {pv ? <><p className="mb-2 truncate text-muted">{pv.name}</p>{pv.url ? <video src={pv.url} controls autoPlay playsInline className="max-h-[60vh] w-full rounded-lg bg-black" /> : <div className="flex aspect-video items-center justify-center rounded-lg bg-black text-white"><Upload size={20} aria-hidden /><span className="ml-2">Vídeo de exemplo</span></div>}</> : null}
      </Dialog>
      {dv ? <EscolherDestino key={dv.id} video={dv} onClose={() => setDestinando(null)} onSave={(onde) => { set(dv.id, { onde }); setDestinando(null); }} /> : null}
      <Confirm open={!!pesados} title="Vídeo acima de 1 GB" text="A plataforma guarda o vídeo sem comprimir, mas o envio demora mais e o Instagram pode recusar ou recomprimir o arquivo." action="Enviar mesmo assim" onClose={() => setPesados(null)} onConfirm={() => { if (pesados) subir(pesados.files, pesados.source, pesados.tag); }} />
    </div>
  );
}

/** Espaço, pasta, lista e tarefa para onde o vídeo vai. */
function EscolherDestino({ video, onClose, onSave }: { video: Video; onClose: () => void; onSave: (d: Destino | null) => void }) {
  const app = useApp();
  const [d, setD] = useState<Destino>(video.onde ?? { espaco: "", pasta: "", lista: "", modo: "mae", tarefa: "" });
  const comListas = app.spaces.filter((s) => s.folders.some((f) => f.lists.length));
  const espaco = comListas.find((s) => s.name === d.espaco);
  const pasta = espaco?.folders.find((f) => f.name === d.pasta);
  const tarefas = app.tasks.filter((t) => t.list === d.lista && (d.modo === "existente" ? !!t.post : !t.parent));
  return (
    <Dialog open onClose={onClose} title="Para onde vai este vídeo?" footer={<>{video.onde ? <Button variant="ghost" onClick={() => onSave(null)}>Remover destino</Button> : null}<Button variant="primary" disabled={!d.lista || (d.modo !== "mae" && !d.tarefa)} onClick={() => onSave(d)}>Salvar destino</Button></>}>
      <div className="flex flex-col gap-3">
        <p className="truncate text-muted">{video.name}{video.client ? ` · ${clientOf(video.client)?.name}` : ""}</p>
        <Field label="Espaço">{(p) => <Select {...p} value={d.espaco} onChange={(e) => setD({ ...d, espaco: e.target.value, pasta: "", lista: "", tarefa: "" })}><option value="">Escolha…</option>{comListas.map((s) => <option key={s.name}>{s.name}</option>)}</Select>}</Field>
        <Field label="Pasta">{(p) => <Select {...p} value={d.pasta} disabled={!espaco} onChange={(e) => setD({ ...d, pasta: e.target.value, lista: "", tarefa: "" })}><option value="">Escolha…</option>{espaco?.folders.map((f) => <option key={f.name}>{f.name}</option>)}</Select>}</Field>
        <Field label="Lista">{(p) => <Select {...p} value={d.lista} disabled={!pasta} onChange={(e) => setD({ ...d, lista: e.target.value, tarefa: "" })}><option value="">Escolha…</option>{pasta?.lists.map((l) => <option key={l}>{l}</option>)}</Select>}</Field>
        <fieldset className="flex flex-col gap-1"><legend className="mb-1 text-xs font-medium">Como o vídeo entra</legend>{MODOS.map(([id, n]) => <label key={id} className="flex items-center gap-2"><input type="radio" name="modo" checked={d.modo === id} onChange={() => setD({ ...d, modo: id, tarefa: "" })} />{n}</label>)}</fieldset>
        {d.modo === "mae" ? null : <Field label={d.modo === "subtarefa" ? "Tarefa onde criar a subtarefa" : "Tarefa que recebe o vídeo"}>{(p) => <Select {...p} value={d.tarefa} disabled={!d.lista} onChange={(e) => setD({ ...d, tarefa: e.target.value })}><option value="">Escolha…</option>{tarefas.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</Select>}</Field>}
        <p className="text-xs text-faint">A IA usa exatamente este destino quando criar o post: ela não escolhe sozinha.</p>
      </div>
    </Dialog>
  );
}

type Ficha = { pasta: string; tom: string; hashtags: string; chamada: string; observacoes: string };
const FICHA: Ficha = { pasta: "", tom: "Próximo e direto, sem gírias.", hashtags: "#belem #marca", chamada: "Chame no WhatsApp pelo link da bio", observacoes: "" };

export function InboxSettings() {
  const toast = useToast();
  const app = useApp();
  const [v, setV] = useState({ ...inboxRules, folder: inboxRules.folder ?? "Vídeos brutos (exemplo)", notify: true, max: "500" });
  const [fichas, setFichas] = useStored<Record<string, Ficha>>("caixa:fichas", {});
  const cliente = clientOf(app.client) ?? CLIENTS[0];
  return (
    <div className="flex flex-col gap-3">
      <Toolbar><span className="w-64 max-sm:w-full"><ClientSelect /></span><Button variant="ghost" className="ml-auto" onClick={() => app.navigate("caixa-de-videos")}>Voltar à caixa</Button></Toolbar>
      <div className="grid items-start gap-3 lg:grid-cols-2">
        {cliente ? <Card title={`Ficha de conteúdo · ${cliente.name}`}><FichaForm key={cliente.id} inicial={fichas[cliente.id] ?? FICHA} onSave={(f) => { setFichas((a) => ({ ...a, [cliente.id]: f })); toast("Ficha salva (exemplo)."); }} /></Card> : null}
        <div className="flex flex-col gap-3">
          <Card title="Google Drive">
            <p className="text-muted">Integração ligada. Compartilhe a pasta do cliente, como Leitor, com este e-mail:</p>
            <p className="my-2 break-all rounded-lg bg-subtle px-2 py-1 font-mono text-xs">drive-exemplo@plataforma.example</p>
            <p className="text-xs text-faint">Depois cole o link da pasta na ficha. Pastas com “orgânico” ou “anúncio” no nome são reconhecidas sozinhas.</p>
          </Card>
          <Card title="Regras da caixa de entrada">
            <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); Object.assign(inboxRules, v); toast("Configurações guardadas nesta sessão."); }}>
              <Field label="Pasta do Google Drive" hint="Demonstração: nada é lido do Drive.">{(p) => <Input {...p} value={v.folder} onChange={(e) => setV({ ...v, folder: e.target.value })} />}</Field>
              <Field label="Destino padrão">{(p) => <Select {...p} value={v.dest} onChange={(e) => setV({ ...v, dest: e.target.value })}>{["Criar tarefa de conteúdo", "Arquivos do cliente", "Criativos de anúncio"].map((d) => <option key={d}>{d}</option>)}</Select>}</Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Lista das novas tarefas">{(p) => <Select {...p} value={v.list} onChange={(e) => setV({ ...v, list: e.target.value })}>{app.spaces.flatMap((s) => s.folders.flatMap((f) => f.lists)).map((d) => <option key={d}>{d}</option>)}</Select>}</Field>
                <Field label="Responsável padrão">{(p) => <Select {...p} value={v.owner} onChange={(e) => setV({ ...v, owner: e.target.value })}>{PEOPLE.map((d) => <option key={d}>{d}</option>)}</Select>}</Field>
              </div>
              <Field label="Tamanho máximo por vídeo (MB)">{(p) => <Input {...p} type="number" min={1} value={v.max} onChange={(e) => setV({ ...v, max: e.target.value })} />}</Field>
              <Switch label="Transcrever automaticamente" checked={v.transcribe} onChange={(x) => setV({ ...v, transcribe: x })} />
              <Switch label="Avisar o responsável quando chegar vídeo" checked={v.notify} onChange={(x) => setV({ ...v, notify: x })} />
              <Button type="submit" variant="primary" className="self-start">Salvar</Button>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}

function FichaForm({ inicial, onSave }: { inicial: Ficha; onSave: (f: Ficha) => void }) {
  const [f, setF] = useState(inicial);
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); onSave(f); }}>
      <Field label="Pasta do Google Drive do cliente">{(p) => <Input {...p} value={f.pasta} placeholder="Cole o link da pasta" onChange={(e) => setF({ ...f, pasta: e.target.value })} />}</Field>
      <Field label="Tom de voz">{(p) => <Textarea {...p} value={f.tom} onChange={(e) => setF({ ...f, tom: e.target.value })} />}</Field>
      <Field label="Hashtags fixas">{(p) => <Textarea {...p} value={f.hashtags} onChange={(e) => setF({ ...f, hashtags: e.target.value })} />}</Field>
      <Field label="Chamada para ação">{(p) => <Input {...p} value={f.chamada} onChange={(e) => setF({ ...f, chamada: e.target.value })} />}</Field>
      <Field label="Observações para a IA">{(p) => <Textarea {...p} value={f.observacoes} placeholder="O que nunca falar, palavras proibidas, produtos em destaque…" onChange={(e) => setF({ ...f, observacoes: e.target.value })} />}</Field>
      <Button type="submit" variant="primary" className="self-start">Salvar ficha</Button>
    </form>
  );
}
