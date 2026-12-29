"use client";

import { ME } from "@/lib/profile";
import { presenca, tempoAtivo } from "@/lib/dados-gerais";
import { avisar, real } from "@/lib/dados-reais";
import { HBars } from "@/components/blocks/chart";
import { download, toCsv } from "@/lib/files";
import { BarChart3 } from "lucide-react";
import { DeleteAction } from "@/components/blocks";
import { ArrowLeft, AtSign, CalendarPlus, Hash, MessageSquare, Mic, Pause, Play, Plus, Send, Square, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { addDays, clientOf, CLIENTS, dm, EVENTS, hm, PEOPLE, TODAY, type Task } from "@/lib/example";
import { Avatar, Badge, ClientTag, Priority, StatusPill } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Switch, Textarea } from "@/components/ui/field";
import { Dialog } from "@/components/ui/dialog";
import { useStored } from "@/lib/store";
import { integrationSeed } from "@/lib/integrations";
import { Card, EmptyState, Stat } from "@/components/ui/states";
import { Segmented, Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { useApp } from "@/components/shell/app-context";
import { Calendar, Check, Confirm, Crud, DeleteButton, FormDialog, Grid, Table, Toolbar, type Rec } from "@/components/blocks";
import { Crumbs, Overview } from "./visoes";
import { taskColumns } from "./lista";
import { TabelaDeTarefas } from "./subtarefas";

export function MyTasks() {
  const app = useApp();
  const [done, setDone] = useState(false);
  const mine = app.tasks.filter((t) => t.owners.includes(ME) && (done || t.status !== "publicado") && (app.client === "all" || t.client === app.client));
  const week = addDays(TODAY, 7);
  const groups: [string, (t: Task) => boolean][] = [
    ["Em atraso", (t) => !!t.due && t.due < TODAY && t.status !== "publicado"], ["Hoje", (t) => t.due === TODAY], ["Próximos 7 dias", (t) => t.due > TODAY && t.due <= week],
    ["Depois", (t) => t.due > week], ["Sem vencimento", (t) => !t.due],
  ];
  return (
    <div className="flex max-w-5xl flex-col gap-3">
      <Toolbar><Switch label="Mostrar concluídas" checked={done} onChange={setDone} /><Button variant="primary" icon={Plus} className="ml-auto" onClick={app.openCreate}>Nova tarefa</Button></Toolbar>
      {groups.map(([name, test]) => {
        const list = mine.filter(test);
        return (
          <details key={name} open={list.length > 0} className="rounded-xl border border-line bg-surface">
            <summary className="flex min-h-10 items-center gap-2 px-3"><h2 className={cn("font-semibold", name === "Em atraso" && list.length > 0 && "text-bad")}>{name}</h2><span className="text-xs text-faint">{list.length}</span></summary>
            {list.length === 0 ? <p className="border-t border-line px-3 py-3 text-muted">Nenhuma tarefa aqui.</p> : (
              <ul className="divide-y divide-line border-t border-line">
                {list.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5">
                    <Checkbox hideLabel label={`Concluir ${t.title}`} checked={t.status === "publicado"} onChange={(v) => { const st = app.statusesOf(t.list); app.patchTask(t.id, { status: v ? "publicado" : ((st.find((x) => x.id === "progresso") ?? st[0]).id as Task["status"]) }, v ? "concluiu a tarefa" : "reabriu a tarefa"); }} />
                    <button type="button" onClick={() => app.openTask(t.id)} className="min-h-8 min-w-40 flex-1 text-left font-medium hover:text-link">{t.title}</button>
                    {t.client ? <ClientTag id={t.client} /> : null}<Priority level={t.priority} /><StatusPill status={t.status} list={t.list} /><span className="w-20 text-right tabular-nums text-muted">{dm(t.due)}</span>
                  </li>
                ))}
              </ul>
            )}
          </details>
        );
      })}
    </div>
  );
}

