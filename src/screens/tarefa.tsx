"use client";

import { ME } from "@/lib/profile";
import { FileDrop } from "@/components/blocks";
import { useStored, useVersion } from "@/lib/store";
import { seedTemplates } from "@/lib/templates";
import { Gravador } from "@/componentes/tarefas/tela/Gravador";
import { downloadFile, type FileRef } from "@/lib/files";
import { CopyPlus, Download, LayoutTemplate } from "lucide-react";
import { DeleteButton, FilePreview } from "@/components/blocks";
import {
  Activity, AlarmClock, ArrowLeftRight, ArrowRight, AtSign, Bell, Calendar, Check as CheckIcon, ChevronDown, ChevronsLeft, ChevronsRight, CircleDot, Clock, Flag, Hourglass, LayoutGrid, ListChecks, ListFilter, Maximize2,
  MessageSquare, Mic, Paperclip, Play, Plus, Repeat, ScanLine, Search, Send, SmilePlus, Square, Tag, Trash2, User, UserRoundPlus, Video, Workflow, type LucideIcon,
} from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type ChangeEvent } from "react";
import { cn } from "@/lib/cn";
import { CLIENTS, EXEMPLO, clientOf, daysBetween, dm, hm, PEOPLE, TODAY, type Post, type PriorityId, type StatusId, type Task } from "@/lib/example";
import { duplicarTarefasAcao } from "@/acoes/tarefas";
import { aposGravar, extrasOk, real, refDaTarefa, segueTarefa, seguirTarefa } from "@/lib/dados-reais";
import { read } from "@/lib/store";
import { STANDARD_OPTIONS } from "@/lib/lists";
import { PilulasDaTarefa, SeletorEtiquetas } from "./etiquetas";
import { Avatar, Badge, ClientDot, Priority, StatusPill } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, SearchInput, Select, Textarea } from "@/components/ui/field";
import { MenuItem, Popover } from "@/components/ui/menu";
import { Card, EmptyState } from "@/components/ui/states";
import { Segmented } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { useApp } from "@/components/shell/app-context";
import { Check, PostPreview, Toolbar } from "@/components/blocks";
import { StatusPicker, StatusRing } from "@/components/ui/status-ring";
import { FieldIcon, FieldsPanel, FieldValue } from "./campos";
import { AcoesDoComentario, MoverTarefa, TempoReal } from "./tarefa-reais";

export const APPROVAL: Record<Post["approval"], { name: string; tone: "neutral" | "warn" | "bad" | "info" | "ok" }> = {
  rascunho: { name: "Rascunho", tone: "neutral" }, aguardando: { name: "Aguardando o cliente", tone: "warn" }, ajustes: { name: "Ajustes pedidos", tone: "bad" },
  agendado: { name: "Agendado", tone: "info" }, publicado: { name: "Publicado", tone: "ok" },
};
export const ApprovalBadge = ({ a }: { a: Post["approval"] }) => <Badge tone={APPROVAL[a].tone}>{APPROVAL[a].name}</Badge>;
export const PRIORITIES: [PriorityId, string][] = [["urgente", "Urgente"], ["alta", "Alta"], ["normal", "Normal"], ["baixa", "Baixa"]];

function PostSection({ task }: { task: Task }) {
  const app = useApp();
  const toast = useToast();
  const post = task.post;
  const set = (patch: Partial<Post>, note?: string, status?: StatusId) => app.patchTask(task.id, { post: { ...post!, ...patch }, ...(status ? { status } : {}) }, note);
  if (!post) return (
    <button type="button" className="flex min-h-9 items-center gap-2.5 rounded-md text-left hover:bg-hover max-md:min-h-11" onClick={() => app.patchTask(task.id, { post: { network: "Instagram", format: task.format, caption: "", hashtags: "", date: task.due || TODAY, time: "18:00", approval: "rascunho" } }, "criou o post")}><Send size={15} aria-hidden className="text-muted" />Criar post para aprovação do cliente</button>
  );
  return (
    <div className="rounded-xl border border-line p-3">
      <div className="grid gap-4 @3xl:grid-cols-[minmax(0,1fr)_16rem]">
        <div className="flex min-w-0 flex-col gap-3">
          {post.feedback ? <p role="note" className="rounded-lg bg-warn-bg px-3 py-2 text-warn"><strong>Pedido do cliente:</strong> {post.feedback}</p> : null}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Rede">{(p) => <Select {...p} value={post.network} onChange={(e) => set({ network: e.target.value as Post["network"] })}><option>Instagram</option><option>Google Meu Negócio</option><option>Blog</option></Select>}</Field>
            <div className="col-span-full flex flex-col gap-2">
              <FileDrop label="Enviar imagem ou vídeo da peça" accept="image/*,video/*" onFiles={(f) => set({ media: [...(post.media ?? []), ...f] }, "enviou a peça")} />
              {post.media?.length ? <ul className="flex flex-wrap gap-2">{post.media.map((m, i) => <li key={m.name + i} className="flex items-center gap-1 rounded-lg border border-line py-1 pl-2"><span className="max-w-40 truncate">{m.name}</span><DeleteButton label={`Remover peça ${m.name}`} size={14} onConfirm={() => set({ media: post.media!.filter((_, j) => j !== i) }, "removeu uma peça")} /></li>)}</ul> : null}
            </div>
            <Field label="Formato">{(p) => <Select {...p} value={post.format} onChange={(e) => set({ format: e.target.value })}>{["Imagem", "Carrossel", "Vídeo curto", "Stories", "Artigo"].map((f) => <option key={f}>{f}</option>)}</Select>}</Field>
            <Field label="Data">{(p) => <Input {...p} type="date" value={post.date} onChange={(e) => set({ date: e.target.value })} />}</Field>
            <Field label="Hora">{(p) => <Input {...p} type="time" value={post.time} onChange={(e) => set({ time: e.target.value })} />}</Field>
          </div>
          <Field label="Legenda" hint={`${post.caption.length} de 2.200 caracteres`}>{(p) => <Textarea {...p} rows={4} maxLength={2200} value={post.caption} onChange={(e) => set({ caption: e.target.value })} />}</Field>
          <Field label="Hashtags">{(p) => <Input {...p} value={post.hashtags} onChange={(e) => set({ hashtags: e.target.value })} />}</Field>
          <Toolbar>
            {post.approval === "rascunho" || post.approval === "ajustes" ? <Button variant="primary" icon={Send} onClick={() => { set({ approval: "aguardando", feedback: undefined }, "enviou o post para aprovação", "aprovacao"); toast(real() ? "Enviando ao portal do cliente." : "Post enviado ao portal do cliente (exemplo)."); }}>Enviar para aprovação</Button> : null}
            {post.approval === "aguardando" ? <Button onClick={() => set({ approval: "rascunho" }, "retirou o post da aprovação", "progresso")}>Retirar da aprovação</Button> : null}
            {post.approval === "agendado" ? <Button variant="primary" onClick={() => set({ approval: "publicado" }, "marcou como publicado", "publicado")}>Marcar como publicado</Button> : null}
            {real() ? (task.client ? <Button variant="ghost" onClick={() => app.navigate("pagina-do-cliente", task.client)}>Ver o link de acesso do cliente</Button> : null) : <Button variant="ghost" onClick={() => app.navigate("link/aprovacao", task.id)}>Abrir link de aprovação</Button>}
          </Toolbar>
        </div>
        <PostPreview client={task.client} post={post} title={task.title} />
      </div>
    </div>
  );
}

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const PANEL_FILTERS = [["tudo", "Tudo"], ["comentarios", "Só comentários"], ["atividade", "Só atividade"]] as const;
type PanelFilter = (typeof PANEL_FILTERS)[number][0];

