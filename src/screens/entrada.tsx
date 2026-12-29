"use client";

/** A área de entrada: perguntar à Emma, retomar conversas e tarefas e criar qualquer coisa. */
import {
  ArrowUp, Bot, ChartColumn, CheckCircle2, ChevronDown, ClipboardCheck, Ellipsis, FileText, Folder, Glasses, Globe, Hash, ImageIcon, LayoutDashboard, ListTodo, MessageSquare,
  Mic, Paperclip, Pencil, PenTool, Plus, ScrollText, Send, Sheet, Shapes, Square, SquarePen, Video, X, type LucideIcon,
} from "lucide-react";
import { useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { clientOf, dm, TODAY } from "@/lib/example";
import { uid } from "@/lib/forms";
import { update, useStored } from "@/lib/store";
import { useApp } from "@/components/shell/app-context";
import { listsOf, runAction, type ActionKind } from "@/components/emma/brain";
import { useDictation, useEmma } from "@/components/emma/chat";
import { real } from "@/lib/dados-reais";
import { ME } from "@/lib/profile";
import { Messages } from "@/components/emma/messages";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Select, Textarea } from "@/components/ui/field";
import { MenuItem, MenuLabel, MenuSeparator, Popover } from "@/components/ui/menu";
import { StatusRing } from "@/components/ui/status-ring";
import { useToast } from "@/components/ui/toast";
import { DeleteButton, FormDialog } from "@/components/blocks";
import { CHAT_SEED } from "./dia";
import { useForms } from "./formularios-dados";
import { DOCS } from "./gestao";

type Mode = "pergunta" | "artefatos" | "video" | "imagens" | "agentes";
const MODES: [Mode, string, LucideIcon, string][] = [
  ["pergunta", "Faça uma pergunta", SquarePen, "Pesquise em seu espaço de trabalho e na web em segundos. O que você quer encontrar?"],
  ["artefatos", "Artefatos", Shapes, "Descreva o que a Emma deve montar: documento, planilha, formulário ou painel."],
  ["video", "Vídeo", Video, "Descreva o vídeo: tema, cliente e duração. A Emma escreve o roteiro cena por cena."],
  ["imagens", "Imagens", ImageIcon, "Descreva a imagem: cliente, formato e o que precisa aparecer. A Emma monta o conceito da arte."],
  ["agentes", "Agentes", Glasses, "Escolha um agente abaixo e peça o que precisa."],
];
const MODE_AGENT: Partial<Record<Mode, string>> = {
  video: "Roteirista de vídeos curtos. Escreva o roteiro em cenas (o que aparece, o que se fala, texto na tela) e prepare um documento com ele.",
  imagens: "Diretor de arte. Descreva o conceito visual (composição, cores, texto na arte e formato) e prepare um documento com o pedido para o design.",
  artefatos: "Monte o artefato pedido usando as ferramentas de documento, planilha, formulário ou painel.",
};

const MODELS = [
  { id: "emma", name: "Emma (automático)", tile: "E", color: "var(--action)", on: true },
  { id: "claude", name: "Claude", tile: "C", color: "var(--tile-orange)", on: true },
  { id: "gpt", name: "GPT", tile: "G", color: "var(--tile-teal)", on: false },
  { id: "gemini", name: "Gemini", tile: "Ge", color: "var(--tile-blue)", on: false },
];
const Tile = ({ m, size = 20 }: { m: (typeof MODELS)[number]; size?: number }) => (
  <span aria-hidden className="inline-flex shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white" style={{ width: size, height: size, background: m.color }}>{m.tile}</span>
);

const PROMPTS = ["Monte um resumo do meu dia", "Crie uma tarefa: revisar o carrossel da Móveis Horizonte para sexta, urgente", "Escreva um roteiro de vídeo de bastidores para a Clínica Bem Viver", "Crie um documento com o briefing de um novo cliente", "O que está atrasado?"];