export function SpaceScreen() {
  const app = useApp();
  const s = app.spaces.find((x) => x.name === app.param) ?? app.spaces.find((x) => x.name === "Operação") ?? app.spaces[0];
  const [tab, setTab] = useState("geral");
  const lists = s.folders.flatMap((f) => f.lists.map((l) => ({ list: l, folder: f.name })));
  const tasks = app.tasks.filter((t) => lists.some((l) => l.list === t.list) && (app.client === "all" || t.client === app.client));
  return (
    <div className="flex flex-col gap-3">
      <Crumbs space={s.name} />
      <Toolbar><span className="w-56 max-sm:w-full"><Select aria-label="Espaço" value={s.name} onChange={(e) => app.navigate("espaco", e.target.value)}>{app.spaces.map((x) => <option key={x.name}>{x.name}</option>)}</Select></span><Button icon={Plus} className="ml-auto" onClick={() => app.navigate("espacos")}>Nova pasta ou lista</Button></Toolbar>
      <Tabs label="Seções do espaço" value={tab} onChange={setTab} items={[{ id: "geral", name: "Visão geral" }, { id: "tarefas", name: "Tarefas", count: tasks.length }, { id: "pastas", name: "Pastas e listas", count: lists.length }, { id: "membros", name: "Membros" }]} />
      {tab === "geral" ? <Overview space={s.name} folders={s.folders} lists={lists} tasks={tasks} showFolders /> : null}
      {tab === "tarefas" ? <TabelaDeTarefas key={s.name} chave={`espaco:${s.name}`} label="Tarefas do espaço" columns={taskColumns(["cliente", "status", "prioridade", "vence", "responsavel"])} tasks={tasks} empty="Nenhuma tarefa neste espaço." /> : null}
      {tab === "pastas" && !s.folders.length ? <Card><EmptyState title="Sem pastas" text="Crie pastas e listas em Configurações, em Espaços." /></Card> : null}
      {tab === "pastas" && s.folders.length ? <Grid>{s.folders.map((f) => <Card key={f.name} title={f.name} action={<Button size="sm" variant="ghost" onClick={() => app.navigate("pasta", `${s.name}|${f.name}`)}>Abrir pasta</Button>}><ul className="divide-y divide-line">{f.lists.map((l) => <li key={l}><button type="button" onClick={() => app.navigate("lista", l)} className="flex min-h-10 w-full items-center gap-2 text-left hover:text-link"><span className="min-w-0 flex-1 truncate">{l}</span><Badge>{app.tasks.filter((t) => t.list === l).length} tarefas</Badge></button></li>)}</ul></Card>)}</Grid> : null}
      {tab === "membros" ? <Crud key={s.name} store={`membros:${s.name}`} noun="membro" fields={[{ key: "nome", label: "Nome", type: "select", options: PEOPLE }, { key: "acesso", label: "Acesso", type: "select", options: ["Pode editar", "Pode comentar", "Só leitura"] }]} initial={PEOPLE.map((p, i) => ({ nome: p, acesso: i === 3 ? "Pode comentar" : "Pode editar" }))} /> : null}
    </div>
  );
}

type Msg = { id: number; who: string; text: string; when: string; replies: { who: string; text: string }[] };
const CHANNELS = ["geral", "conteudo", "trafego", "comercial"];
export const CHAT_SEED: Record<string, Msg[]> = {
  geral: [{ id: 1, who: "Bruno Exemplo", text: "Bom plantão, pessoal. O post de boas festas sai às 10h.", when: "08:12", replies: [{ who: "Carla Exemplo", text: "Fechado, já está na fila." }] }, { id: 2, who: "Carla Exemplo", text: "@Ana Exemplo o carrossel da Móveis Horizonte está esperando o cliente.", when: "09:40", replies: [] }],
  conteudo: [{ id: 3, who: "Diego Exemplo", text: "Subi as fotos novas na caixa de entrada.", when: "ontem", replies: [] }],
};
const Mentions = ({ text }: { text: string }) => <>{text.split(new RegExp(`(@(?:${PEOPLE.join("|")}))`)).map((p, i) => (p.startsWith("@") ? <mark key={i} className="rounded bg-tint px-0.5 font-medium text-tint-ink">{p}</mark> : p))}</>;

function Composer({ label, onSend }: { label: string; onSend: (t: string) => void }) {
  const [text, setText] = useState("");
  const send = () => { if (text.trim()) { onSend(text.trim()); setText(""); } };
  const query = text.match(/@([^@]*)$/)?.[1];
  const people = query !== undefined ? PEOPLE.filter((p) => p.toLowerCase().startsWith(query.toLowerCase())) : [];
  return (
    <div className="border-t border-line p-2">
      {people.length ? <div className="mb-1 flex flex-wrap gap-1" aria-label="Mencionar">{people.map((p) => <Button key={p} size="sm" icon={AtSign} onClick={() => setText(text.replace(/@[^@]*$/, `@${p} `))}>{p}</Button>)}</div> : null}
      <div className="flex items-end gap-2">
        <Textarea aria-label={label} placeholder={`${label} (use @ para mencionar)`} rows={1} className="!min-h-9" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <Button variant="primary" icon={Send} onClick={send} disabled={!text.trim()} aria-label="Enviar"><span className="max-sm:hidden">Enviar</span></Button>
      </div>
    </div>
  );
}