/** Mostra o valor como texto e troca por uma caixa seletora ao clicar. */
function Pick({ label, value, onChange, options, children, className }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][]; children: ReactNode; className?: string }) {
  return (
    <span className={cn("relative inline-flex min-h-7 max-w-full items-center rounded-md px-1.5 hover:bg-hover has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-action max-md:min-h-10", className)}>
      {children}
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer appearance-none opacity-0">
        {options.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
      </select>
    </span>
  );
}

const Empty = () => <span className="text-faint">Vazio</span>;

function Prop({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="grid min-h-10 grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-2">
      <dt className="flex items-center gap-2.5 text-muted"><Icon size={15} aria-hidden className="shrink-0 text-faint" />{label}</dt>
      <dd className="flex min-w-0 flex-wrap items-center gap-1">{children}</dd>
    </div>
  );
}

function Section({ title, extra, children, open, onToggle }: { title: string; extra?: ReactNode; children: ReactNode; open: boolean; onToggle: () => void }) {
  return (
    <section aria-label={title}>
      <div className="flex items-center gap-2">
        <h3><button type="button" aria-expanded={open} onClick={onToggle} className="flex min-h-8 items-center gap-2 rounded-md font-semibold hover:bg-hover max-md:min-h-10"><ChevronDown size={14} aria-hidden className={cn("fill-current text-muted", !open && "-rotate-90")} />{title}</button></h3>
        {extra ? <span className="text-xs text-faint">{extra}</span> : null}
      </div>
      {open ? <div className="mt-1">{children}</div> : null}
    </section>
  );
}

/** Texto simples com título (##), tópicos (-) e “Rótulo: valor” em destaque. */
function Doc({ text }: { text: string }) {
  const out: ReactNode[] = [];
  let items: string[] = [];
  const strong = (l: string) => { const m = l.match(/^([^:]{1,24}):\s(.*)$/); return m ? <><strong>{m[1]}:</strong> {m[2]}</> : l; };
  const flush = () => { if (items.length) out.push(<ul key={out.length}>{items.map((x, i) => <li key={i}>{strong(x)}</li>)}</ul>); items = []; };
  text.split("\n").forEach((l) => {
    if (l.startsWith("- ")) { items.push(l.slice(2)); return; }
    flush();
    if (l.startsWith("## ")) out.push(<h4 key={out.length} className="mb-1 mt-5 text-xl font-semibold">{l.slice(3)}</h4>);
    else if (l.trim()) out.push(<p key={out.length}>{strong(l)}</p>);
  });
  flush();
  return <div className="rich text-base leading-7">{out}</div>;
}

function Description({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [edit, setEdit] = useState(false);
  const [all, setAll] = useState(false);
  const long = value.split("\n").length > 4;
  if (edit) return (
    <div className="flex flex-col gap-2">
      <Textarea aria-label="Descrição" autoFocus rows={10} value={value} onChange={(e) => onChange(e.target.value)} />
      <p className="text-xs text-faint">Use ## para um título e - para um tópico.</p>
      <Button className="self-end" variant="primary" onClick={() => setEdit(false)}>Concluir edição</Button>
    </div>
  );
  if (!value.trim()) return <button type="button" onClick={() => setEdit(true)} className="min-h-10 w-full rounded-md text-left text-faint hover:bg-hover">Adicionar descrição</button>;
  return (
    <div>
      <div className={cn("relative", long && !all && "max-h-36 overflow-hidden")}>
        <Doc text={value} />
        {long && !all ? <span aria-hidden className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-surface to-transparent" /> : null}
      </div>
      <div className="relative flex justify-center gap-1">
        {long ? <Button size="sm" aria-expanded={all} onClick={() => setAll(!all)}><ChevronDown size={13} aria-hidden className={cn(all && "rotate-180")} />{all ? "Recolher" : "Expandir"}</Button> : null}
        <Button size="sm" variant="ghost" onClick={() => setEdit(true)}>Editar descrição</Button>
      </div>
    </div>
  );
}

function when(w: string) {
  const m = w.match(/^(\d\d)\/(\d\d),?\s*(.*)$/);
  if (m) return { rank: Number(m[2]) * 100 + Number(m[1]), day: `${Number(m[1])} de ${MONTHS[Number(m[2]) - 1]}`, time: m[3] };
  const t = Number(TODAY.slice(5, 7)) * 100 + Number(TODAY.slice(8));
  if (w.startsWith("ontem")) return { rank: t - 1, day: "Ontem", time: w.split(", ")[1] ?? "" };
  return { rank: t, day: "Hoje", time: w.replace(/^hoje,?\s*/, "") };
}

type Draft = { kind: "comentario" | "publicacao" | "email"; text: string; to: string; assignee: string };
const EMPTY_DRAFT: Draft = { kind: "comentario", text: "", to: "", assignee: "" };

/** Coluna da direita: conversa e atividade, com o campo de comentário fixo embaixo. */
function CommentsPanel({ task, filter, setFilter, onNewSub, onNewCheck }: { task: Task; filter: PanelFilter; setFilter: (f: PanelFilter) => void; onNewSub?: () => void; onNewCheck: () => void }) {
  const app = useApp();
  const toast = useToast();
  const [d, setD] = useState<Draft>(EMPTY_DRAFT);
  const [q, setQ] = useState<string | null>(null);
  const [seguindo, setFollow] = useState(true);
  useVersion();
  const follow = real() ? segueTarefa(task.id) : seguindo;
  const feed = useRef<HTMLDivElement>(null);
  const items = [
    ...(filter !== "comentarios" ? task.history.map((h) => ({ ...h, type: "atividade" as const })) : []),
    ...(filter !== "atividade" ? task.comments.map((c, posicao) => ({ ...c, posicao, type: "comentario" as const })) : []),
  ].map((e) => ({ ...e, ...when(e.when) })).filter((e) => !q || `${e.who} ${e.text}`.toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.rank - b.rank);
  const days = [...new Set(items.map((i) => i.day))];
  useEffect(() => { if (feed.current) feed.current.scrollTop = feed.current.scrollHeight; }, [task.comments.length, task.history.length]);
  const created = when(task.history[0]?.when ?? "hoje").day.replace(/ de (\w{3})\w*/, " $1");
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));
  const [gravando, setGravando] = useState<"audio" | "video" | null>(null);
  const anexar = (arquivos: { blob: Blob; nome: string }[]) => {
    const f = arquivos.map(({ blob, nome }) => ({ name: nome, size: `${Math.max(1, Math.round(blob.size / 1e3))} KB`, url: URL.createObjectURL(blob), type: blob.type }));
    if (f.length) app.patchTask(task.id, { attachments: [...task.attachments, ...f] }, f.length > 1 ? `anexou ${f.length} arquivos` : "anexou um arquivo");
  };
  const escolher = (e: ChangeEvent<HTMLInputElement>) => { anexar(Array.from(e.target.files ?? []).map((x) => ({ blob: x, nome: x.name }))); e.target.value = ""; };
  const send = (finish?: boolean) => {
    if (!d.text.trim()) return;
    if (d.kind === "email") {
      const para = d.to.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(para)) { toast("Informe o e-mail de quem vai receber."); return; }
      // A plataforma não tem serviço de envio: a mensagem abre pronta no programa de e-mail da pessoa.
      window.location.href = `mailto:${encodeURIComponent(para).replace("%40", "@")}?subject=${encodeURIComponent(task.title)}&body=${encodeURIComponent(d.text.trim())}`;
      app.patchTask(task.id, { comments: [...task.comments, { who: ME, text: `E-mail para ${para}, aberto no programa de e-mail:\n${d.text.trim()}`, when: "agora" }] });
      setD(EMPTY_DRAFT);
      return;
    }
    app.patchTask(task.id, {
      comments: [...task.comments, { who: ME, text: d.text.trim(), when: "agora", kind: d.kind === "comentario" ? undefined : d.kind, assignee: d.assignee || undefined }],
      ...(finish ? { status: "publicado" } : {}),
    }, finish ? "concluiu a tarefa" : undefined);
    setD(EMPTY_DRAFT);
  };
  const up = "!top-auto bottom-full mb-1";
  const mention = /@\S*$/.test(d.text);
  return (
    <aside aria-label="Comentários e atividade" className="flex min-h-[26rem] min-w-0 flex-col border-line @max-4xl:border-t @4xl:w-[22rem] @4xl:shrink-0 @4xl:border-l">
      <header className="flex items-center gap-2 border-b border-line px-4 py-2">
        <h3 className="text-base font-semibold">{filter === "atividade" ? "Atividade" : "Comentários"}</h3>
        <span className="min-w-0 flex-1 truncate text-xs text-faint">Criada em {created}</span>
        <IconButton icon={Search} label="Buscar nos comentários" aria-pressed={q !== null} active={q !== null} onClick={() => setQ(q === null ? "" : null)} />
        {EXEMPLO || extrasOk() ? <IconButton icon={Bell} label={follow ? "Deixar de seguir a tarefa" : "Seguir a tarefa"} aria-pressed={follow} badge={task.comments.length || undefined} onClick={() => { setFollow(!follow); if (real()) seguirTarefa(task.id, !follow); toast(follow ? "Você deixou de seguir a tarefa." : "Você está seguindo a tarefa."); }} /> : null}
        <Popover label="Filtrar comentários e atividade" role="menu" align="end" trigger={(p) => <IconButton {...p} icon={ListFilter} label="Filtrar" active={filter !== "tudo"} />}>
          {(close) => <>{PANEL_FILTERS.map(([v, n]) => <MenuItem key={v} checked={filter === v} onSelect={() => { close(); setFilter(v); }}>{n}</MenuItem>)}</>}
        </Popover>
      </header>
      {q !== null ? <div className="border-b border-line p-2"><SearchInput autoFocus aria-label="Buscar" placeholder="Buscar" value={q} onChange={(e) => setQ(e.target.value)} /></div> : null}
      <div ref={feed} tabIndex={0} aria-label="Linha do tempo da tarefa" className="flex min-h-40 flex-1 flex-col overflow-y-auto px-4">
        <div className="mt-auto flex flex-col gap-2 py-3">
          {days.map((day) => (
            <div key={day} className="flex flex-col gap-2">
              <p className="flex items-center gap-2 text-xs font-medium"><span aria-hidden className="h-px flex-1 bg-line" />{day}<span aria-hidden className="h-px flex-1 bg-line" /></p>
              {items.filter((i) => i.day === day).map((e, n) => e.type === "atividade" ? (
                <p key={n} className="flex items-baseline gap-3 text-xs text-muted"><span className="min-w-0 flex-1"><strong>{e.who === ME ? "Você" : e.who}</strong> {e.text}</span><span className="shrink-0 tabular-nums text-faint">{e.time}</span></p>
              ) : (
                <div key={n} className={cn("flex gap-2 rounded-xl border border-line p-2.5", e.kind === "publicacao" && "border-l-4 border-l-action")}>
                  <Avatar name={e.who} />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-faint"><strong className="text-ink">{e.who}</strong> {e.time}{e.kind === "publicacao" ? ", publicação" : e.kind === "email" ? `, e-mail para ${e.to || "(sem destinatário)"}` : ""}</p>
                    <p className="break-words">{e.text}</p>
                    {e.assignee ? <p className="mt-1 text-xs text-link">Atribuído a {e.assignee}</p> : null}
                    {real() && e.who === ME ? <AcoesDoComentario task={task} comentario={task.comments[e.posicao]} /> : null}
                  </div>
                </div>
              ))}
            </div>
          ))}
          {!items.length ? <p className="py-6 text-center text-muted">{q ? "Nada encontrado." : "Sem comentários. Escreva o primeiro."}</p> : null}
        </div>
      </div>
      <div className="m-2 rounded-xl border border-line bg-subtle p-1.5">
        <Segmented label="Tipo de mensagem" value={d.kind} onChange={(v) => set({ kind: v as Draft["kind"] })} items={[{ id: "comentario", name: "Comentário" }, { id: "publicacao", name: "Publicação" }, { id: "email", name: "E-mail" }]} />
        <div className="mt-1 rounded-lg border border-line bg-surface">
          {d.kind === "email" ? <input type="email" aria-label="Para" placeholder="Para: nome@exemplo.com.br" value={d.to} onChange={(e) => set({ to: e.target.value })} className="h-9 w-full border-b border-line bg-transparent px-3" /> : null}
          <textarea aria-label="Novo comentário" placeholder={d.kind === "email" ? "Escreva o e-mail" : d.kind === "publicacao" ? "Escreva uma publicação" : "Escreva um comentário"} rows={2} value={d.text} onChange={(e) => set({ text: e.target.value })}
            onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) send(); }} className="block w-full resize-none rounded-lg bg-transparent px-3 py-2 placeholder:text-faint max-md:text-[16px]" />
          {mention ? <div className="flex flex-wrap gap-1 px-2 pb-1">{PEOPLE.map((p) => <Button key={p} size="sm" onClick={() => set({ text: d.text.replace(/@\S*$/, `@${p} `) })}>{p}</Button>)}</div> : null}
          {d.assignee ? <p className="flex items-center gap-2 px-3 pb-1 text-xs text-muted">Atribuir a {d.assignee}<button type="button" onClick={() => set({ assignee: "" })} className="text-link underline">remover</button></p> : null}
          {gravando ? <div className="px-2 pb-1"><Gravador key={gravando} modo={gravando} aoCancelar={() => setGravando(null)} aoConcluir={(blob, nome) => { setGravando(null); anexar([{ blob, nome }]); }} /></div> : null}
          <div className="flex flex-wrap items-center px-1 pb-1">
            <Popover label="Adicionar" role="menu" className={up} trigger={(p) => <IconButton {...p} icon={Plus} label="Adicionar" size={15} className="md:!size-7" />}>
              {(close) => <>{onNewSub ? <MenuItem icon={Workflow} onSelect={() => { close(); onNewSub(); }}>Subtarefa</MenuItem> : null}<MenuItem icon={ListChecks} onSelect={() => { close(); onNewCheck(); }}>Item de checklist</MenuItem></>}
            </Popover>
            <label className="flex size-7 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-hover focus-within:outline-2 focus-within:outline-action max-md:size-10"><Paperclip size={15} aria-hidden /><input type="file" multiple aria-label="Anexar arquivo ao comentário" className="sr-only" onChange={escolher} /></label>
            <Popover label="Emojis" className={cn(up, "!min-w-0")} trigger={(p) => <IconButton {...p} icon={SmilePlus} label="Emoji" size={15} className="md:!size-7" />}>
              {(close) => <div className="flex gap-1">{["👍", "👏", "🎉", "✅", "👀", "❤️"].map((x) => <button key={x} type="button" aria-label={`Inserir ${x}`} onClick={() => { close(); set({ text: d.text + x }); }} className="size-9 rounded-lg text-lg hover:bg-hover">{x}</button>)}</div>}
            </Popover>
            <label title="Anexar um GIF" className="flex size-7 cursor-pointer items-center justify-center rounded-lg text-[10px] font-bold text-muted hover:bg-hover focus-within:outline-2 focus-within:outline-action max-md:size-10">GIF<input type="file" accept="image/gif" aria-label="Anexar um GIF" className="sr-only" onChange={escolher} /></label>
            <Popover label="Atribuir comentário" role="menu" className={up} trigger={(p) => <IconButton {...p} icon={UserRoundPlus} label="Atribuir comentário" size={15} className="md:!size-7" />}>
              {(close) => <>{PEOPLE.map((x) => <MenuItem key={x} checked={d.assignee === x} onSelect={() => { close(); set({ assignee: x }); }}>{x}</MenuItem>)}</>}
            </Popover>
            <IconButton icon={AtSign} label="Mencionar alguém" size={15} className="md:!size-7" onClick={() => set({ text: `${d.text}${d.text && !d.text.endsWith(" ") ? " " : ""}@` })} />
            <IconButton icon={Video} label="Gravar vídeo ou tela" size={15} className="md:!size-7" aria-pressed={gravando === "video"} onClick={() => setGravando(gravando === "video" ? null : "video")} />
            <span className="ml-auto flex items-center">
              <IconButton icon={Mic} label="Gravar áudio" size={15} className="md:!size-7" aria-pressed={gravando === "audio"} onClick={() => setGravando(gravando === "audio" ? null : "audio")} />
              <IconButton icon={Send} label="Enviar" size={15} className="md:!size-7" disabled={!d.text.trim()} onClick={() => send()} />
              <Popover label="Opções de envio" role="menu" align="end" className={up} trigger={(p) => <IconButton {...p} icon={ChevronDown} label="Opções de envio" size={13} className="md:!size-6" />}>
                {(close) => <MenuItem icon={CheckIcon} onSelect={() => { close(); send(true); }}>Enviar e concluir a tarefa</MenuItem>}
              </Popover>
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
}