type Agent = { id: string; name: string; how: string };
const AGENTS: Agent[] = [
  { id: "social", name: "Social media", how: "Planeje posts, legendas e calendário no tom de cada cliente." },
  { id: "trafego", name: "Gestor de tráfego", how: "Analise campanhas, sugira públicos, verbas e testes de anúncio." },
  { id: "comercial", name: "Comercial", how: "Ajude a responder leads, montar propostas e acompanhar o funil." },
  { id: "relatorios", name: "Relatórios", how: "Resuma resultados e tarefas em linguagem simples para o cliente." },
];

const Mark = ({ size = 44 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
    <defs><linearGradient id="emma-mark" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f0559a" /><stop offset="1" stopColor="#6d1a9e" /></linearGradient></defs>
    <path d="M24 2C27 14 34 21 46 24C34 27 27 34 24 46C21 34 14 27 2 24C14 21 21 14 24 2Z" fill="url(#emma-mark)" />
    <circle cx="40" cy="9" r="4" fill="#f59e0b" />
  </svg>
);

/* ---------- Barra de criação ---------- */

function DockButton({ label, icon: Icon, style, badge, ...rest }: { label: string; icon: LucideIcon; style: string; badge?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...rest} className="group relative flex w-[4.75rem] flex-col items-center gap-2 rounded-xl py-1 text-sm font-medium">
      <span aria-hidden className={cn("flex size-12 items-center justify-center rounded-full transition-transform group-hover:-translate-y-0.5", style)}><Icon size={21} /></span>
      {badge ? <span className="absolute -top-1 right-0 rounded-full bg-[#e6f6ec] px-1.5 text-[9px] font-bold uppercase tracking-wide text-[#12663c]">{badge}</span> : null}
      {label}
    </button>
  );
}

