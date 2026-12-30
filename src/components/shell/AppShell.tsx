"use client";

import { PanelLeftClose, PanelLeftOpen, Plus, Sparkles, X } from "lucide-react";
import { linkAberto } from "@/lib/dados-publicos";
import { FileDrop } from "../blocks";
import { useCallback, useEffect, useRef, useState, Suspense } from "react";
import { ClienteNoEndereco } from "./ClienteNoEndereco";
import { CLIENTS, PEOPLE, SPACES, SUBTASKS, TASKS, TODAY, type Space, type Task } from "@/lib/example";
import { ME } from "@/lib/profile";
import { arquivarCampo, excluirCampoDeVez, arquivarTarefas, avisar, campoNovo, detalhar, espalharCliente, gravarCampo, gravarEspacos, gravarNomeLista, gravarSetup, gravarTarefa, gravarTarefaNova, gravarValor, idDaLista, chaveDoCampo, ouvirAvisos, papelReal, paramDaTela, real, semLigacao, semStatusAlheio, setupInicial, valoresIniciais } from "@/lib/dados-reais";
import { aparenciaDe } from "@/lib/aparencia";
import { ouvirPosts } from "@/lib/dados-posts";
import { seedTemplates } from "@/lib/templates";
import { DEFAULT_STATUSES, EXAMPLE_FIELDS, initialSetup, newSetup, type CustomField, type ListSetup, type StatusDef } from "@/lib/lists";
import { NewListDialog } from "./NewList";
import { StatusConfig } from "./StatusConfig";
import { StatusDaLista } from "@/components/blocks/status-da-lista";
import { screenById, SCREENS, type ModuleId } from "@/lib/screens";
import { load, save } from "@/lib/storage";
import { registrarRecente } from "@/lib/recentes";
import { useStored, useVersion } from "@/lib/store";
import { Kbd } from "../ui/badge";
import { Button, IconButton } from "../ui/button";
import { Dialog } from "../ui/dialog";
import { Field, Input, Select, Textarea } from "../ui/field";
import { EmptyState, ErrorState, LoadingRows, NoPermission } from "../ui/states";
import { ToastProvider, useToast } from "../ui/toast";
import { AppContext, type AppState, type Role, type Theme } from "./app-context";
import { CommandPalette } from "./CommandPalette";
import { Emma } from "./Emma";
import { fillTask } from "../emma/brain";
import type { FileRef } from "@/lib/files";
import { ModulePanel } from "./ModulePanel";
import { Workspace } from "./Workspace";
import { BottomBar, Rail } from "./Rail";
import { Topbar } from "./Topbar";
import { DesignGuide } from "@/screens/DesignGuide";
import { EMPTY_TEXT, EXTERNAL, VIEWS } from "@/screens/registry";
import { TaskWindow } from "@/screens/tarefa";

const SHORTCUTS: [string[], string][] = [
  [["Ctrl/⌘", "K"], "Busca rápida"], [["C"], "Criar tarefa"], [["E"], "Abrir ou fechar a Emma"], [["["], "Mostrar ou ocultar o painel lateral"],
  [["G", "H"], "Ir para a Home"], [["G", "M"], "Ir para Minhas tarefas"], [["G", "C"], "Ir para Clientes"], [["G", "A"], "Ir para a Agenda"],
  [["Shift", "D"], "Alternar tema claro e escuro"], [["?"], "Ver estes atalhos"], [["Esc"], "Fechar janela ou menu"],
];
const SETTINGS = ["usuarios", "espacos", "campos-personalizados", "campos-de-cliente", "integracoes", "armazenamento", "custos-e-usos", "personalizacao"];
const GO: Record<string, string> = { h: "home", m: "minhas-tarefas", c: "clientes", a: "agenda" };