/** Duplicar, salvar como modelo e excluir a tarefa. */
function TaskActions({ task, page }: { task: Task; page?: boolean }) {
  const app = useApp();
  const toast = useToast();
  const [, setTemplates] = useStored("modelos", seedTemplates);
  const [manage, setManage] = useState(false);
  const duplicate = () => {
    if (real()) {
      // O banco copia tudo (etiquetas, campos e subtarefas); depois a tela é recarregada para mostrar a cópia.
      toast("Duplicando a tarefa.");
      void aposGravar().then(async () => {
        const banco = refDaTarefa(task.id)?.id;
        const r = banco ? await duplicarTarefasAcao([banco]) : { erro: "A tarefa ainda não está gravada." };
        if (r?.erro) toast(r.erro); else window.location.reload();
      }).catch(() => toast("Não foi possível duplicar."));
      return;
    }
    const { id: _id, history: _h, comments: _c, seconds: _s, ...copy } = task;
    const id = app.addTask({ ...copy, title: `${task.title} (cópia)`, status: app.statusesOf(task.list)[0].id });
    app.childrenOf(task.id).forEach((s) => { const { id: _sid, history: _sh, comments: _sc, seconds: _ss, ...sub } = s; app.addTask({ ...sub, parent: id }); });
    app.openTask(id);
    toast("Tarefa duplicada.");
  };
  const saveTemplate = () => {
    setTemplates((all) => [...all, { id: `m${Date.now()}`, name: task.title, title: `${task.title} `, description: task.description, priority: task.priority, checklist: (task.checklist ?? []).map((c) => c.title), subtasks: app.childrenOf(task.id).map((c) => c.title) }]);
    toast("Modelo salvo. Ele aparece ao criar uma tarefa.");
  };
  return (
    <>
      <IconButton icon={CopyPlus} label="Duplicar tarefa" onClick={duplicate} />
      {real() && !task.parent ? <MoverTarefa task={task} /> : null}
      <IconButton icon={LayoutTemplate} label="Modelos de tarefa" onClick={() => setManage(true)} />
      <DeleteButton label="Excluir tarefa" text={real() ? `Excluir “${task.title}” e as subtarefas?` : `Excluir “${task.title}” e as subtarefas? Não dá para desfazer.`} onConfirm={() => { app.removeTasks([task.id]); toast("Tarefa excluída."); if (page) app.navigate("minhas-tarefas"); }} />
      <TemplatesDialog open={manage} onClose={() => setManage(false)} onSave={saveTemplate} />
    </>
  );
}