export function ChatScreen() {
  const [room, setRoom] = useState("geral");
  const [data, setData] = useStored("chat", CHAT_SEED);
  const [channels, setChannels] = useStored("canais", CHANNELS);
  const [newChannel, setNewChannel] = useState(false);
  const [dropChannel, setDropChannel] = useState(false);
  const [thread, setThread] = useState<number | null>(null);
  const [list, setList] = useState(false);
  const msgs = data[room] ?? [];
  const open = msgs.find((m) => m.id === thread);
  const mentions = Object.entries(data).flatMap(([r, ms]) => ms.filter((m) => m.text.includes(`@${ME}`)).map((m) => ({ r, m })));
  const pick = (r: string) => { setRoom(r); setThread(null); setList(false); };
  const Item = ({ id, icon }: { id: string; icon: React.ReactNode }) => <button type="button" onClick={() => pick(id)} aria-current={room === id ? "page" : undefined} className={cn("flex min-h-8 w-full items-center gap-2 rounded-lg px-2 text-left max-md:min-h-11", room === id ? "bg-tint font-semibold text-tint-ink" : "hover:bg-hover")}>{icon}<span className="truncate">{id}</span></button>;
  const Message = ({ m, inThread }: { m: Msg; inThread?: boolean }) => (
    <li className="flex gap-2"><Avatar name={m.who} size={30} /><div className="min-w-0"><p><strong>{m.who}</strong> <span className="text-xs text-faint">{m.when}</span></p><p className="break-words"><Mentions text={m.text} /></p>{inThread ? null : <button type="button" onClick={() => setThread(m.id)} className="min-h-6 text-xs text-link hover:underline">{m.replies.length ? `${m.replies.length} ${m.replies.length === 1 ? "resposta" : "respostas"}` : "Responder em tópico"}</button>}</div></li>
  );
  return (
    <div className="flex h-[calc(100dvh-10rem)] min-h-96 overflow-hidden rounded-xl border border-line bg-surface max-md:h-[calc(100dvh-15rem)]">
      <nav aria-label="Conversas" className={cn("w-56 shrink-0 overflow-y-auto border-r border-line p-2 max-md:w-full max-md:border-0", !list && "max-md:hidden")}>
        <div className="flex items-center justify-between"><h2 className="px-2 py-1 text-xs font-medium text-faint">Canais</h2><IconButton icon={Plus} label="Novo canal" size={14} className="size-7" onClick={() => setNewChannel(true)} /></div>{channels.map((c) => <Item key={c} id={c} icon={<Hash size={14} aria-hidden />} />)}
        <h2 className="px-2 pb-1 pt-3 text-xs font-medium text-faint">Conversas diretas</h2>{PEOPLE.slice(1).map((p) => <Item key={p} id={p} icon={<Avatar name={p} size={18} />} />)}
        <h2 className="px-2 pb-1 pt-3 text-xs font-medium text-faint">Menções a você ({mentions.length})</h2>
        {mentions.map(({ r, m }) => <button key={m.id} type="button" onClick={() => pick(r)} className="block w-full rounded-lg px-2 py-1 text-left text-xs text-muted hover:bg-hover"><strong className="text-ink">{m.who}</strong> em {r}</button>)}
      </nav>
      <div className={cn("flex min-w-0 flex-1 flex-col", (list || thread !== null) && "max-md:hidden")}>
        <header className="flex h-10 shrink-0 items-center gap-2 border-b border-line px-2"><IconButton icon={ArrowLeft} label="Ver conversas" className="md:hidden" onClick={() => setList(true)} /><h2 className="font-semibold">{channels.includes(room) ? `#${room}` : room}</h2>{channels.includes(room) && room !== "geral" ? <IconButton icon={Trash2} label={`Excluir canal ${room}`} className="ml-auto" onClick={() => setDropChannel(true)} /> : null}</header>
        <ul className="flex flex-1 flex-col gap-3 overflow-y-auto p-3">{msgs.length ? msgs.map((m) => <Message key={m.id} m={m} />) : <li><EmptyState icon={MessageSquare} title="Sem mensagens" text="Escreva a primeira." /></li>}</ul>
        <Composer label="Mensagem" onSend={(text) => setData({ ...data, [room]: [...msgs, { id: Date.now(), who: ME, text, when: "agora", replies: [] }] })} />
      </div>
      {open ? (
        <aside aria-label="Tópico" className="flex w-80 shrink-0 flex-col border-l border-line max-md:w-full max-md:border-0">
          <header className="flex h-10 items-center gap-2 border-b border-line pl-3 pr-1"><h2 className="flex-1 font-semibold">Tópico</h2><IconButton icon={X} label="Fechar tópico" onClick={() => setThread(null)} /></header>
          <ul className="flex flex-1 flex-col gap-3 overflow-y-auto p-3"><Message m={open} inThread />{open.replies.map((r, i) => <li key={i} className="ml-6 flex gap-2"><Avatar name={r.who} /><div className="min-w-0"><p className="font-semibold">{r.who}</p><p className="break-words"><Mentions text={r.text} /></p></div></li>)}</ul>
          <Composer label="Responder no tópico" onSend={(text) => setData({ ...data, [room]: msgs.map((m) => (m.id === open.id ? { ...m, replies: [...m.replies, { who: ME, text }] } : m)) })} />
        </aside>
      ) : null}
      <FormDialog open={newChannel} title="Novo canal" saveLabel="Criar canal" onClose={() => setNewChannel(false)} initial={{}} fields={[{ key: "name", label: "Nome do canal", required: true }]}
        onSave={(v) => { const id = v.name.trim().toLowerCase().replace(/\s+/g, "-"); if (!channels.includes(id)) setChannels([...channels, id]); pick(id); }} />
      <Confirm open={dropChannel} title="Excluir canal" text={`Excluir #${room} e as mensagens dele?`} action="Excluir" onClose={() => setDropChannel(false)} onConfirm={() => { setChannels(channels.filter((c) => c !== room)); setData(Object.fromEntries(Object.entries(data).filter(([k]) => k !== room))); pick("geral"); }} />
    </div>
  );
}