function CreateTask({ open, onClose, client, onCreate, lists, statusesOf, app, initialList }: { initialList?: string; open: boolean; onClose: () => void; client: string; lists: string[]; onCreate: (t: Partial<Task> & { title: string }) => string; statusesOf: AppState["statusesOf"]; app: AppState }) {
  const toast = useToast();
  const [templates] = useStored("modelos", seedTemplates);
  const [v, setV] = useState({ title: "", client: "", priority: "normal", due: "", list: "", owner: ME, description: "", template: "" });
  const [tried, setTried] = useState(false);
  const [status, setStatus] = useState("");
  const [subs, setSubs] = useState<string[]>([]);
  const [sub, setSub] = useState("");
  const [files, setFiles] = useState<FileRef[]>([]);
  const [ask, setAsk] = useState("");
  const [asking, setAsking] = useState(false);
  const fill = async () => {
    if (!ask.trim() || asking) return;
    setAsking(true);
    const r = await fillTask(app, ask);
    setAsking(false);
    setV((c) => ({ ...c, title: r.title ?? c.title, description: r.description || c.description, client: r.client ?? c.client, list: r.list ?? c.list, owner: r.owner ?? c.owner, priority: r.priority ?? c.priority, due: r.due || c.due }));
    if (r.subtasks?.length) setSubs(r.subtasks);
    toast("A Emma preencheu a tarefa. Confira antes de criar.");
  };
  const addSub = () => { if (sub.trim()) { setSubs((l) => [...l, sub.trim()]); setSub(""); } };
  useEffect(() => { if (open) { setStatus(""); setSubs([]); setSub(""); setFiles([]); setAsk(""); setAsking(false); setV({ title: "", client: client === "all" ? "" : client, priority: "normal", due: "", list: initialList && lists.includes(initialList) ? initialList : lists.includes("Máquina de Conteúdo") ? "Máquina de Conteúdo" : lists[0] ?? "", owner: ME, description: "", template: "" }); setTried(false); } }, [open, client]); // eslint-disable-line react-hooks/exhaustive-deps
  const useTemplate = (id: string) => { const t = templates.find((x) => x.id === id); setV((c) => ({ ...c, template: id, ...(t ? { title: c.title || t.title, description: t.description || c.description, priority: t.priority } : {}) })); };
  const submit = () => {
    if (!v.title.trim()) { setTried(true); return; }
    const t = templates.find((x) => x.id === v.template);
    const base = { client: v.client, priority: v.priority as Task["priority"], due: v.due, list: v.list, owners: [v.owner] };
    const id = onCreate({ ...base, ...(status ? { status } : {}), title: v.title.trim(), description: v.description, attachments: files, checklist: t?.checklist.map((title, i) => ({ id: `ck${Date.now()}${i}`, title, done: false })) });
    [...(t?.subtasks ?? []), ...subs, ...(sub.trim() ? [sub.trim()] : [])].forEach((title) => onCreate({ ...base, title, parent: id }));
    onClose();
    toast(`${real() ? "Tarefa criada" : "Tarefa de exemplo criada"}: ${v.title.trim()}.`);
  };
  return (
    <Dialog open={open} onClose={onClose} title="Nova tarefa" footer={<><Button onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={submit}>Criar tarefa</Button></>}>
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="flex flex-col gap-3">
        <div className="flex items-end gap-2 rounded-xl bg-tint p-2.5">
          <div className="min-w-0 flex-1"><Field label="Descreva e a Emma preenche">{(p) => <Input {...p} placeholder="Ex.: carrossel da Móveis Horizonte para sexta, urgente" value={ask} onChange={(e) => setAsk(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void fill(); } }} />}</Field></div>
          <Button icon={Sparkles} loading={asking} disabled={!ask.trim()} onClick={() => void fill()}>Preencher</Button>
        </div>
        <Field label="Modelo">{(p) => <Select {...p} value={v.template} onChange={(e) => useTemplate(e.target.value)}><option value="">Sem modelo</option>{templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>}</Field>
        <Field label="Título" error={tried && !v.title.trim() ? "Dê um título à tarefa." : undefined}>{(p) => <Input {...p} autoFocus value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} />}</Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Cliente">{(p) => <Select {...p} value={v.client} onChange={(e) => setV({ ...v, client: e.target.value })}><option value="">Sem cliente</option>{CLIENTS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field>
          <Field label="Lista">{(p) => <Select {...p} value={v.list} onChange={(e) => setV({ ...v, list: e.target.value })}>{lists.map((l) => <option key={l}>{l}</option>)}</Select>}</Field>
          <Field label="Responsável">{(p) => <Select {...p} value={v.owner} onChange={(e) => setV({ ...v, owner: e.target.value })}>{PEOPLE.map((x) => <option key={x}>{x}</option>)}</Select>}</Field>
          <Field label="Prioridade">{(p) => <Select {...p} value={v.priority} onChange={(e) => setV({ ...v, priority: e.target.value })}><option value="urgente">Urgente</option><option value="alta">Alta</option><option value="normal">Normal</option><option value="baixa">Baixa</option></Select>}</Field>
          <Field label="Vencimento">{(p) => <Input {...p} type="date" value={v.due} onChange={(e) => setV({ ...v, due: e.target.value })} />}</Field>
          <Field label="Status">{(p) => <Select {...p} value={status || statusesOf(v.list)[0]?.id} onChange={(e) => setStatus(e.target.value)}>{statusesOf(v.list).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>}</Field>
        </div>
        <Field label="Descrição">{(p) => <Textarea {...p} rows={4} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />}</Field>
        <div>
          <p className="mb-1 text-sm font-medium">Subtarefas</p>
          {subs.length ? <ul className="mb-1.5 divide-y divide-line rounded-lg border border-line">{subs.map((s, i) => <li key={`${s}${i}`} className="flex items-center gap-2 pl-3"><span className="min-w-0 flex-1 truncate">{s}</span><IconButton icon={X} label={`Tirar subtarefa ${s}`} size={14} onClick={() => setSubs((l) => l.filter((_, j) => j !== i))} /></li>)}</ul> : null}
          <div className="flex gap-2"><Input aria-label="Nova subtarefa" placeholder="Escreva e toque em Adicionar" value={sub} onChange={(e) => setSub(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSub(); } }} /><Button icon={Plus} disabled={!sub.trim()} onClick={addSub}>Adicionar</Button></div>
        </div>
        <FileDrop label="Anexar arquivos" onFiles={(f) => setFiles((l) => [...l, ...f])} />
        {files.length ? <ul className="divide-y divide-line rounded-lg border border-line">{files.map((f, i) => <li key={`${f.name}${i}`} className="flex items-center gap-2 pl-3"><span className="min-w-0 flex-1 truncate">{f.name}</span><span className="text-xs text-muted">{f.size}</span><IconButton icon={X} label={`Tirar arquivo ${f.name}`} size={14} onClick={() => setFiles((l) => l.filter((_, j) => j !== i))} /></li>)}</ul> : null}
        <button type="submit" className="sr-only" tabIndex={-1}>Criar tarefa</button>
      </form>
    </Dialog>
  );
}