function TemplatesDialog({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: () => void }) {
  const [templates, setTemplates] = useStored("modelos", seedTemplates);
  return (
    <Dialog open={open} onClose={onClose} title="Modelos de tarefa" footer={<><Button onClick={onClose}>Fechar</Button><Button variant="primary" icon={Plus} onClick={onSave}>Salvar esta tarefa como modelo</Button></>}>
      {real() ? <p className="mb-2 text-xs text-faint">O modelo guarda o título e as subtarefas.</p> : null}
      {!templates.length ? <p className="text-muted">Nenhum modelo salvo.</p> : (
        <ul className="divide-y divide-line">{templates.map((t) => (
          <li key={t.id} className="flex items-center gap-2 py-2">
            <span className="min-w-0 flex-1"><Input readOnly={real()} aria-label={`Nome do modelo ${t.name}`} value={t.name} onChange={(e) => setTemplates(templates.map((x) => (x.id === t.id ? { ...x, name: e.target.value } : x)))} /><span className="text-xs text-faint">{t.subtasks.length} subtarefas{real() ? "" : `, ${t.checklist.length} itens de checklist`}</span></span>
            <DeleteButton label={`Excluir modelo ${t.name}`} onConfirm={() => setTemplates(templates.filter((x) => x.id !== t.id))} />
          </li>
        ))}</ul>
      )}
    </Dialog>
  );
}