function Dock() {
  const app = useApp();
  const toast = useToast();
  const [message, setMessage] = useState(false);
  const [space, setSpace] = useState(false);
  const [room, setRoom] = useState("geral");
  const [channels] = useStored<string[]>("canais", ["geral", "conteudo", "trafego", "comercial"]);
  const [text, setText] = useState("");
  const lists = listsOf(app);
  const make = (kind: ActionKind, data: Parameters<typeof runAction>[1]["data"]) => { const [to, p] = runAction(app, { id: uid("a"), kind, data, state: "" }); app.navigate(to, p); };
  const send = () => {
    if (!text.trim()) return;
    update<typeof CHAT_SEED>("chat", CHAT_SEED, (all) => ({ ...all, [room]: [...(all[room] ?? []), { id: Date.now(), who: ME, text: text.trim(), when: "agora", replies: [] }] }));
    setText(""); setMessage(false); toast(`Mensagem enviada em #${room}.`);
  };
  const pickList = (label: string, icon: LucideIcon, button: React.ReactNode | ((p: object) => React.ReactNode), onPick: (l: string) => void) => (
    <Popover label={label} role="menu" trigger={(p) => (typeof button === "function" ? button(p) : button)}>
      {(close) => <><MenuLabel>{label}</MenuLabel>{lists.map((l) => <MenuItem key={l} icon={icon} onSelect={() => { close(); onPick(l); }}>{l}</MenuItem>)}</>}
    </Popover>
  );
  const folders = app.spaces.flatMap((s) => s.folders.map((f) => ({ space: s.name, folder: f.name })));
  const group = "flex flex-col gap-2";
  const title = "px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-faint";
  return (
    <nav aria-label="Criar" className="z-10 -mx-3 mt-auto flex flex-wrap items-start justify-center gap-x-4 gap-y-3 bg-bg px-3 pb-3 pt-3 md:sticky md:bottom-0 md:-mx-5 md:border-t md:border-line md:px-5">
      <div className={group}><h2 className={title}>Colaborar</h2><div className="flex gap-1">
        <DockButton label="Tarefa" icon={CheckCircle2} style="bg-[var(--tile-black)] text-white" onClick={app.openCreate} />
        <DockButton label="Mensagem" icon={Send} style="bg-[var(--tile-blue)] text-white" onClick={() => setMessage(true)} />
      </div></div>
      <span aria-hidden className="mt-8 h-14 w-px bg-line max-md:hidden" />
      <div className={group}><h2 className={title}>Organizar</h2><div className="flex gap-1">
        <Popover label="Criar lista em" role="menu" trigger={(p) => <DockButton {...p} label="Lista" icon={ListTodo} style="bg-subtle text-ink" />}>
          {(close) => <><MenuLabel>Criar lista em</MenuLabel>{folders.map((f) => <MenuItem key={`${f.space}/${f.folder}`} icon={Folder} hint={f.space} onSelect={() => { close(); app.newList(f.space, f.folder); }}>{f.folder}</MenuItem>)}</>}
        </Popover>
        {pickList("Adicionar canal na lista", Hash, (p: object) => <DockButton {...p} label="Canal" icon={Hash} style="border border-line bg-surface text-[var(--tile-blue)]" />, (l) => { app.setSetup(l, { channel: true }); app.navigate("lista", `${l}|canal`); })}
        <DockButton label="Espaço" icon={Folder} style="bg-gradient-to-br from-[#8b3fd1] to-[#d4286a] text-white" onClick={() => setSpace(true)} />
      </div></div>
      <span aria-hidden className="mt-8 h-14 w-px bg-line max-lg:hidden" />
      <div className={group}><h2 className={title}>Criar</h2><div className="flex flex-wrap justify-center gap-1">
        <DockButton label="Documento" icon={FileText} style="bg-[var(--tile-blue)] text-white" onClick={() => app.navigate("editor-de-documento", "novo")} />
        {pickList("Criar planilha na lista", Sheet, (p: object) => <DockButton {...p} label="Planilhas" icon={Sheet} badge="Novo" style="bg-[var(--tile-green)] text-white" />, (l) => make("planilha", { list: l }))}
        <DockButton label="Formulário" icon={ClipboardCheck} style="bg-[var(--tile-indigo)] text-white" onClick={() => make("formulario", { title: "Novo formulário", client: app.client === "all" ? "" : app.client, list: lists.includes("Máquina de Conteúdo") ? "Máquina de Conteúdo" : lists[0] })} />
        {pickList("Criar painel na lista", ChartColumn, (p: object) => <DockButton {...p} label="Painéis" icon={ChartColumn} style="bg-[var(--tile-violet)] text-white" />, (l) => make("painel", { list: l }))}
        <Popover label="Mais opções para criar" role="menu" align="end" trigger={(p) => <DockButton {...p} label="Mais" icon={Ellipsis} style="bg-subtle text-muted" />}>
          {(close) => <>{([["Quadro branco", PenTool, "editor-de-quadro", "novo"], ["Reunião", Video, "agenda", "novo"], ["Cliente", LayoutDashboard, "clientes", "novo"], ["Artigo do blog", ScrollText, "editor-de-artigo", "novo"], ["Funil", ChartColumn, "funis", ""]] as const).map(([n, icon, to, p]) => <MenuItem key={n} icon={icon} onSelect={() => { close(); app.navigate(to, p || undefined); }}>{n}</MenuItem>)}</>}
        </Popover>
      </div></div>

      <Dialog open={message} onClose={() => setMessage(false)} title="Nova mensagem" footer={<><Button onClick={() => setMessage(false)}>Cancelar</Button><Button variant="primary" icon={Send} disabled={!text.trim()} onClick={send}>Enviar</Button></>}>
        <div className="flex flex-col gap-3">
          <Field label="Canal">{(p) => <Select {...p} value={room} onChange={(e) => setRoom(e.target.value)}>{channels.map((c) => <option key={c} value={c}>#{c}</option>)}</Select>}</Field>
          <Field label="Mensagem">{(p) => <Textarea {...p} autoFocus rows={4} value={text} onChange={(e) => setText(e.target.value)} />}</Field>
        </div>
      </Dialog>
      <FormDialog open={space} title="Novo espaço" saveLabel="Criar espaço" initial={{}} fields={[{ key: "name", label: "Nome do espaço", required: true }]} onClose={() => setSpace(false)}
        onSave={({ name }) => { const n = name.trim(); if (app.spaces.some((s) => s.name.toLowerCase() === n.toLowerCase())) { toast("Já existe um espaço com esse nome."); return; } app.setSpaces([...app.spaces, { name: n, folders: [] }]); app.navigate("espaco", n); }} />
    </nav>
  );
}

/* ---------- Conteúdo de cada aba ---------- */

function Artifacts() {
  const app = useApp();
  const [forms] = useForms();
  const items = [
    // Documentos ainda são de exemplo na plataforma ligada, então não aparecem aqui.
    ...(real() ? [] : DOCS).map((d) => ({ id: d.id, name: d.title || "Sem título", kind: "Documento", icon: FileText, color: "var(--tile-blue)", open: () => app.navigate("editor-de-documento", d.id), client: d.client })),
    ...forms.map((f) => ({ id: f.id, name: f.name, kind: "Formulário", icon: ClipboardCheck, color: "var(--tile-indigo)", open: () => app.navigate("formularios", f.id), client: f.client })),
  ].filter((i) => app.client === "all" || !i.client || i.client === app.client);
  return (
    <section aria-label="Artefatos prontos">
      <h2 className="mb-2 font-semibold">Seus artefatos</h2>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">{items.slice(0, 9).map((i) => (
        <li key={i.id}><button type="button" onClick={i.open} className="flex w-full items-center gap-2 rounded-xl border border-line bg-surface p-2.5 text-left hover:border-action">
          <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-lg text-white" style={{ background: i.color }}><i.icon size={16} /></span>
          <span className="min-w-0"><span className="block truncate font-medium">{i.name}</span><span className="block truncate text-xs text-muted">{i.kind}{i.client ? `, ${clientOf(i.client)?.name}` : ""}</span></span>
        </button></li>
      ))}</ul>
    </section>
  );
}