const CATS: Record<string, string> = { "Conteúdo": "var(--s1)", "Reunião": "var(--s2)", "Gravação": "var(--s3)", Interno: "#8a5300" };
export function AgendaScreen() {
  const app = useApp();
  const toast = useToast();
  const [mode, setMode] = useState<"day" | "week" | "month">("month");
  const [events, setEvents] = useStored("eventos", EVENTS);
  const [detail, setDetail] = useState<number | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  // A mesma conexão que aparece em Configurações, em Integrações.
  const [links, setLinks] = useStored("integracoes", integrationSeed);
  const link = links["Google Agenda"];
  const [account, setAccount] = useState({ email: link.account, calendars: ["Equipe", "Gravações"] });
  const saveLink = (on: boolean) => setLinks({ ...links, "Google Agenda": { ...link, on, account: on ? account.email : "", last: on ? "agora" : "" } });
  const [connect, setConnect] = useState(false);
  const [colors, setColors] = useStored<Record<string, string>>("categorias", CATS);
  const [hiddenCats, setHidden] = useState<string[]>([]);
  const [manage, setManage] = useState(false);
  const [newCat, setNewCat] = useState("");
  const cats = Object.keys(colors).filter((c) => !hiddenCats.includes(c));
  const renameCat = (from: string, to: string) => { if (!to.trim() || colors[to]) return; setColors(Object.fromEntries(Object.entries(colors).map(([k, v]) => [k === from ? to : k, v]))); setEvents(events.map((e) => (e.category === from ? { ...e, category: to } : e))); };
  const [tag, setTag] = useState("");
  const google = link.on;
  const [doGoogle] = useStored<{ id: string; dia: string; hora: string; titulo: string }[]>("eventosGoogle", []);
  const [form, setForm] = useState(app.param === "novo");
  const tags = [...new Set(events.map((e) => e.tag))];
  const current = events.find((e) => e.id === editing);
  const shownEvent = events.find((e) => e.id === detail);
  const shown = events.filter((e) => cats.includes(e.category) && (!tag || e.tag === tag) && (app.client === "all" || !e.client || e.client === app.client));
  return (
    <div className="flex flex-col gap-3">
      <Toolbar>
        <Segmented label="Período" value={mode} onChange={(v) => setMode(v as typeof mode)} items={[{ id: "day", name: "Dia" }, { id: "week", name: "Semana" }, { id: "month", name: "Mês" }]} />
        <span className="w-44"><Select aria-label="Tag" value={tag} onChange={(e) => setTag(e.target.value)}><option value="">Todas as tags</option>{tags.map((t) => <option key={t}>{t}</option>)}</Select></span>
        <Button variant="primary" icon={CalendarPlus} className="ml-auto" onClick={() => { setEditing(null); setForm(true); }}>Novo evento</Button>
      </Toolbar>
      <Toolbar>
        <fieldset className="flex flex-wrap items-center gap-3"><legend className="sr-only">Categorias</legend>{Object.entries(colors).map(([c, color]) => <span key={c} className="flex items-center gap-1.5"><span aria-hidden className="size-2 rounded-full" style={{ background: color }} /><Check label={c} checked={cats.includes(c)} onChange={(v) => setHidden(v ? hiddenCats.filter((x) => x !== c) : [...hiddenCats, c])} /></span>)}</fieldset>
        <Button size="sm" variant="ghost" onClick={() => setManage(true)}>Gerenciar categorias</Button>
        <span className="ml-auto flex items-center gap-2">{google ? <Badge tone="ok">{real() ? "Google Agenda conectada" : "Google Agenda conectada (exemplo)"}</Badge> : null}<Button onClick={() => setConnect(true)}>{google ? "Gerenciar Google Agenda" : "Conectar Google Agenda"}</Button></span>
      </Toolbar>
      <Calendar mode={mode} items={[...shown.map((e) => ({ id: e.id, date: e.date, title: `${e.time} ${e.title}`, color: colors[e.category], onClick: () => setDetail(e.id) })), ...(real() ? doGoogle.map((e) => ({ id: e.id, date: e.dia, title: `${e.hora} ${e.titulo}`, color: "#2455b8" })) : google ? [{ id: "g1", date: "2026-12-28", title: "12:00 Evento da Google Agenda (exemplo)", color: "#2455b8" }] : [])]} />
      <FormDialog open={form} title={editing === null ? "Novo evento" : "Editar evento"} onClose={() => setForm(false)}
        initial={current ? { title: current.title, date: current.date, time: current.time, category: current.category, tag: current.tag, client: clientOf(current.client)?.name ?? "Sem cliente" } : { date: TODAY }}
        fields={[{ key: "title", label: "Título", required: true }, { key: "date", label: "Data", type: "date", required: true }, { key: "time", label: "Horário", type: "time", required: true }, { key: "category", label: "Categoria", type: "select", options: Object.keys(colors) }, { key: "tag", label: "Tag" }, { key: "client", label: "Cliente", type: "select", options: ["Sem cliente", ...CLIENTS.map((c) => c.name)] }]}
        onSave={(v: Rec) => { const data = { date: v.date, time: v.time, title: v.title, category: v.category, tag: v.tag || "equipe", client: CLIENTS.find((c) => c.name === v.client)?.id ?? "" }; setEvents(editing === null ? [...events, { id: Date.now(), ...data }] : events.map((e) => (e.id === editing ? { ...e, ...data } : e))); toast(editing === null ? real() ? "Evento criado." : "Evento criado (exemplo)." : "Evento atualizado."); }} />
      <Dialog open={!!shownEvent} onClose={() => setDetail(null)} title={shownEvent?.title ?? "Evento"} footer={<><DeleteAction  onConfirm={() => { setEvents(events.filter((e) => e.id !== detail)); setDetail(null); toast("Evento excluído."); }}>Excluir evento</DeleteAction><Button variant="primary" onClick={() => { setEditing(detail); setDetail(null); setForm(true); }}>Editar evento</Button></>}>
        {shownEvent ? <dl className="flex flex-col gap-1.5">{[["Quando", `${dm(shownEvent.date)} às ${shownEvent.time}`], ["Categoria", shownEvent.category], ["Tag", shownEvent.tag], ["Cliente", clientOf(shownEvent.client)?.name ?? "Sem cliente"]].map(([k, v]) => <div key={k} className="flex gap-2"><dt className="w-24 shrink-0 text-muted">{k}</dt><dd>{v}</dd></div>)}</dl> : null}
      </Dialog>
      <Dialog open={manage} onClose={() => setManage(false)} title="Categorias da agenda" footer={<Button variant="primary" onClick={() => setManage(false)}>Concluir</Button>}>
        <ul className="flex flex-col gap-2">{Object.entries(colors).map(([c, color], i) => <li key={i} className="flex items-center gap-2"><input type="color" aria-label={`Cor de ${c}`} value={color.startsWith("#") ? color : "#2455b8"} onChange={(e) => setColors({ ...colors, [c]: e.target.value })} className="h-8 w-10 shrink-0 rounded border border-line-strong" /><Input aria-label={`Nome da categoria ${i + 1}`} defaultValue={c} onBlur={(e) => renameCat(c, e.target.value)} /><DeleteButton label={`Excluir categoria ${c}`} disabled={Object.keys(colors).length < 2} onConfirm={() => { const rest = Object.fromEntries(Object.entries(colors).filter(([k]) => k !== c)); setColors(rest); setEvents(events.map((e) => (e.category === c ? { ...e, category: Object.keys(rest)[0] } : e))); }} /></li>)}</ul>
        <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (newCat.trim() && !colors[newCat.trim()]) { setColors({ ...colors, [newCat.trim()]: "#7c3aed" }); setNewCat(""); } }}><Input aria-label="Nova categoria" placeholder="Nova categoria" value={newCat} onChange={(e) => setNewCat(e.target.value)} /><Button type="submit">Adicionar</Button></form>
      </Dialog>
      <Dialog open={connect} onClose={() => setConnect(false)} title="Google Agenda" footer={<>{google ? <Button variant="danger" onClick={() => { saveLink(false); setAccount({ ...account, email: "" }); setConnect(false); toast("Google Agenda desconectada."); }}>Desconectar</Button> : <Button onClick={() => setConnect(false)}>Cancelar</Button>}<Button variant="primary" disabled={!account.email} onClick={() => { saveLink(true); setConnect(false); toast(!real() ? "Demonstração: nenhuma conta Google é conectada de verdade." : google ? "Conta conectada. A escolha de agendas ainda não fica gravada." : "Abrindo a autorização do Google…"); }}>{google ? "Salvar" : real() ? "Autorizar" : "Autorizar (exemplo)"}</Button></>}>
        <div className="flex flex-col gap-3">
          <Field label="Conta">{(p) => <Select {...p} value={account.email} onChange={(e) => setAccount({ ...account, email: e.target.value })}>{real() ? <><option value="">Escolher conta</option><option>{link.account || "Escolher na página do Google"}</option></> : <><option value="">Escolher conta de exemplo</option><option>conta@exemplo.com.br</option><option>marketing@exemplo.com.br</option></>}</Select>}</Field>
          <fieldset className="flex flex-col gap-1.5"><legend className="mb-1 text-xs font-medium text-muted">Agendas para sincronizar</legend>{["Equipe", "Gravações", "Reuniões com clientes"].map((n) => <Check key={n} label={n} checked={account.calendars.includes(n)} onChange={(v) => setAccount({ ...account, calendars: v ? [...account.calendars, n] : account.calendars.filter((x) => x !== n) })} />)}</fieldset>
        </div>
      </Dialog>
    </div>
  );
}