/** Detalhes da recorrência: intervalo, dias e quando termina. */
function RepeatDetails({ task }: { task: Task }) {
  const app = useApp();
  const [open, setOpen] = useState(false);
  const r = task.repeat ?? { every: 1, days: [], monthDay: Number((task.due || TODAY).slice(8)), end: "nunca" as const, until: "", times: 4 };
  const set = (p: Partial<NonNullable<Task["repeat"]>>) => app.patchTask(task.id, { repeat: { ...r, ...p } });
  const unit = ({ "Diária": "dia(s)", "Semanal": "semana(s)", "Mensal": "mês(es)" } as Record<string, string>)[task.recurrence] ?? "ciclo(s)";
  return (
    <>
      <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>Detalhes</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={`Recorrência ${task.recurrence.toLowerCase()}`} footer={<Button variant="primary" onClick={() => setOpen(false)}>Concluir</Button>}>
        <div className="flex flex-col gap-3">
          <Field label={`Repetir a cada quantos ${unit}`}>{(p) => <Input {...p} type="number" min={1} value={r.every} onChange={(e) => set({ every: Math.max(1, Number(e.target.value)) })} />}</Field>
          {real() ? (<>
            <Field label="Criar a próxima quantos dias antes do vencimento">{(p) => <Input {...p} type="number" min={0} max={60} value={r.lead ?? 0} onChange={(e) => set({ lead: Math.max(0, Number(e.target.value)) })} />}</Field>
            <Check label="Pausar a repetição" checked={!!r.paused} onChange={(v) => set({ paused: v })} />
          </>) : null}
          {!real() && task.recurrence === "Semanal" ? <fieldset><legend className="mb-1 text-xs font-medium text-muted">Dias da semana</legend><div className="flex flex-wrap gap-1.5">{["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d, i) => <button key={d} type="button" aria-pressed={r.days.includes(i)} onClick={() => set({ days: r.days.includes(i) ? r.days.filter((x) => x !== i) : [...r.days, i] })} className={cn("min-h-9 min-w-10 rounded-lg border px-2", r.days.includes(i) ? "border-action bg-tint font-semibold text-tint-ink" : "border-line")}>{d}</button>)}</div></fieldset> : null}
          {!real() && task.recurrence === "Mensal" ? <Field label="Dia do mês">{(p) => <Input {...p} type="number" min={1} max={31} value={r.monthDay} onChange={(e) => set({ monthDay: Math.min(31, Math.max(1, Number(e.target.value))) })} />}</Field> : null}
          {real() ? null : <Field label="Termina">{(p) => <Select {...p} value={r.end} onChange={(e) => set({ end: e.target.value as typeof r.end })}><option value="nunca">Nunca</option><option value="data">Em uma data</option><option value="vezes">Depois de algumas vezes</option></Select>}</Field>}
          {!real() && r.end === "data" ? <Field label="Data final">{(p) => <Input {...p} type="date" value={r.until} onChange={(e) => set({ until: e.target.value })} />}</Field> : null}
          {!real() && r.end === "vezes" ? <Field label="Quantas vezes">{(p) => <Input {...p} type="number" min={1} value={r.times} onChange={(e) => set({ times: Math.max(1, Number(e.target.value)) })} />}</Field> : null}
        </div>
      </Dialog>
    </>
  );
}

export function TaskDetail({ task, page }: { task: Task; page?: boolean }) {
  const app = useApp();
  const toast = useToast();
  const [sub, setSub] = useState("");
  const [item, setItem] = useState("");
  const [since, setSince] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [open, setOpen] = useState({ campos: true, subtarefas: true, checklist: true, anexos: true, post: !!task.post });
  const [hideEmpty, setHideEmpty] = useState(false);
  const [fields, setFields] = useState(false);
  const [linking, setLinking] = useState(false);
  const [link, setLink] = useState({ type: "Relacionada a", id: "" });
  const [panel, setPanel] = useState(true);
  const [filter, setFilter] = useState<PanelFilter>("tudo");
  const [tree, setTree] = useState(false);
  const title = useRef<HTMLTextAreaElement>(null);
  const subInput = useRef<HTMLInputElement>(null);
  const itemInput = useRef<HTMLInputElement>(null);
  const patch = (p: Partial<Task>, note?: string) => app.patchTask(task.id, p, note);
  const [preview, setPreview] = useState<FileRef | null>(null);
  useEffect(() => { if (since === null) return; const i = window.setInterval(() => setNow(Date.now()), 500); return () => window.clearInterval(i); }, [since]);
  useLayoutEffect(() => {
    const t = title.current;
    if (!t) return;
    const fit = () => { t.style.height = "auto"; if (t.scrollHeight) t.style.height = `${t.scrollHeight}px`; };
    let width = 0;
    // A janela só ganha largura depois de aberta: reajusta quando a largura muda.
    const watch = new ResizeObserver(() => { if (t.clientWidth !== width) { width = t.clientWidth; fit(); } });
    fit();
    watch.observe(t);
    return () => watch.disconnect();
  }, [task.title]);

  const running = since === null ? 0 : Math.max(0, Math.floor((now - since) / 1000));
  const children = app.childrenOf(task.id);
  const parent = task.parent ? app.allTasks.find((t) => t.id === task.parent) : undefined;
  const at = app.statusesOf(task.list).findIndex((s) => s.id === task.status);
  const status = app.statusesOf(task.list)[at] ?? app.statusesOf(task.list)[0];
  const next = app.statusesOf(task.list)[at + 1];
  const setStatus = (id: string) => patch({ status: id }, `mudou o status para ${app.statusesOf(task.list).find((s) => s.id === id)?.name}`);
  const client = clientOf(task.client);
  const isDone = task.status === "publicado";
  const diff = task.due ? daysBetween(TODAY, task.due) : null;
  const relative = diff === null ? "" : diff === 0 ? "Hoje" : diff === 1 ? "Amanhã" : diff === -1 ? "Ontem" : diff < 0 ? `há ${-diff} dias` : dm(task.due);
  const prazo = isDone ? "Concluída" : diff === null ? "Sem data" : diff < 0 ? "Atrasado" : diff === 0 ? "Vence hoje" : "No prazo";
  const checklist = task.checklist ?? [];
  const links = task.links ?? [];
  const left = (task.estimate ?? 0) * 3600 - task.seconds - running;

  const addSub = () => { if (!sub.trim()) return; app.addTask({ title: sub.trim(), parent: task.id, list: task.list, client: task.client }); patch({}, "adicionou uma subtarefa"); setSub(""); };
  const addItem = () => { if (!item.trim()) return; patch({ checklist: [...checklist, { id: String(Date.now()), title: item.trim(), done: false }] }); setItem(""); };
  const showChecklist = () => { if (!checklist.length) patch({ checklist: [{ id: String(Date.now()), title: "Novo item", done: false }] }, "criou um checklist"); setOpen((o) => ({ ...o, checklist: true })); setTimeout(() => itemInput.current?.focus(), 50); };
  const showSub = () => { setOpen((o) => ({ ...o, subtarefas: true })); setTimeout(() => subInput.current?.focus(), 50); };
  const attach = (list: FileList | null) => { const f = Array.from(list ?? []).map((x) => ({ name: x.name, size: `${Math.max(1, Math.round(x.size / 1e3))} KB`, url: URL.createObjectURL(x), type: x.type })); if (f.length) { patch({ attachments: [...task.attachments, ...f] }, "anexou um arquivo"); setOpen((o) => ({ ...o, anexos: true })); } };

  const custom = app.setupOf(task.list).fields.map((id) => app.fields.find((x) => x.id === id)).filter((x) => !!x);
  const computed = ["rollup", "aggregate", "formula", "progressAuto", "button"];
  const empties = custom.filter((f) => !computed.includes(f.kind) && !app.values[task.id]?.[f.id]).map((f) => f.id);
  const standard = read("opcoesPadrao", STANDARD_OPTIONS);
  const builtIn: [string, string, string[]][] = Object.entries(standard).filter(([, v]) => !v.excluido).map(([key, v]) => [key, v.name, v.options.includes(String(task[key as "format"])) ? v.options : [...v.options, String(task[key as "format"])]]);
  const row = "grid min-h-11 grid-cols-[minmax(8rem,13rem)_minmax(0,1fr)] items-center gap-3 border-b border-line px-2";
  const action = "flex min-h-9 items-center gap-2.5 rounded-md text-left hover:bg-hover max-md:min-h-11";

  return (
    <div className="@container/task h-full">
      <div className="flex flex-col @4xl:h-full @4xl:flex-row">
        <div className="relative min-w-0 flex-1 @4xl:overflow-y-auto">
          <IconButton icon={Workflow} label="Estrutura de subtarefas" aria-pressed={tree} active={tree} onClick={() => setTree(!tree)} className="absolute left-2 top-2 @max-4xl/task:hidden" />
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 pb-8 pt-3 @container @2xl:px-6 @4xl:pt-4 @7xl:px-10">
            {tree ? (
              <nav aria-label="Estrutura da tarefa" className="rounded-lg border border-line p-2">
                <ul>{[parent ?? task, ...app.childrenOf((parent ?? task).id)].map((t, i) => <li key={t.id} className={cn(i > 0 && "pl-6")}><button type="button" aria-current={t.id === task.id ? "true" : undefined} onClick={() => app.openTask(t.id)} className={cn("flex min-h-8 w-full items-center gap-2 rounded-md px-2 text-left hover:bg-hover", t.id === task.id && "bg-tint text-tint-ink")}><StatusRing status={t.status} size={14} /><span className="truncate">{t.title}</span></button></li>)}</ul>
              </nav>
            ) : null}
            <div className="flex flex-wrap items-center gap-2">
              <IconButton icon={Workflow} label="Estrutura de subtarefas" aria-pressed={tree} active={tree} onClick={() => setTree(!tree)} className="@4xl/task:hidden" />
              <Pick label="Tipo de item" value={task.kind ?? "Tarefa"} onChange={(v) => patch({ kind: v }, `mudou o tipo para ${v}`)} options={["Tarefa", "Marco", "Reunião", "Publicação"].map((x) => [x, x])} className="gap-1.5 border border-line !px-2.5"><CircleDot size={14} aria-hidden className="text-muted" />{task.kind ?? "Tarefa"}<ChevronDown size={13} aria-hidden className="text-faint" /></Pick>
              <IconButton icon={ScanLine} label={`Copiar o ID ${task.id}`} onClick={() => { navigator.clipboard?.writeText(task.id).catch(() => {}); toast(`ID ${task.id} copiado.`); }} />
              <span className="text-xs text-faint">{task.id} em {task.list}</span>
              <span className="ml-auto flex items-center gap-0.5"><TaskActions task={task} page={page} /></span>
              {page ? null : <Button size="sm" icon={Maximize2} onClick={() => app.navigate("tarefa", task.id)}>Abrir como página</Button>}
            </div>

            <div>
              {parent ? <p className="flex flex-wrap items-center gap-1.5 text-muted">Subtarefa de <button type="button" onClick={() => app.openTask(parent.id)} className="flex items-center gap-1.5 rounded text-ink hover:underline"><StatusRing status={parent.status} />{parent.title}</button></p> : null}
              <div className="flex items-start gap-2">
                {parent ? <Workflow size={18} aria-hidden className="mt-2.5 shrink-0 text-muted" /> : null}
                <textarea ref={title} aria-label="Título da tarefa" rows={1} value={task.title} onChange={(e) => patch({ title: e.target.value.replace(/\n/g, " ") })} className="w-full resize-none overflow-hidden rounded-lg border border-transparent bg-transparent py-0.5 text-[1.75rem] font-bold leading-tight tracking-tight hover:border-line" />
              </div>
            </div>

            <div className="grid gap-x-6 @xl:grid-cols-2">
              <dl className="flex flex-col">
                <Prop icon={CircleDot} label="Status">
                  <span className="flex shrink-0 items-center overflow-hidden whitespace-nowrap rounded-md" style={{ background: status.color === "gray" ? "var(--subtle)" : `var(--tile-${status.color})`, color: status.color === "gray" ? "var(--ink)" : "#fff" }}>
                    <Pick label="Status" value={task.status} onChange={setStatus} options={app.statusesOf(task.list).map((s) => [s.id, s.name])} className="!rounded-none !px-2.5 text-xs font-bold uppercase">{status.name}</Pick>
                    <button type="button" disabled={!next} aria-label={next ? `Avançar para ${next.name}` : "Último status"} title={next ? `Avançar para ${next.name}` : "Último status"} onClick={() => next && setStatus(next.id)} className="flex h-7 w-7 items-center justify-center border-l border-black/10 disabled:opacity-40 max-md:h-10"><Play size={11} aria-hidden className="fill-current" /></button>
                  </span>
                  <button type="button" aria-label="Concluir tarefa" title="Concluir tarefa" aria-pressed={isDone} onClick={() => setStatus(isDone ? "pendente" : "publicado")} className={cn("flex size-7 items-center justify-center rounded-md max-md:size-10", isDone ? "bg-[var(--tile-green)] text-white" : "bg-subtle text-muted hover:bg-hover")}><CheckIcon size={15} aria-hidden /></button>
                </Prop>
                <Prop icon={Calendar} label="Datas">
                  <Popover label="Datas da tarefa" trigger={(p) => (
                    <button type="button" {...p} className="flex min-h-7 items-center gap-2 rounded-md px-1.5 hover:bg-hover max-md:min-h-10">
                      <span className={cn(!task.start && "text-faint")}>{task.start ? dm(task.start) : "Início"}</span><ArrowRight size={13} aria-hidden className="text-faint" />
                      <span className={cn(diff === null && "text-faint", diff !== null && diff < 0 && !isDone && "font-semibold text-bad")}>{relative || "Vencimento"}</span>
                    </button>
                  )}>
                    {() => <div className="flex flex-col gap-2 p-1.5">
                      <Field label="Início">{(p) => <Input {...p} type="date" value={task.start} onChange={(e) => patch({ start: e.target.value }, "mudou a data de início")} />}</Field>
                      <Field label="Vencimento">{(p) => <Input {...p} type="date" value={task.due} onChange={(e) => patch({ due: e.target.value }, "mudou o vencimento")} />}</Field>
                    </div>}
                  </Popover>
                </Prop>
                <Prop icon={Hourglass} label="Estimativa de tempo">
                  <input type="number" min={0} step={0.5} aria-label="Estimativa de tempo em horas" placeholder="Vazio" value={task.estimate ?? ""} onChange={(e) => patch({ estimate: e.target.value ? Number(e.target.value) : undefined })} className="h-7 w-20 rounded-md bg-transparent px-1.5 placeholder:text-faint hover:bg-hover max-md:h-10" />
                  {task.estimate ? <span className="text-muted">horas</span> : null}
                </Prop>
                <Prop icon={Clock} label="Tempo restante">
                  <span className={cn("px-1.5", !!task.estimate && left < 0 && "text-bad")}>{task.estimate ? (left < 0 ? `Passou ${hm(-left)}` : hm(left)) : <Empty />}</span>
                </Prop>
                <Prop icon={Repeat} label="Recorrência">
                  <Pick label="Recorrência" value={task.recurrence} onChange={(v) => patch({ recurrence: v }, "mudou a recorrência")} options={["Não repete", "Diária", "Semanal", "Mensal", "Anual"].map((x) => [x, x])}>{task.recurrence}</Pick>
                  {task.recurrence !== "Não repete" ? <RepeatDetails task={task} /> : null}
                </Prop>
              </dl>
              <dl className="flex flex-col">
                <Prop icon={User} label="Responsáveis">
                  <Popover label="Responsáveis" trigger={(p) => (
                    <button type="button" {...p} className="flex min-h-7 items-center gap-1 rounded-md px-1.5 hover:bg-hover max-md:min-h-10">
                      {task.owners.length ? <>{task.owners.map((o) => <Avatar key={o} name={o} size={22} />)}<span className="ml-1">{task.owners.length === 1 ? task.owners[0] : `${task.owners.length} pessoas`}</span></> : <Empty />}
                    </button>
                  )}>
                    {() => <div className="flex flex-col gap-1 p-1">{PEOPLE.map((p) => <Check key={p} label={p} checked={task.owners.includes(p)} onChange={(v) => patch({ owners: v ? [...task.owners, p] : task.owners.filter((x) => x !== p) }, `${v ? "adicionou" : "removeu"} ${p}`)} />)}</div>}
                  </Popover>
                </Prop>
                <Prop icon={Flag} label="Prioridade">
                  <Pick label="Prioridade" value={task.priority} onChange={(v) => patch({ priority: v as PriorityId }, "mudou a prioridade")} options={PRIORITIES}><Priority level={task.priority} /></Pick>
                </Prop>
                <Prop icon={AlarmClock} label="Rastrear tempo">
                  {real() ? <TempoReal task={task} /> : (<>
                  <button type="button" onClick={() => { if (since === null) { const t = Date.now(); setSince(t); setNow(t); } else { patch({ seconds: task.seconds + running }, "registrou tempo"); setSince(null); } }} className="flex min-h-7 items-center gap-2 rounded-md px-1.5 hover:bg-hover max-md:min-h-10">
                    <span aria-hidden className={cn("flex size-5 items-center justify-center rounded-full text-white", since === null ? "bg-[var(--tile-gray)]" : "bg-action")}>{since === null ? <Play size={10} className="fill-current" /> : <Square size={9} className="fill-current" />}</span>
                    {since === null ? "Iniciar" : `Parar (${hm(running)})`}
                  </button>
                  {task.seconds >= 60 ? <span className="text-xs text-faint">Total: {hm(task.seconds + running)}</span> : null}
                  </>)}
                </Prop>
                <Prop icon={Tag} label="Etiquetas">
                  <Pick label="Cliente" value={task.client} onChange={(v) => patch({ client: v }, "mudou o cliente")} options={[["", "Sem cliente"], ...CLIENTS.map((c): [string, string] => [c.id, c.name])]} className="!px-0">
                    {client ? <span className="rounded-full px-2.5 py-0.5 text-xs font-medium text-white" style={{ background: `color-mix(in srgb, ${client.color} 82%, black)` }}>{client.name}</span> : <span className="px-1.5 text-faint">Escolher cliente</span>}
                  </Pick>
                  <PilulasDaTarefa task={task} /><SeletorEtiquetas task={task} sempreVisivel />
                </Prop>
              </dl>
            </div>

            <hr className="border-line" />
            <Description value={task.description} onChange={(v) => patch({ description: v })} />

            <Section title="Campos" open={open.campos} onToggle={() => setOpen({ ...open, campos: !open.campos })}>
              <div className="border-t border-line">
                {custom.filter((f) => !hideEmpty || !empties.includes(f.id)).map((f) => <div key={f.id} className={row}><span className="flex min-w-0 items-center gap-2"><FieldIcon kind={f.kind} field={f} size={20} /><span className="truncate">{f.name}</span></span><FieldValue field={f} task={task} /></div>)}
                {builtIn.map(([key, name, options]) => (
                  <div key={key} className={row}>
                    <span className="flex items-center gap-2"><FieldIcon kind="dropdown" size={20} />{name}</span>
                    <span><Pick label={name} value={task[key as "format"]} onChange={(v) => patch({ [key]: v }, `mudou ${name.toLowerCase()}`)} options={options.map((o) => [o, o])}>{task[key as "format"]}</Pick></span>
                  </div>
                ))}
                <div className={row}><span className="flex items-center gap-2"><FieldIcon kind="formula" size={20} />Prazo</span><span className={cn("px-1.5", prazo === "Atrasado" && "font-semibold text-bad")}>{prazo}</span></div>
              </div>
              <div className="mt-1 flex flex-wrap gap-1">
                {empties.length ? <Button size="sm" variant="ghost" onClick={() => setHideEmpty(!hideEmpty)}><ChevronDown size={13} aria-hidden className={cn(!hideEmpty && "rotate-180")} />{hideEmpty ? "Mostrar" : "Ocultar"} {empties.length} {empties.length === 1 ? "campo vazio" : "campos vazios"}</Button> : null}
                <Button size="sm" variant="ghost" icon={Plus} onClick={() => setFields(true)}>Adicionar campo</Button>
              </div>
            </Section>

            {parent ? null : (
              <Section title="Subtarefas" extra={`${children.filter((c) => c.status === "publicado").length} de ${children.length} concluídas`} open={open.subtarefas} onToggle={() => setOpen({ ...open, subtarefas: !open.subtarefas })}>
                <ul className="border-t border-line">
                  {children.map((c) => (
                    <li key={c.id} className="flex items-center gap-2 border-b border-line py-1">
                      <StatusPicker list={task.list} status={c.status} label={`Status de ${c.title}`} onChange={(v) => app.patchTask(c.id, { status: v }, `mudou o status para ${app.statusesOf(task.list).find((x) => x.id === v)?.name}`)} />
                      <button type="button" onClick={() => app.openTask(c.id)} className="min-h-8 min-w-0 flex-1 truncate text-left hover:text-link">{c.title}</button>
                      <span className="text-xs tabular-nums text-faint">{c.due ? dm(c.due) : ""}</span>
                      {c.owners.map((o) => <Avatar key={o} name={o} size={20} />)}
                      <DeleteButton label={`Excluir ${c.title}`} size={14} onConfirm={() => { app.removeTasks([c.id]); patch({}, "removeu uma subtarefa"); }} />
                    </li>
                  ))}
                </ul>
                <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); addSub(); }}><input ref={subInput} aria-label="Nova subtarefa" placeholder="Nova subtarefa" value={sub} onChange={(e) => setSub(e.target.value)} className="h-8 min-w-0 flex-1 rounded-lg border border-line-strong bg-surface px-2.5 placeholder:text-faint max-md:h-10 max-md:text-[16px]" /><Button type="submit" icon={Plus}>Adicionar</Button></form>
              </Section>
            )}

            {checklist.length ? (
              <Section title="Checklist" extra={`${checklist.filter((c) => c.done).length} de ${checklist.length}`} open={open.checklist} onToggle={() => setOpen({ ...open, checklist: !open.checklist })}>
                <ul className="border-t border-line">{checklist.map((c) => <li key={c.id} className="flex items-center gap-2 border-b border-line py-1"><Check label={c.title} checked={c.done} onChange={(v) => patch({ checklist: checklist.map((x) => (x.id === c.id ? { ...x, done: v } : x)) })} /><IconButton icon={Trash2} label={`Excluir item ${c.title}`} size={14} className="ml-auto" onClick={() => patch({ checklist: checklist.filter((x) => x.id !== c.id) })} /></li>)}</ul>
                <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); addItem(); }}><input ref={itemInput} aria-label="Novo item do checklist" placeholder="Novo item" value={item} onChange={(e) => setItem(e.target.value)} className="h-8 min-w-0 flex-1 rounded-lg border border-line-strong bg-surface px-2.5 placeholder:text-faint max-md:h-10 max-md:text-[16px]" /><Button type="submit" icon={Plus}>Adicionar</Button></form>
              </Section>
            ) : null}

            {links.length ? (
              <section aria-label="Dependências">
                <h3 className="font-semibold">Itens vinculados</h3>
                <ul className="mt-1 border-t border-line">{links.map((l) => { const other = app.allTasks.find((t) => t.id === l.id); return other ? <li key={l.id} className="flex items-center gap-2 border-b border-line py-1"><span className="w-32 shrink-0 text-xs text-muted">{l.type}</span><StatusRing status={other.status} size={14} /><button type="button" onClick={() => app.openTask(other.id)} className="min-h-8 min-w-0 flex-1 truncate text-left hover:text-link">{other.title}</button><IconButton icon={Trash2} label={`Desvincular ${other.title}`} size={14} onClick={() => patch({ links: links.filter((x) => x.id !== l.id) }, "removeu um vínculo")} /></li> : null; })}</ul>
              </section>
            ) : null}

            <FilePreview file={preview} onClose={() => setPreview(null)} />
            {task.attachments.length ? (
              <Section title="Anexos" extra={String(task.attachments.length)} open={open.anexos} onToggle={() => setOpen({ ...open, anexos: !open.anexos })}>
                {task.attachments.map((a, i) => <div key={a.name + i} className="flex items-center gap-2 border-b border-line py-1"><Paperclip size={14} aria-hidden className="text-faint" /><button type="button" onClick={() => setPreview(a)} className="min-w-0 flex-1 truncate text-left hover:text-link hover:underline">{a.name}</button><span className="text-xs text-faint">{a.size}</span><IconButton icon={Download} label={`Baixar ${a.name}`} size={14} onClick={() => downloadFile(a)} /><DeleteButton label={`Remover ${a.name}`} size={14} onConfirm={() => patch({ attachments: task.attachments.filter((_, j) => j !== i) })} /></div>)}
              </Section>
            ) : null}

            <div className="flex flex-col">
              <button type="button" className={action} onClick={() => { setLink({ type: "Relacionada a", id: "" }); setLinking(true); }}><ArrowLeftRight size={15} aria-hidden className="text-muted" />Vincular itens ou adicionar dependências</button>
              <button type="button" className={action} onClick={showChecklist}><ListChecks size={15} aria-hidden className="text-muted" />{checklist.length ? "Adicionar item ao checklist" : "Criar checklist"}</button>
              <label className={cn(action, "cursor-pointer focus-within:outline-2 focus-within:outline-action")} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); attach(e.dataTransfer.files); }}><Paperclip size={15} aria-hidden className="text-muted" />Anexar arquivo<input type="file" multiple className="sr-only" onChange={(e) => { attach(e.target.files); e.target.value = ""; }} /></label>
            </div>

            {task.post ? (
              <Section title="Post e aprovação do cliente" extra={<ApprovalBadge a={task.post.approval} />} open={open.post} onToggle={() => setOpen({ ...open, post: !open.post })}><PostSection task={task} /></Section>
            ) : <PostSection task={task} />}
          </div>
        </div>

        <div className="flex w-11 shrink-0 flex-col items-center gap-1 border-l border-line py-2 @max-4xl:hidden">
          <IconButton icon={panel ? ChevronsRight : ChevronsLeft} label={panel ? "Ocultar comentários" : "Mostrar comentários"} aria-expanded={panel} onClick={() => setPanel(!panel)} />
          <IconButton icon={MessageSquare} label="Comentários" active={panel && filter !== "atividade"} onClick={() => { setPanel(true); setFilter("tudo"); }} />
          <IconButton icon={Activity} label="Atividade" active={panel && filter === "atividade"} onClick={() => { setPanel(true); setFilter("atividade"); }} />
          <span aria-hidden className="my-1 h-px w-6 bg-line" />
          <IconButton icon={ArrowLeftRight} label="Vincular itens" onClick={() => setLinking(true)} />
          <IconButton icon={LayoutGrid} label="Campos" onClick={() => setFields(true)} />
        </div>
        <div className={cn("flex min-h-0", !panel && "@4xl:hidden")}>
          <CommentsPanel task={task} filter={filter} setFilter={setFilter} onNewSub={parent ? undefined : showSub} onNewCheck={showChecklist} />
        </div>
      </div>

      <FieldsPanel open={fields} onClose={() => setFields(false)} list={task.list} columns={[]} visible={[]} onColumns={() => {}} />
      <Dialog open={linking} onClose={() => setLinking(false)} title="Vincular itens" footer={<><Button onClick={() => setLinking(false)}>Cancelar</Button><Button variant="primary" disabled={!link.id} onClick={() => { patch({ links: [...links.filter((l) => l.id !== link.id), link] }, "vinculou um item"); setLinking(false); }}>Vincular</Button></>}>
        <div className="flex flex-col gap-3">
          <Field label="Tipo de vínculo">{(p) => <Select {...p} value={link.type} onChange={(e) => setLink({ ...link, type: e.target.value })}>{["Relacionada a", "Bloqueia", "Depende de"].map((x) => <option key={x}>{x}</option>)}</Select>}</Field>
          <Field label="Tarefa">{(p) => <Select {...p} value={link.id} onChange={(e) => setLink({ ...link, id: e.target.value })}><option value="">Escolha uma tarefa</option>{app.allTasks.filter((t) => t.id !== task.id).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</Select>}</Field>
        </div>
      </Dialog>
    </div>
  );
}