/** Mostra, no aviso de sempre, o que não foi gravado. */
function SaveNotices() {
  const toast = useToast();
  useEffect(() => ouvirAvisos(toast), [toast]);
  return null;
}

const ROLE_OF = { admin: "Administrador", gestor: "Gestor", membro: "Membro" } as const;
const ROLE_ORDER: Role[] = ["Administrador", "Gestor", "Membro", "Cliente"];
const FIRST_NEW_ID = 20_000_000;
const taskNumber = (t: Task) => Number(t.id.slice(2));

const safeDecode = (v: string) => { try { return decodeURIComponent(v); } catch { return v; } };

export function AppShell({ path, go, pagina }: { path: string; go: (path: string) => void; pagina?: React.ReactNode }) {
  useVersion();
  const external = EXTERNAL.find((x) => path === x.id || path.startsWith(x.id + "~"));
  const [rawId, rawParam = ""] = path.split("~");
  const current = screenById(rawId) ?? SCREENS[0];
  const param = paramDaTela(current.id, safeDecode(rawParam));
  const [theme, setTheme] = useState<Theme>("claro");
  const [role, setRoleState] = useState<Role>(() => (real() ? ROLE_OF[papelReal()] : "Administrador"));
  // Ver como outro papel só vale para baixo: ninguém enxerga mais do que o papel que tem.
  const setRole = (r: Role) => setRoleState(real() && ROLE_ORDER.indexOf(r) < ROLE_ORDER.indexOf(ROLE_OF[papelReal()]) ? ROLE_OF[papelReal()] : r);
  const [client, setClient] = useState("all");
  // "Página do cliente" e "Página de cada rede" pelo menu chegam sem dizer qual: abrem a escolhida (ou a primeira).
  const navigate = useCallback((id: string, p?: string) => {
    const alvo = p || (id === "pagina-do-cliente" ? (client !== "all" ? client : CLIENTS[0]?.id) : id === "rede" ? "Instagram" : undefined);
    go(alvo ? `${id}~${encodeURIComponent(alvo)}` : id);
  }, [go, client]);
  const [pins, setPins] = useState<string[]>(["performance"]);
  const [panel, setPanel] = useState(true);
  const [ready, setReady] = useState(false);
  const [module, setModule] = useState<ModuleId>(current.module);
  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState(false);
  const [help, setHelp] = useState(false);
  const [create, setCreate] = useState(false);
  const [createList, setCreateList] = useState<string>();
  const [emma, setEmma] = useState(false);
  const [tasks, setTasks] = useState<Task[]>(() => [...TASKS, ...SUBTASKS]);
  const [statuses, setStatuses] = useState<StatusDef[]>(DEFAULT_STATUSES);
  const [statusOpen, setStatusOpen] = useState<{ list?: string } | null>(null);
  const [taskId, setTaskId] = useState(() => (real() ? TASKS[0]?.id ?? "" : "T-103"));
  const [windowOpen, setWindowOpen] = useState(false);
  const [viewState, setViewState] = useState("normal");
  const nextId = useRef(real() ? FIRST_NEW_ID : 200);
  const tasksRef = useRef(tasks);
  useEffect(() => { tasksRef.current = tasks; }, [tasks]);
  const [spaces, setSpaces] = useState<Space[]>(SPACES);
  const [setups, setSetups] = useState<Record<string, ListSetup>>(() => (real() ? setupInicial() : initialSetup()));
  const [fields, setFields] = useState<CustomField[]>(EXAMPLE_FIELDS);
  const [values, setValues] = useState<Record<string, Record<string, string>>>(() => (real() ? valoresIniciais() : {}));
  const [listIn, setListIn] = useState<{ space: string; folder: string } | null>(null);
  const nextField = useRef(1);
  const chord = useRef(0);
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    setTheme(load<Theme>("tema", "claro"));
    setPins(load("fixados", ["performance"]));
    setPanel(load("painel", true));
    setReady(true);
  }, []);
  useEffect(() => { if (ready) { save("tema", theme); save("fixados", pins); save("painel", panel); } }, [ready, theme, pins, panel]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => { document.documentElement.dataset.theme = theme === "escuro" || (theme === "sistema" && media.matches) ? "dark" : "light"; };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);

  useEffect(() => { setModule(current.module); setViewState("normal"); setWindowOpen(false); main.current?.scrollTo(0, 0); if (!linkAberto()) document.title = `${external?.name ?? current.name} · Grupo SRV`; }, [path]); // eslint-disable-line react-hooks/exhaustive-deps

  // Na Página do cliente, a caixa seletora mostra o cliente do endereço.
  useEffect(() => { if (current.id === "pagina-do-cliente" && CLIENTS.some((c) => c.id === param)) setClient(param); }, [path]); // eslint-disable-line react-hooks/exhaustive-deps

  // Para o cartão "Recentes" do painel.
  useEffect(() => { if (current.id === "espaco" || current.id === "pasta" || current.id === "lista" || current.id === "tarefa") registrarRecente(current.id, current.id === "lista" ? param.split("|")[0] : param); }, [path]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleEmma = useCallback(() => setEmma((v) => !v), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setSearch((v) => !v); return; }
      if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable], dialog, [role=menu], [role=dialog]")) return;
      const key = e.key.toLowerCase();
      if (Date.now() - chord.current < 1200 && GO[key]) { chord.current = 0; e.preventDefault(); navigate(GO[key]); return; }
      chord.current = 0;
      if (key === "g") chord.current = Date.now();
      else if (key === "c") { e.preventDefault(); setCreateList(undefined); setCreate(true); }
      else if (key === "e") { e.preventDefault(); toggleEmma(); }
      else if (e.key === "[") setPanel((v) => !v);
      else if (e.key === "?") setHelp(true);
      else if (key === "d" && e.shiftKey) setTheme(document.documentElement.dataset.theme === "dark" ? "claro" : "escuro");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate, toggleEmma]);

  const patchTask = useCallback((id: string, pedido: Partial<Task>, note?: string) => {
    const patch = semStatusAlheio(id, pedido);
    gravarTarefa(id, patch, patch.title ?? tasksRef.current.find((t) => t.id === id)?.title ?? "");
    setTasks((list) => {
      const next = list.map((t) => (t.id === id ? { ...t, ...patch, history: note ? [...t.history, { who: ME, text: note, when: "agora" }] : t.history } : t));
      return real() && patch.client !== undefined ? espalharCliente(next, id, patch.client) : next;
    });
  }, []);
  // Depois de gravar um post, a tela mostra como ele ficou no banco.
  useEffect(() => ouvirPosts((id, post) => setTasks((list) => list.map((t) => (t.id === id ? { ...t, post } : t)))), []);
  const addTask = (t: Partial<Task> & { title: string }) => {
    const id = `T-${nextId.current++}`;
    const task: Task = { id, client: "", status: "pendente", priority: "normal", start: TODAY, due: "", owners: [ME], list: "Máquina de Conteúdo", department: "Social e conteúdo", tags: [], description: "", recurrence: "Não repete", seconds: 0, format: "Imagem", channel: "Instagram", comments: [], history: [{ who: ME, text: "criou a tarefa", when: "agora" }], attachments: [], ...t };
    if (real()) {
      const lists = spaces.flatMap((s) => s.folders.flatMap((f) => f.lists));
      if (!lists.includes(task.list)) task.list = lists[0] ?? "";
      Object.assign(task, { department: t.department ?? "", format: t.format ?? "", channel: t.channel ?? "" });
      gravarTarefaNova(task);
    }
    setTasks((list) => [task, ...list]);
    return id;
  };
  // Na edição real, o histórico completo e os arquivos chegam quando a tarefa é aberta.
  const shown = windowOpen ? taskId : current.id === "tarefa" ? param || taskId : "";
  useEffect(() => {
    if (shown) detalhar(shown, () => tasksRef.current.find((t) => t.id === shown)?.history.length ?? 1, (d, seen) => setTasks((list) => list.map((t) => (t.id === shown ? { ...t, history: [t.history[0], ...d.historico, ...t.history.slice(seen)], attachments: [...d.anexos, ...t.attachments] } : t))));
  }, [shown]);
  const openTask = (id: string) => {
    // Aviso que não é de tarefa leva para a tela dele.
    if (id.startsWith("ir:")) { const [tela, p] = id.slice(3).split("~"); navigate(tela, p); return; }
    setTaskId(id); setWindowOpen(true);
    registrarRecente("tarefa", id);
  };

  const state: AppState = {
    screen: current.id, param, navigate, theme, setTheme, role, setRole, client, pins,
    // Trocar o cliente na caixa seletora, dentro da Página do cliente, leva para a página dele.
    setClient: (id) => { setClient(id); if (current.id === "pagina-do-cliente" && id !== "all" && id !== param) navigate("pagina-do-cliente", id); },
    togglePin: (id) => setPins((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id])),
    openEmma: () => setEmma(true), openHelp: () => setHelp(true), openCreate: (list) => { setCreateList(typeof list === "string" ? list : undefined); setCreate(true); },
    tasks: tasks.filter((t) => !t.parent), allTasks: tasks, childrenOf: (id) => tasks.filter((t) => t.parent === id).sort((a, b) => (!real() || (taskNumber(a) >= FIRST_NEW_ID && taskNumber(b) >= FIRST_NEW_ID) ? a.id.localeCompare(b.id, "pt-BR", { numeric: true }) : Number(taskNumber(a) >= FIRST_NEW_ID) - Number(taskNumber(b) >= FIRST_NEW_ID))),
    patchTask, addTask, removeTasks: (ids) => { arquivarTarefas(ids); setTasks((l) => l.filter((t) => !ids.includes(t.id) && !ids.includes(t.parent ?? ""))); }, openTask, taskId,
    statuses, openStatuses: (list) => setStatusOpen({ list }),
    statusesOf: (list, statusId) => {
      const sets = [list ? setups[list]?.statuses : undefined, statuses, ...Object.values(setups).map((s) => s.statuses)].filter((x): x is StatusDef[] => !!x);
      return (statusId ? sets.find((set) => set.some((s) => s.id === statusId)) : sets[0]) ?? statuses;
    },
    setStatuses: (next) => {
      semLigacao("Mudança nos status");
      const gone = statuses.filter((s) => !next.some((n) => n.id === s.id));
      // Quem estava num status excluído volta para o anterior.
      gone.forEach((g) => { const before = statuses.slice(0, statuses.indexOf(g)).reverse().find((s) => next.some((n) => n.id === s.id)); setTasks((l) => l.map((t) => (t.status === g.id ? { ...t, status: before?.id ?? "pendente" } : t))); });
      setStatuses(next);
    },
    spaces, setSpaces: (next) => { gravarEspacos(spaces, next); setSpaces(next); }, newList: (space, folder) => setListIn({ space, folder }),
    setupOf: (list) => setups[list] ?? newSetup(),
    setSetup: (list, patch) => { gravarSetup(list, setups[list] ?? newSetup(), patch); setSetups((all) => ({ ...all, [list]: { ...(all[list] ?? newSetup()), ...patch } })); },
    favorites: Object.keys(setups).filter((l) => setups[l].favorite),
    fields, addField: (f) => { const field = { ...f, id: `c${nextField.current++}` }; campoNovo(field); setFields((all) => [...all, field]); return field; },
    updateField: (id, patch) => { gravarCampo(fields.find((f) => f.id === id), patch); setFields((all) => all.map((f) => (f.id === id ? { ...f, ...patch } : f))); },
    removeField: (id) => { arquivarCampo(id); setFields((all) => all.filter((f) => f.id !== id)); setSetups((all) => Object.fromEntries(Object.entries(all).map(([k, s]) => [k, { ...s, fields: s.fields.filter((x) => x !== id) }]))); },
    deleteField: async (id) => {
      if (!(await excluirCampoDeVez(id))) return false;
      setFields((all) => all.filter((f) => f.id !== id));
      setSetups((all) => Object.fromEntries(Object.entries(all).map(([k, s]) => [k, { ...s, fields: s.fields.filter((x) => x !== id) }])));
      setValues((all) => Object.fromEntries(Object.entries(all).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).filter(([campo]) => campo !== id))])));
      return true;
    },
    renameList: (from, to) => {
      gravarNomeLista(from, to);
      setSpaces((all) => all.map((s) => ({ ...s, folders: s.folders.map((f) => ({ ...f, lists: f.lists.map((l) => (l === from ? to : l)) })) })));
      setTasks((all) => all.map((t) => (t.list === from ? { ...t, list: to } : t)));
      setSetups((all) => Object.fromEntries(Object.entries({ [to]: newSetup(), ...all }).flatMap(([k, s]) => (k === from ? [[to, s]] : k === to && all[from] ? [] : [[k, s]]))));
    },
    values, setValue: (task, field, value) => { gravarValor(task, fields.find((f) => f.id === field), value); setValues((all) => ({ ...all, [task]: { ...all[task], [field]: value } })); },
    duplicateField: (list, fieldId) => {
      const from = fields.find((f) => f.id === fieldId);
      if (!from) return;
      const names = new Set(fields.map((f) => f.name));
      let name = `${from.name} (cópia)`;
      for (let i = 2; names.has(name); i++) name = `${from.name} (cópia ${i})`;
      const field = { ...from, id: `c${nextField.current++}`, name, options: [...from.options], aparencia: from.aparencia ?? aparenciaDe(chaveDoCampo(from.id)) };
      campoNovo(field);
      setFields((all) => [...all, field]);
      const before = setups[list] ?? newSetup(), patch = { fields: [...before.fields, field.id] };
      gravarSetup(list, before, patch);
      setSetups((all) => ({ ...all, [list]: { ...(all[list] ?? newSetup()), ...patch } }));
      // O campo ainda não está no estado: os valores são gravados com ele direto.
      const copies = tasks.filter((t) => t.list === list && values[t.id]?.[fieldId]).map((t) => [t.id, values[t.id][fieldId]] as const);
      copies.forEach(([id, v]) => gravarValor(id, field, v));
      setValues((all) => copies.reduce((acc, [id, v]) => ({ ...acc, [id]: { ...acc[id], [field.id]: v } }), all));
    },
    removeTag: (name, affects) => setTasks((all) => all.map((t) => (t.tags.includes(name) && affects(t.list) ? { ...t, tags: t.tags.filter((x) => x !== name) } : t))),
    renameTag: (list, from, to) => setTasks((all) => all.map((t) => (t.tags.includes(from) ? { ...t, tags: t.tags.map((x) => (x === from ? to : x)) } : t))),
  };

  const pickModule = (m: ModuleId) => { setModule(m); setPanel(true); };
  const View = VIEWS[current.id];
  const empty = EMPTY_TEXT[current.id] ?? "Ainda não há nada nesta tela.";
  const body = role === "Cliente" ? <NoPermission text="Contas de cliente acessam só o portal do cliente." action={<span className="flex flex-wrap justify-center gap-2"><Button variant="primary" onClick={() => navigate("portal")}>Abrir o portal</Button><Button onClick={() => setRole("Administrador")}>Voltar a ver como administrador</Button></span>} />
    : (current.adminOnly && role !== "Administrador") || viewState === "permissao" ? <NoPermission text={current.adminOnly ? "Financeiro é visível só para administradores." : undefined} />
      : viewState === "carregando" ? <div className="max-w-4xl rounded-xl border border-line bg-surface"><LoadingRows rows={8} /></div>
        : viewState === "erro" ? <ErrorState onRetry={() => setViewState("normal")} />
          : viewState === "vazio" ? <div className="max-w-4xl rounded-xl border border-line bg-surface"><EmptyState icon={current.icon} title="Ainda não há nada aqui" text={empty} /></div>
            : role === "Membro" && SETTINGS.includes(current.id) ? (
              <div className="flex flex-col gap-3">
                <p role="note" className="rounded-lg bg-warn-bg px-3 py-2 text-warn">Como membro, você só pode consultar esta tela. Gestores e administradores podem alterar.</p>
                <fieldset disabled className="min-w-0 [&_button]:disabled:opacity-55"><View key={`${current.id}~${param}`} /></fieldset>
              </div>
            ) : pagina ? (
              <div className="tela-antiga" key={`${current.id}~${param}`}>
                {["performance", "insights", "documentos", "anuncios", "google-meu-negocio"].includes(current.id) ? <Suspense><ClienteNoEndereco key={current.id} client={client} setClient={setClient} paginaEscolhe={current.id !== "documentos"} /></Suspense> : null}
                {pagina}
              </div>
            ) : <View key={`${current.id}~${param}`} />;

  if (external) {
    const Ext = external.view;
    return (
      <AppContext.Provider value={state}>
        <ToastProvider><SaveNotices /><Ext key={path} param={param} /></ToastProvider>
      </AppContext.Provider>
    );
  }

  return (
    <AppContext.Provider value={state}>
      <ToastProvider>
        <SaveNotices />
        <a href="#conteudo" onClick={(e) => { e.preventDefault(); main.current?.focus(); }} className="sr-only z-50 rounded-lg bg-action px-3 py-2 text-white focus:not-sr-only focus:fixed focus:left-16 focus:top-2">Pular para o conteúdo</a>
        <div className="flex h-dvh flex-col overflow-hidden">
          <div className="flex min-h-0 flex-1">
            <div className="no-print flex shrink-0 flex-col border-r border-line bg-surface max-md:hidden">
              <Workspace compact={!panel} />
              <div className="flex min-h-0 flex-1">
                <Rail active={module} screen={current.id} onInsights={() => navigate("insights")} onGo={navigate} onPick={(m) => { pickModule(m); if (m === "dia") navigate("home"); }} onEmma={toggleEmma} onHelp={() => setHelp(true)} onMore={() => setSearch(true)} />
                {panel ? <div className="w-[17rem] min-w-0 border-l border-line"><ModulePanel module={module} /></div> : null}
              </div>
            </div>
            <div className="flex min-w-0 flex-1 flex-col">
              <Topbar onMenu={() => setDrawer(true)} onSearch={() => setSearch(true)} onEmma={toggleEmma} emmaOpen={emma} />
              <div className="flex min-h-0 flex-1">
                <main ref={main} id="conteudo" tabIndex={-1} className="min-w-0 flex-1 overflow-y-auto focus-visible:-outline-offset-2">
                  <div className="flex items-center gap-2 px-3 pt-3 md:px-5">
                    <IconButton icon={panel ? PanelLeftClose : PanelLeftOpen} label={panel ? "Ocultar painel lateral" : "Mostrar painel lateral"} onClick={() => setPanel(!panel)} className="-ml-1 max-md:hidden" />
                    {current.id === "entrada" ? null : <h1 className={current.id === "lista" ? "sr-only" : "min-w-0 flex-1 text-xl font-semibold leading-tight"}>{current.name}</h1>}
                    {real() ? null : <label className="no-print ml-auto flex shrink-0 items-center gap-1.5 text-xs text-faint"><span className="max-sm:sr-only">Estado da tela (demonstração)</span>
                      <select value={viewState} onChange={(e) => setViewState(e.target.value)} className="h-7 rounded-md border border-line bg-surface px-1 text-muted max-md:h-9">
                        <option value="normal">Normal</option><option value="carregando">Carregando</option><option value="vazio">Vazio</option><option value="erro">Erro</option><option value="permissao">Sem permissão</option>
                      </select>
                    </label>}
                  </div>
                  <div className={current.id === "entrada" ? "flex min-h-[calc(100%-2.5rem)] flex-col px-3 pt-1 md:px-5" : "p-3 md:px-5"}>
                    {body}
                  </div>
                </main>
                {emma ? <Emma onClose={() => setEmma(false)} /> : null}
              </div>
            </div>
          </div>
          <BottomBar active={module} screen={current.id} onInsights={() => navigate("insights")} onPick={(m) => { setModule(m); setDrawer(true); }} />
        </div>

        <Dialog open={drawer} onClose={() => setDrawer(false)} title="Menu" variant="left">
          <div className="-m-4"><ModulePanel module={module} onGo={() => setDrawer(false)} /></div>
        </Dialog>
        {/* Com o banco, só a janela que grava; o desenho novo fica para a demonstração. */}
        {!real() ? <StatusConfig open={!!statusOpen} list={statusOpen?.list} onClose={() => setStatusOpen(null)} />
          : statusOpen?.list && idDaLista(statusOpen.list) ? <StatusDaLista listaId={idDaLista(statusOpen.list)!} onClose={() => setStatusOpen(null)} />
            : <Dialog open={!!statusOpen} onClose={() => setStatusOpen(null)} title="Status das tarefas"><p className="text-muted">Recarregue a página para mudar os status desta lista.</p></Dialog>}
        <NewListDialog target={listIn} onClose={() => setListIn(null)} />
        <CommandPalette open={search} onClose={() => setSearch(false)} />
        <CreateTask open={create} onClose={() => setCreate(false)} client={client} onCreate={addTask} lists={spaces.flatMap((s) => s.folders.flatMap((f) => f.lists))} statusesOf={state.statusesOf} app={state} initialList={createList} />
        <Dialog open={windowOpen} onClose={() => setWindowOpen(false)} title="Tarefa" variant="task"><TaskWindow id={taskId} /></Dialog>
        <Dialog open={help} onClose={() => setHelp(false)} title="Atalhos de teclado">
          <dl className="flex flex-col divide-y divide-line">
            {SHORTCUTS.map(([keys, name]) => (
              <div key={name} className="flex items-center gap-3 py-1.5"><dt className="min-w-0 flex-1">{name}</dt><dd className="flex gap-1">{keys.map((k) => <Kbd key={k}>{k}</Kbd>)}</dd></div>
            ))}
          </dl>
        </Dialog>
      </ToastProvider>
    </AppContext.Provider>
  );
}