function Agents({ active, onUse }: { active: string; onUse: (a: Agent | null) => void }) {
  const [agents, setAgents] = useStored<Agent[]>("agentesEmma", AGENTS);
  const [edit, setEdit] = useState<Agent | null>(null);
  return (
    <section aria-label="Agentes">
      <div className="mb-2 flex items-center gap-2"><h2 className="mr-auto font-semibold">Agentes da Emma</h2><Button size="sm" icon={Plus} onClick={() => setEdit({ id: "", name: "", how: "" })}>Novo agente</Button></div>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">{agents.map((a) => (
        <li key={a.id} className={cn("flex flex-col gap-2 rounded-xl border bg-surface p-3", active === a.id ? "border-action" : "border-line")}>
          <p className="flex items-center gap-2 font-semibold"><Bot size={16} aria-hidden className="text-muted" />{a.name}</p>
          <p className="text-muted">{a.how}</p>
          <div className="mt-auto flex items-center gap-1">
            <Button size="sm" variant={active === a.id ? "primary" : "secondary"} aria-pressed={active === a.id} onClick={() => onUse(active === a.id ? null : a)}>{active === a.id ? "Em uso" : "Usar"}</Button>
            <IconButton icon={Pencil} label={`Editar agente ${a.name}`} size={14} onClick={() => setEdit(a)} />
            <DeleteButton label={`Excluir agente ${a.name}`} size={14} onConfirm={() => { if (active === a.id) onUse(null); setAgents((l) => l.filter((x) => x.id !== a.id)); }} />
          </div>
        </li>
      ))}</ul>
      <FormDialog open={!!edit} title={edit?.id ? "Editar agente" : "Novo agente"} onClose={() => setEdit(null)} initial={edit ? { name: edit.name, how: edit.how } : {}}
        fields={[{ key: "name", label: "Nome", required: true }, { key: "how", label: "Como ele deve agir", required: true }]}
        onSave={(v) => setAgents((l) => (edit!.id ? l.map((x) => (x.id === edit!.id ? { ...x, name: v.name, how: v.how } : x)) : [...l, { id: uid("ag"), name: v.name, how: v.how }]))} />
    </section>
  );
}