export function TarefaScreen() {
  const app = useApp();
  const task = app.allTasks.find((t) => t.id === (app.param || app.taskId)) ?? app.tasks[0];
  if (!task) return <EmptyState title="Nenhuma tarefa" text="Crie uma tarefa para começar." action={<Button variant="primary" onClick={app.openCreate}>Criar tarefa</Button>} />;
  return (
    <div className="flex flex-col gap-3">
      <Toolbar>
        <label className="flex items-center gap-2 text-muted">Tarefa<span className="w-72 max-w-full"><Select value={task.id} onChange={(e) => app.navigate("tarefa", e.target.value)}>{app.allTasks.map((t) => <option key={t.id} value={t.id}>{t.parent ? `↳ ${t.title}` : t.title}</option>)}</Select></span></label>
        <Button onClick={() => app.openTask(task.id)}>Abrir em janela</Button>
        <span className="ml-auto flex items-center gap-2"><ClientDot id={task.client} />{clientOf(task.client)?.name}<StatusPill status={task.status} />{task.due && task.due < TODAY && task.status !== "publicado" ? <Badge tone="bad">Atrasada desde {dm(task.due)}</Badge> : null}</span>
      </Toolbar>
      <div className="overflow-y-auto rounded-xl border border-line bg-surface lg:h-[calc(100dvh-12rem)]"><TaskDetail key={task.id} task={task} page /></div>
    </div>
  );
}

export function TaskWindow({ id }: { id: string }) {
  const app = useApp();
  const task = app.allTasks.find((t) => t.id === id);
  return task ? <TaskDetail key={task.id} task={task} /> : <EmptyState title="Tarefa excluída" text="Ela não está mais na lista." />;
}