const MEETINGS = [
  { id: "m1", title: "Alinhamento de verba de janeiro", date: "2026-12-23", client: "bemviver", minutes: 38, summary: "Aumentar a verba de matrículas em 15% e pausar o anúncio com menor resposta.", decisions: ["Verba de janeiro aprovada", "Novo criativo até 29/12"], actions: ["Revisar verba da campanha de matrículas", "Gravar depoimento de aluno"], transcript: "Ana: vamos olhar os números de dezembro…\nCliente: o que mais trouxe contato foi o vídeo." },
  { id: "m2", title: "Planejamento do calendário", date: "2026-12-18", client: "aurora", minutes: 52, summary: "Definidos três temas para janeiro: café da manhã, encomendas e bastidores.", decisions: ["Publicar três vezes por semana"], actions: ["Montar o calendário editorial"], transcript: "Bruno: a proposta é abrir o mês com encomendas…" },
];
export function MeetingsScreen() {
  const app = useApp();
  const toast = useToast();
  const [items, setItems] = useStored("reunioes", MEETINGS);
  const [rename, setRename] = useState(false);
  const [drop, setDrop] = useState(false);
  const [id, setId] = useState("m1");
  const [rec, setRec] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [consent, setConsent] = useState(false);
  const [client, setClient] = useState("");
  useEffect(() => { if (rec === null) return; const i = window.setInterval(() => setNow(Date.now()), 500); return () => window.clearInterval(i); }, [rec]);
  const list = items.filter((m) => app.client === "all" || m.client === app.client);
  const m = list.find((x) => x.id === id) ?? list[0];
  const secs = rec === null ? 0 : Math.floor(Math.max(0, now - rec) / 1000);
  const stop = () => {
    const nid = `m${Date.now()}`;
    setItems([{ id: nid, title: "Nova reunião (exemplo)", date: TODAY, client, minutes: Math.max(1, Math.round(secs / 60)), summary: "", decisions: [], actions: [], transcript: "" }, ...items]);
    setId(nid); setRec(null);
    window.setTimeout(() => { setItems((l) => l.map((x) => (x.id === nid ? { ...x, summary: "Ata de exemplo gerada: a equipe revisou as entregas da semana e combinou os próximos passos.", decisions: ["Manter o calendário atual"], actions: ["Enviar resumo ao cliente"], transcript: "Transcrição de exemplo." } : x))); toast("Ata pronta (exemplo)."); }, 1800);
  };
  return (
    <div className="grid items-start gap-3 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <div className="flex flex-col gap-3">
        <Card title="Gravar reunião">
          {rec === null ? (
            <div className="flex flex-col gap-2"><span className="block"><Select aria-label="Cliente da reunião" value={client} onChange={(e) => setClient(e.target.value)}><option value="">Sem cliente</option>{CLIENTS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></span><Check label="Todos sabem que será gravada" checked={consent} onChange={setConsent} /><Button variant="primary" icon={Mic} disabled={!consent} onClick={() => { if (real()) return avisar("Gravar reunião ainda não funciona nesta interface. Nada foi gravado.", "reuniao", 5_000); const t = Date.now(); setRec(t); setNow(t); }}>Começar a gravar</Button><p className="text-xs text-faint">Demonstração: o microfone não é usado.</p></div>
          ) : (
            <div className="flex flex-col items-center gap-2"><p role="status" className="flex items-center gap-2 text-2xl font-semibold tabular-nums"><span aria-hidden className="size-3 animate-pulse rounded-full bg-bad" />{String(Math.floor(secs / 60)).padStart(2, "0")}:{String(secs % 60).padStart(2, "0")}</p><Button icon={Square} onClick={stop}>Parar e gerar ata</Button></div>
          )}
        </Card>
        <Card title="Reuniões">
          <ul className="-mx-1 flex flex-col">{list.map((x) => <li key={x.id}><button type="button" onClick={() => setId(x.id)} aria-current={m?.id === x.id ? "true" : undefined} className={cn("w-full rounded-lg px-2 py-1.5 text-left", m?.id === x.id ? "bg-tint" : "hover:bg-hover")}><span className="block font-medium">{x.title}</span><span className="text-xs text-muted">{dm(x.date)}, {x.minutes} min{x.client ? `, ${clientOf(x.client)?.name}` : ""}</span></button></li>)}</ul>
        </Card>
      </div>
      {!m ? <Card><EmptyState title="Sem reuniões" text="Grave a primeira reunião deste cliente." /></Card> : (
        <Card title={`Ata: ${m.title}`} action={<Badge tone="tint">feita por IA (exemplo)</Badge>}>
          {!m.summary ? <p role="status" className="py-6 text-center text-muted">Gerando a ata…</p> : (
            <div className="flex flex-col gap-3">
              <section><h4 className="font-semibold">Resumo</h4><p>{m.summary}</p></section>
              <section><h4 className="font-semibold">Decisões</h4><ul className="list-disc pl-5">{m.decisions.map((d) => <li key={d}>{d}</li>)}</ul></section>
              <section><h4 className="font-semibold">Próximos passos</h4><ul className="divide-y divide-line">{m.actions.map((a) => <li key={a} className="flex items-center gap-2 py-1"><span className="min-w-0 flex-1">{a}</span><Button size="sm" icon={Plus} onClick={() => { app.addTask({ title: a, client: m.client }); toast("Tarefa criada."); }}>Criar tarefa</Button></li>)}</ul></section>
              <details><summary className="min-h-8 font-semibold">Transcrição</summary><p className="whitespace-pre-line text-muted">{m.transcript}</p></details>
              <Player key={m.id} minutes={m.minutes} />
              <div className="flex gap-2"><Button size="sm" onClick={() => setRename(true)}>Renomear reunião</Button><Button size="sm" variant="ghost" icon={Trash2} onClick={() => setDrop(true)}>Excluir reunião</Button></div>
            </div>
          )}
        </Card>
      )}
      <FormDialog open={rename} title="Renomear reunião" onClose={() => setRename(false)} initial={{ title: m?.title ?? "" }} fields={[{ key: "title", label: "Título", required: true }]} onSave={(v) => setItems((l) => l.map((x) => (x.id === m?.id ? { ...x, title: v.title } : x)))} />
      <Confirm open={drop} title="Excluir reunião" text={`Excluir “${m?.title ?? ""}”, com a gravação e a ata?`} action="Excluir" onClose={() => setDrop(false)} onConfirm={() => setItems((l) => l.filter((x) => x.id !== m?.id))} />
    </div>
  );
}

/** Reprodutor de demonstração: o tempo anda, mas não há áudio. */
function Player({ minutes }: { minutes: number }) {
  const total = minutes * 60;
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  useEffect(() => { if (!playing) return; const i = window.setInterval(() => setAt((v) => Math.min(total, v + speed)), 1000); return () => window.clearInterval(i); }, [playing, speed, total]);
  const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  return (
    <section aria-label="Gravação" className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-subtle p-2">
      <IconButton icon={playing ? Pause : Play} label={playing ? "Pausar gravação" : "Ouvir gravação"} active={playing} onClick={() => setPlaying(!playing)} />
      <span className="tabular-nums text-muted">{fmt(at)}</span>
      <input type="range" aria-label="Posição da gravação" min={0} max={total} value={at} onChange={(e) => setAt(Number(e.target.value))} className="min-w-24 flex-1 accent-[var(--action)]" />
      <span className="tabular-nums text-muted">{fmt(total)}</span>
      <Button size="sm" variant="ghost" aria-label={`Velocidade ${speed}x`} onClick={() => setSpeed(speed === 2 ? 1 : speed + 0.5)}>{String(speed).replace(".", ",")}x</Button>
      <span className="w-full text-xs text-faint">Gravação de exemplo, sem áudio.</span>
    </section>
  );
}

const MES_ATUAL = () => { const m = new Date(`${TODAY}T12:00:00Z`).toLocaleDateString("pt-BR", { month: "long", timeZone: "UTC" }); return m[0].toUpperCase() + m.slice(1); };
function TeamReport({ open, onClose }: { open: boolean; onClose: () => void }) {
  const app = useApp();
  const [period, setPeriod] = useState("mes");
  const days = period === "semana" ? 5 : period === "mes" ? 19 : 60;
  const rows = real() ? PEOPLE.map((p) => { const t = tempoAtivo(p, period); return { name: p, days: t.dias, hours: t.horas, perDay: t.dias ? Math.round((t.horas / t.dias) * 10) / 10 : 0, done: app.tasks.filter((x) => x.owners.includes(p) && x.status === "publicado").length }; }) : PEOPLE.map((p, i) => { const perDay = [6.8, 6.1, 7.2, 5.4][i]; return { name: p, days: days - (i === 3 ? 1 : 0), hours: Math.round(perDay * (days - (i === 3 ? 1 : 0))), perDay, done: app.tasks.filter((t) => t.owners.includes(p) && t.status === "publicado").length }; });
  const exportCsv = () => download(`tempo-ativo-${period}.csv`, toCsv([["Pessoa", "Dias ativos", "Horas ativas", "Média por dia", "Tarefas concluídas"], ...rows.map((r) => [r.name, r.days, r.hours, String(r.perDay).replace(".", ","), r.done])]), "text/csv;charset=utf-8");
  return (
    <Dialog open={open} onClose={onClose} title="Relatório de tempo ativo" variant="wide" footer={<><Button onClick={exportCsv}>Exportar CSV</Button><Button onClick={() => window.print()}>Imprimir ou salvar em PDF</Button><Button variant="primary" onClick={onClose}>Fechar</Button></>}>
      <div data-print className="flex flex-col gap-3">
        <div className="w-48"><Select aria-label="Período do relatório" value={period} onChange={(e) => setPeriod(e.target.value)}><option value="semana">Esta semana</option><option value="mes">{MES_ATUAL()}</option><option value="trimestre">Último trimestre</option></Select></div>
        <h3 className="hidden text-lg font-semibold print:block">Grupo SRV: relatório de tempo ativo</h3>
        <p className="text-muted">{real() ? "Tempo com a plataforma aberta e em uso." : "Dados de exemplo."}</p>
        <Table label="Tempo ativo por pessoa" rows={rows.map((r) => ({ id: r.name, ...r }))} columns={[{ id: "n", name: "Pessoa", render: (r) => r.name, sort: (r) => r.name }, { id: "d", name: "Dias ativos", align: "right", render: (r) => r.days }, { id: "h", name: "Horas", align: "right", render: (r) => `${r.hours} h`, sort: (r) => r.hours }, { id: "m", name: "Média por dia", align: "right", render: (r) => `${String(r.perDay).replace(".", ",")} h` }, { id: "t", name: "Concluídas", align: "right", render: (r) => r.done }]} />
        <Card title="Horas ativas no período"><HBars format={(n) => `${n} h`} rows={rows.map((r) => ({ label: r.name, value: r.hours }))} /></Card>
      </div>
    </Dialog>
  );
}

export function TeamScreen() {
  const app = useApp();
  const [report, setReport] = useState(false);
  const [status, setStatus] = useStored<Record<string, string>>("statusEquipe", { [ME]: "Disponível", "Bruno Exemplo": "Em reunião", "Carla Exemplo": "Focando", "Diego Exemplo": "Ausente" });
  const seconds = real() ? PEOPLE.map((p) => presenca(p).segundos) : [15600, 12300, 18900, 0];
  const saiu = (p: string) => { if (!real()) return "Saiu há 40 min"; const m = presenca(p).saiuHaMin; return m === null ? "Ainda não entrou" : `Saiu há ${m >= 2880 ? `${Math.floor(m / 1440)} dias` : m >= 60 ? `${Math.floor(m / 60)} h` : `${Math.round(m)} min`}`; };
  const active = PEOPLE.filter((p) => status[p] !== "Ausente").length;
  return (
    <div className="flex max-w-5xl flex-col gap-3">
      <Button className="self-start" icon={BarChart3} onClick={() => setReport(true)}>Relatório de tempo ativo</Button>
      <TeamReport open={report} onClose={() => setReport(false)} />
      <Grid min="12rem"><Stat label="Ativos agora" value={`${active} de ${PEOPLE.length}`} /><Stat label="Tempo ativo hoje (equipe)" value={hm(seconds.reduce((a, b) => a + b, 0))} /><Stat label="Tarefas em andamento" value={String(app.tasks.filter((t) => t.status === "progresso").length)} /></Grid>
      <Grid min="17rem">{PEOPLE.map((p, i) => {
        const doing = app.tasks.find((t) => t.owners[0] === p && t.status === "progresso");
        return (
          <Card key={p}>
            <div className="flex items-center gap-3"><Avatar name={p} size={40} online={status[p] !== "Ausente"} /><div className="min-w-0"><p className="font-semibold">{p}</p><p className="text-xs text-muted">{status[p] === "Ausente" ? saiu(p) : `Ativo há ${hm(seconds[i])}`}</p></div></div>
            <div className="mt-2">{i === 0 ? <Select aria-label="Seu status" value={status[p]} onChange={(e) => setStatus({ ...status, [p]: e.target.value })}>{["Disponível", "Em reunião", "Focando", "Ausente"].map((s) => <option key={s}>{s}</option>)}</Select> : <Badge tone={status[p] === "Disponível" ? "ok" : status[p] === "Ausente" ? "neutral" : "warn"}>{status[p]}</Badge>}</div>
            <p className="mt-2 text-muted">{doing ? <>Trabalhando em <button type="button" onClick={() => app.openTask(doing.id)} className="text-left text-link hover:underline">{doing.title}</button></> : "Sem tarefa em andamento"}</p>
          </Card>
        );
      })}</Grid>
    </div>
  );
}