/* ---------- Tela ---------- */

export function EntryScreen() {
  const app = useApp();
  const toast = useToast();
  const { chats, chat, busy, send, stop, decide, remove, open, fresh } = useEmma();
  const [mode, setMode] = useState<Mode>("pergunta");
  const [text, setText] = useState("");
  const [web, setWeb] = useState(false);
  const [files, setFiles] = useState<string[]>([]);
  const [agent, setAgent] = useState<Agent | null>(null);
  const [model, setModel] = useStored("modeloEmma", "emma");
  const [promo, setPromo] = useStored("avisoEmma", true);
  const input = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const mic = useDictation((t) => setText((v) => `${v} ${t}`.trim()), () => toast("O microfone não está disponível aqui. Digite o pedido."));

  const submit = () => {
    if (!text.trim() || busy) return;
    const m = MODELS.find((x) => x.id === model)!;
    const how = [agent ? `${agent.name}. ${agent.how}` : "", MODE_AGENT[mode] ?? ""].filter(Boolean).join(" ");
    void send(text, { web, attachments: files, agent: how || undefined, extraNote: m.on ? undefined : `O ${m.name} ainda não está conectado; quem respondeu foi a Emma.` });
    setText(""); setFiles([]);
  };
  const tasks = app.tasks.filter((t) => t.status !== "publicado" && (app.client === "all" || t.client === app.client)).sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999")).slice(0, 4);
  const current = MODELS.find((x) => x.id === model)!;
  const hero = !chat;

  return (
    <div className="mx-auto flex w-full max-w-[64rem] grow flex-col gap-4">
      <header className={cn("flex items-center justify-center gap-3", hero ? "max-md:pt-0" : "justify-between")}>
        <div className="flex items-center gap-2"><Mark size={hero ? 44 : 30} /><h1 className={cn("font-bold tracking-tight", hero ? "text-4xl" : "text-xl")}>Emma</h1></div>
        {chat ? <Button icon={SquarePen} onClick={fresh}>Nova conversa</Button> : null}
      </header>

      {chat ? <Messages messages={chat.messages} decide={decide} /> : null}

      <div>
        <div role="group" aria-label="O que fazer com a Emma" className="flex gap-1 overflow-x-auto px-5 [scrollbar-width:none] max-md:px-1">
          {MODES.map(([id, name, Icon]) => (
            <button key={id} type="button" aria-pressed={mode === id} onClick={() => { setMode(id); input.current?.focus({ preventScroll: true }); }} className={cn("flex min-h-11 shrink-0 items-center gap-2 rounded-t-2xl px-4 font-medium", mode === id ? "bg-subtle text-ink" : "text-muted hover:text-ink")}>
              <Icon size={17} aria-hidden />{name}
            </button>
          ))}
        </div>
        <div className="rounded-3xl bg-subtle p-2.5">
          <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="rounded-2xl border border-line-strong bg-surface p-3 focus-within:border-action">
            <textarea ref={input} rows={2} aria-label="Pergunte ou peça à Emma" placeholder={mic.listening ? "Ouvindo…" : MODES.find((m) => m[0] === mode)![3]} value={text} onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }}
              className="w-full resize-none bg-transparent px-1 text-base outline-none placeholder:text-faint focus-visible:outline-none" />
            {files.length || web || agent ? (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {[...(web ? [["web", "Pesquisa na web"]] : []), ...(agent ? [["agent", `Agente: ${agent.name}`]] : []), ...files.map((f) => [`f:${f}`, f])].map(([key, label]) => (
                  <span key={key} className="inline-flex h-7 items-center gap-1 rounded-full bg-tint pl-2.5 pr-1 text-xs font-medium text-tint-ink">{label}
                    <button type="button" aria-label={`Tirar ${label}`} onClick={() => (key === "web" ? setWeb(false) : key === "agent" ? setAgent(null) : setFiles((l) => l.filter((f) => `f:${f}` !== key)))} className="rounded-full p-0.5 hover:bg-hover"><X size={12} aria-hidden /></button>
                  </span>
                ))}
              </div>
            ) : null}
            <div className="flex flex-wrap items-center gap-1">
              <Popover label="Adicionar ao pedido" role="menu" trigger={(p) => <IconButton {...p} icon={Plus} label="Adicionar ao pedido" />}>
                {(close) => <>
                  <MenuItem icon={Paperclip} onSelect={() => { close(); picker.current?.click(); }}>Anexar arquivo</MenuItem>
                  <MenuItem icon={Globe} checked={web} onSelect={() => { close(); setWeb(!web); }}>Pesquisar na web</MenuItem>
                  <MenuSeparator /><MenuLabel>Criar agora</MenuLabel>
                  <MenuItem icon={CheckCircle2} onSelect={() => { close(); app.openCreate(); }}>Nova tarefa</MenuItem>
                  <MenuItem icon={FileText} onSelect={() => { close(); app.navigate("editor-de-documento", "novo"); }}>Novo documento</MenuItem>
                </>}
              </Popover>
              <input ref={picker} type="file" multiple className="sr-only" tabIndex={-1} aria-label="Arquivos para a Emma" onChange={(e) => { setFiles((l) => [...l, ...Array.from(e.target.files ?? []).map((f) => f.name)]); e.target.value = ""; }} />
              <Popover label="Pedidos prontos" role="menu" className="w-96" trigger={(p) => <IconButton {...p} icon={ScrollText} label="Pedidos prontos" />}>
                {(close) => <>{PROMPTS.map((x) => <MenuItem key={x} onSelect={() => { close(); setText(x); input.current?.focus(); }}>{x}</MenuItem>)}</>}
              </Popover>
              <div className="ml-auto flex items-center gap-1.5">
                <Popover label="Modelo de IA" role="menu" align="end" className="w-64" trigger={(p) => <button type="button" {...p} aria-label={`Modelo de IA: ${current.name}`} className="flex min-h-8 items-center gap-1.5 rounded-lg px-2 font-medium hover:bg-hover max-md:min-h-10"><Tile m={current} /><span className="max-sm:sr-only">{current.id === "emma" ? "Emma" : current.name}</span><ChevronDown size={14} aria-hidden /></button>}>
                  {(close) => <>{MODELS.map((m) => <MenuItem key={m.id} checked={model === m.id} leading={<Tile m={m} />} hint={m.on ? undefined : "conectar"} onSelect={() => { close(); setModel(m.id); }}>{m.name}</MenuItem>)}<MenuSeparator /><MenuItem icon={Plus} onSelect={() => { close(); app.navigate("integracoes"); }}>Conectar outro modelo</MenuItem></>}
                </Popover>
                <button type="button" aria-label={mic.listening ? "Parar de ouvir" : "Falar com a Emma"} aria-pressed={mic.listening} onClick={mic.toggle} className={cn("flex size-10 items-center justify-center rounded-full", mic.listening ? "bg-action text-white" : "bg-subtle text-muted hover:text-ink")}><Mic size={18} aria-hidden /></button>
                {busy ? <button type="button" aria-label="Parar resposta" onClick={stop} className="flex size-10 items-center justify-center rounded-full bg-action text-white"><Square size={15} aria-hidden /></button>
                  : text.trim() ? <button type="submit" aria-label="Enviar" className="flex size-10 items-center justify-center rounded-full bg-action text-white"><ArrowUp size={18} aria-hidden /></button> : null}
              </div>
            </div>
          </form>
        </div>
      </div>

      {mode === "video" || mode === "imagens" ? (
        <p className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface p-3 text-muted">
          {mode === "video" ? "A Emma entrega o roteiro. Para gerar o vídeo pronto é preciso conectar um serviço de vídeo." : "A Emma entrega o conceito da arte. Para gerar a imagem pronta é preciso conectar um serviço de imagens."}
          <Button size="sm" className="ml-auto" onClick={() => app.navigate("integracoes")}>Ver integrações</Button>
        </p>
      ) : null}
      {mode === "artefatos" ? <Artifacts /> : null}
      {mode === "agentes" ? <Agents active={agent?.id ?? ""} onUse={(a) => { setAgent(a); if (a) input.current?.focus(); }} /> : null}

      {hero && mode === "pergunta" ? (
        <>
          {promo ? (
            <section aria-label="Sobre a Emma" className="flex items-start gap-3 rounded-3xl bg-tint p-4">
              <div className="min-w-0 flex-1">
                <div className="mb-2 flex -space-x-1.5">{MODELS.map((m) => <span key={m.id} className="rounded-full border-2 border-surface bg-surface"><Tile m={m} size={28} /></span>)}</div>
                <h2 className="text-base font-semibold">Emma, a IA que conhece o seu trabalho</h2>
                <p className="mt-0.5 max-w-3xl text-muted">Ela usa o contexto das suas tarefas, documentos e clientes para responder e para preparar o que você pedir. Nada é criado ou enviado sem a sua confirmação.</p>
                <Button variant="primary" className="mt-3" onClick={() => app.navigate("integracoes")}>Configurar a Emma</Button>
              </div>
              <IconButton icon={X} label="Fechar este aviso" onClick={() => setPromo(false)} />
            </section>
          ) : null}
          <div className="grid grid-cols-1 gap-6 px-5 max-md:px-0 md:grid-cols-2">
            <section aria-label="Conversas">
              <h2 className="mb-1 text-sm font-semibold text-muted">Conversas</h2>
              {chats.length ? <ul>{chats.slice(0, 5).map((c) => (
                <li key={c.id} className="flex items-center gap-1"><button type="button" onClick={() => open(c.id)} className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-lg px-1 text-left hover:bg-hover"><MessageSquare size={15} aria-hidden className="shrink-0 text-muted" /><span className="truncate">{c.title}</span></button><DeleteButton label={`Excluir conversa ${c.title}`} size={14} onConfirm={() => remove(c.id)} /></li>
              ))}</ul> : <p className="py-2 text-muted">Nenhuma conversa ainda.</p>}
            </section>
            <section aria-label="Tarefas">
              <h2 className="mb-1 text-sm font-semibold text-muted">Tarefas</h2>
              {tasks.length ? <ul>{tasks.map((t) => (
                <li key={t.id}><button type="button" onClick={() => app.openTask(t.id)} className="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-1 text-left hover:bg-hover">
                  <StatusRing status={t.status} list={t.list} size={16} /><span className="min-w-0 flex-1 truncate">{t.title}{t.client ? <span className="text-muted">, {clientOf(t.client)?.name}</span> : null}</span>
                  {t.due ? <span className={cn("shrink-0 text-xs tabular-nums", t.due < TODAY ? "font-semibold text-bad" : "text-muted")}>{dm(t.due)}</span> : null}
                </button></li>
              ))}</ul> : <p className="py-2 text-muted">Nenhuma tarefa aberta.</p>}
            </section>
          </div>
        </>
      ) : null}

      <Dock />
    </div>
  );
}
