"use client";

/**
 * O cérebro da Emma.
 *
 * `askEmma` é o único ponto que fala com o modelo de IA. Na prévia publicada no Claude ele usa o
 * próprio Claude (`window.claude`). Em produção, troque `engine()` por uma chamada à sua API e
 * mantenha as mesmas ferramentas (`tools`). Sem nenhum modelo, responde no modo simples (`local`).
 *
 * A Emma nunca altera nada sozinha: as ferramentas só preparam ações, que a pessoa confirma.
 */
import type { AppState } from "@/components/shell/app-context";
import { addDays, CLIENTS, clientOf, dm, PEOPLE, TODAY, type PriorityId, type Task } from "@/lib/example";
import { defaultTheme, seedForms, TEMPLATES, uid, type FormDoc } from "@/lib/forms";
import { real } from "@/lib/dados-reais";
import { ME } from "@/lib/profile";
import { touch, update } from "@/lib/store";
import { CHAT_SEED } from "@/screens/dia";
import { DOCS } from "@/screens/gestao";

export type ActionKind = "tarefa" | "concluir" | "excluir" | "mensagem" | "lista" | "canal" | "espaco" | "documento" | "planilha" | "formulario" | "painel" | "servidor";
export interface ActionData {
  title?: string; list?: string; client?: string; priority?: PriorityId; due?: string; owner?: string; description?: string; subtasks?: string[];
  task?: string; channel?: string; text?: string; space?: string; folder?: string; rows?: string[][];
  /** Ação proposta pela IA do servidor: nome da ferramenta e argumentos já validados lá. */
  tool?: string; args?: Record<string, unknown>;
}
export interface Action { id: string; kind: ActionKind; data: ActionData; state: "" | "gravando" | "feito" | "erro" | "cancelado"; open?: [string, string?]; result?: string }
export interface Source { url: string; title: string }
export interface Reply { text: string; actions: Action[]; note?: string; sources?: Source[]; thinking?: string[] }

export const ACTION_NAME: Record<ActionKind, string> = {
  tarefa: "Criar tarefa", concluir: "Concluir tarefa", excluir: "Excluir tarefa", mensagem: "Enviar mensagem", lista: "Criar lista", canal: "Adicionar canal",
  espaco: "Criar espaço", documento: "Criar documento", planilha: "Criar planilha", formulario: "Criar formulário", painel: "Criar painel", servidor: "Gravar na plataforma",
};

const act = (kind: ActionKind, data: ActionData): Action => ({ id: uid("a"), kind, data, state: "" });
export const listsOf = (app: AppState) => app.spaces.flatMap((s) => s.folders.flatMap((f) => f.lists));
const defaultList = (app: AppState) => (listsOf(app).includes("Máquina de Conteúdo") ? "Máquina de Conteúdo" : listsOf(app)[0] ?? "");
const pickList = (app: AppState, name?: string) => listsOf(app).find((l) => l.toLowerCase() === (name ?? "").trim().toLowerCase()) ?? defaultList(app);
const pickClient = (app: AppState, name?: string) => {
  const q = plain(name ?? "");
  const found = q ? CLIENTS.find((c) => c.id === q || plain(c.name) === q || plain(c.name).includes(q)) : undefined;
  return found?.id ?? (app.client === "all" ? "" : app.client);
};
const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function describe(a: Action): string {
  const d = a.data, client = clientOf(d.client ?? "")?.name;
  const parts = {
    tarefa: [d.title, d.list && `lista ${d.list}`, client, d.due && `vence ${dm(d.due)}`, d.owner, d.priority && d.priority !== "normal" && `prioridade ${d.priority}`, d.subtasks?.length && `${d.subtasks.length} subtarefas`],
    concluir: [d.title], excluir: [d.title], mensagem: [`#${d.channel}`, d.text], lista: [d.title, `${d.space} / ${d.folder}`], canal: [d.list], espaco: [d.title],
    documento: [d.title, client], planilha: [d.list, d.rows?.length && `${d.rows.length} linhas`], formulario: [d.title, client, d.list && `respostas em ${d.list}`], painel: [d.list], servidor: [d.title],
  }[a.kind];
  return parts.filter(Boolean).join(" · ");
}

/** Faz o que a pessoa confirmou e diz onde abrir o resultado. */
export function runAction(app: AppState, a: Action): [string, string?] {
  const d = a.data;
  if (a.kind === "servidor") return ["entrada"];
  if (a.kind === "tarefa") {
    const base = { list: d.list!, client: d.client ?? "", due: d.due ?? "", priority: d.priority ?? "normal", owners: [d.owner || ME] };
    const id = app.addTask({ ...base, title: d.title!, description: d.description ?? "" });
    d.subtasks?.forEach((title) => app.addTask({ ...base, title, parent: id }));
    return ["tarefa", id];
  }
  if (a.kind === "concluir") { app.patchTask(d.task!, { status: "publicado" }, "concluiu pela Emma"); return ["tarefa", d.task]; }
  if (a.kind === "excluir") { app.removeTasks([d.task!]); return ["lista", d.list]; }
  if (a.kind === "mensagem") {
    update<typeof CHAT_SEED>("chat", CHAT_SEED, (all) => ({ ...all, [d.channel!]: [...(all[d.channel!] ?? []), { id: Date.now(), who: ME, text: d.text!, when: "agora", replies: [] }] }));
    return ["chat"];
  }
  if (a.kind === "lista") {
    const has = app.spaces.some((s) => s.name === d.space);
    const spaces = has ? app.spaces : [...app.spaces, { name: d.space!, folders: [] }];
    app.setSpaces(spaces.map((s) => (s.name !== d.space ? s : {
      ...s, folders: s.folders.some((f) => f.name === d.folder) ? s.folders.map((f) => (f.name === d.folder ? { ...f, lists: [...f.lists, d.title!] } : f)) : [...s.folders, { name: d.folder!, lists: [d.title!] }],
    })));
    return ["lista", d.title];
  }
  if (a.kind === "canal") { app.setSetup(d.list!, { channel: true }); return ["lista", d.list]; }
  if (a.kind === "espaco") { app.setSpaces([...app.spaces, { name: d.title!, folders: [] }]); return ["espaco", d.title]; }
  if (a.kind === "documento") {
    const id = `d${Date.now()}`;
    const html = (d.text ?? "").split(/\n+/).filter(Boolean).map((l) => (l.startsWith("# ") ? `<h2>${escapeHtml(l.slice(2))}</h2>` : `<p>${escapeHtml(l)}</p>`)).join("") || "<p></p>";
    DOCS.unshift({ id, title: d.title!, client: d.client ?? "", updated: TODAY, lists: d.list ? [d.list] : [], pages: [{ id: "a", title: "Página 1", html }] });
    touch();
    return ["editor-de-documento", id];
  }
  if (a.kind === "planilha" || a.kind === "painel") {
    const view = a.kind === "planilha" ? "planilha" : "painel";
    const views = app.setupOf(d.list!).views;
    if (a.kind === "planilha" && d.rows?.length) {
      const width = Math.min(26, Math.max(4, ...d.rows.map((r) => r.length)));
      update<string[][]>(`planilha:${d.list}`, [], () => [...d.rows!, [], []].map((r) => Array.from({ length: width }, (_, i) => String(r[i] ?? ""))));
    }
    app.setSetup(d.list!, { views: views.includes(view) ? views : [...views, view] });
    return ["lista", `${d.list}|${view}`];
  }
  const id = uid("form");
  const form: FormDoc = { id, name: d.title!, client: d.client ?? "", status: "Rascunho", updated: TODAY, steps: TEMPLATES[0].make(), theme: defaultTheme(clientOf(d.client ?? "")?.color), thanks: "Recebemos suas respostas. Vamos falar com você em breve.", pixel: "", gtag: "", utm: true, bio: false, bioLabel: d.title!, lead: { task: true, list: d.list!, owner: ME }, base: 0 };
  update<FormDoc[]>("formularios", seedForms, (all) => [form, ...all]);
  return ["formularios", id];
}

/* ---------- O que a Emma sabe ---------- */

function plain(s: string) { return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
const line = (t: Task) => `${t.id} | ${t.title} | ${clientOf(t.client)?.name ?? "-"} | ${t.list} | ${t.status} | ${t.due || "sem data"} | ${t.owners.join(", ")}`;

export function context(app: AppState): string {
  const open = app.tasks.filter((t) => t.status !== "publicado" && (app.client === "all" || t.client === app.client));
  return [
    "Você é a Emma, assistente de IA da plataforma Grupo SRV, de uma agência de marketing. Responda em português do Brasil, de forma curta e direta, em texto simples (sem markdown; para listas use “• ”).",
    `Hoje é ${TODAY}. Quem fala com você é ${ME}. Os dados são fictícios, de demonstração.`,
    "Para criar, enviar, concluir ou excluir algo, use as ferramentas. Elas só preparam a ação: a pessoa confirma num botão. Nunca diga que já foi feito.",
    `Listas: ${listsOf(app).join("; ")}`,
    `Espaços e pastas: ${app.spaces.map((s) => `${s.name} (${s.folders.map((f) => f.name).join(", ") || "sem pastas"})`).join("; ")}`,
    `Clientes: ${CLIENTS.map((c) => c.name).join("; ")}${app.client === "all" ? "" : `. Cliente selecionado na plataforma: ${clientOf(app.client)?.name}`}`,
    `Pessoas: ${PEOPLE.join("; ")}`,
    "Canais do chat: geral, conteudo, trafego, comercial",
    `Documentos: ${DOCS.map((d) => d.title).join("; ")}`,
    `Tarefas abertas (id | título | cliente | lista | status | vencimento | responsável):\n${open.slice(0, 60).map(line).join("\n")}`,
  ].join("\n");
}

interface Tool { name: string; description: string; inputSchema: { type: "object"; properties: Record<string, unknown>; required?: string[] }; execute: (i: Record<string, unknown>) => unknown }
const str = (description: string) => ({ type: "string", description });
const list = (description: string) => ({ type: "array", items: { type: "string" }, description });
const PREPARED = "Preparado. A pessoa precisa tocar em Confirmar para valer; não diga que já foi feito.";

export function tools(app: AppState, add: (a: Action) => void): Tool[] {
  const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const arr = (v: unknown) => (Array.isArray(v) ? v.map(String).filter(Boolean).slice(0, 30) : []);
  const make = (name: string, description: string, properties: Record<string, unknown>, required: string[], run: (i: Record<string, unknown>) => Action): Tool =>
    ({ name, description, inputSchema: { type: "object", properties, required }, execute: (i) => { add(run(i)); return PREPARED; } });
  const taskById = (id: unknown) => { const t = app.allTasks.find((x) => x.id === s(id)); if (!t) throw new Error("Tarefa não encontrada. Use o id da lista de tarefas."); return t; };
  return [
    make("criar_tarefa", "Prepara uma tarefa nova, com subtarefas se fizer sentido.",
      { titulo: str("Título"), lista: str("Nome de uma lista existente"), cliente: str("Nome do cliente"), prioridade: { type: "string", enum: ["urgente", "alta", "normal", "baixa"] }, vencimento: str("AAAA-MM-DD"), responsavel: str("Nome da pessoa"), descricao: str("Descrição"), subtarefas: list("Títulos das subtarefas") }, ["titulo"],
      (i) => act("tarefa", { title: s(i.titulo) || "Nova tarefa", list: pickList(app, s(i.lista)), client: pickClient(app, s(i.cliente)), priority: (["urgente", "alta", "baixa"].includes(s(i.prioridade)) ? s(i.prioridade) : "normal") as PriorityId, due: /^\d{4}-\d\d-\d\d$/.test(s(i.vencimento)) ? s(i.vencimento) : "", owner: (s(i.responsavel) ? PEOPLE.find((p) => plain(p).startsWith(plain(s(i.responsavel)))) : undefined) ?? ME, description: s(i.descricao), subtasks: arr(i.subtarefas) })),
    make("concluir_tarefa", "Prepara a conclusão de uma tarefa.", { id: str("Id da tarefa, como T-101") }, ["id"], (i) => { const t = taskById(i.id); return act("concluir", { task: t.id, title: t.title }); }),
    make("excluir_tarefa", "Prepara a exclusão de uma tarefa. Só use quando a pessoa pedir claramente.", { id: str("Id da tarefa") }, ["id"], (i) => { const t = taskById(i.id); return act("excluir", { task: t.id, title: t.title, list: t.list }); }),
    make("enviar_mensagem", "Prepara uma mensagem num canal do chat.", { canal: { type: "string", enum: ["geral", "conteudo", "trafego", "comercial"] }, texto: str("Mensagem") }, ["canal", "texto"], (i) => act("mensagem", { channel: ["geral", "conteudo", "trafego", "comercial"].includes(s(i.canal)) ? s(i.canal) : "geral", text: s(i.texto) })),
    make("criar_lista", "Prepara uma lista nova num espaço e pasta.", { nome: str("Nome"), espaco: str("Espaço"), pasta: str("Pasta") }, ["nome"],
      (i) => { if (listsOf(app).some((l) => l.toLowerCase() === s(i.nome).toLowerCase())) throw new Error("Já existe uma lista com esse nome."); const space = app.spaces.find((x) => plain(x.name) === plain(s(i.espaco))) ?? app.spaces.find((x) => x.folders.length) ?? app.spaces[0]; return act("lista", { title: s(i.nome), space: space?.name ?? "Marketing", folder: s(i.pasta) || space?.folders[0]?.name || "Planejamentos" }); }),
    make("ativar_canal", "Prepara um canal de conversa dentro de uma lista.", { lista: str("Lista") }, ["lista"], (i) => act("canal", { list: pickList(app, s(i.lista)) })),
    make("criar_espaco", "Prepara um espaço novo.", { nome: str("Nome") }, ["nome"], (i) => act("espaco", { title: s(i.nome) })),
    make("criar_documento", "Prepara um documento com o texto que você escrever.", { titulo: str("Título"), texto: str("Conteúdo completo; um parágrafo por linha; subtítulos começam com “# ”"), cliente: str("Cliente") }, ["titulo", "texto"], (i) => act("documento", { title: s(i.titulo), text: s(i.texto), client: pickClient(app, s(i.cliente)) })),
    make("criar_planilha", "Prepara uma planilha numa lista. Fórmulas começam com = (SOMA, MÉDIA, células como B2).", { lista: str("Lista"), linhas: { type: "array", items: { type: "array", items: { type: "string" } }, description: "Linhas de células; a primeira é o cabeçalho" } }, ["linhas"],
      (i) => act("planilha", { list: pickList(app, s(i.lista)), rows: (Array.isArray(i.linhas) ? i.linhas : []).slice(0, 60).map((r) => (Array.isArray(r) ? r.slice(0, 26).map(String) : [String(r)])) })),
    make("criar_formulario", "Prepara um formulário cujas respostas viram tarefas numa lista.", { nome: str("Nome"), cliente: str("Cliente"), lista: str("Lista que recebe as respostas") }, ["nome"], (i) => act("formulario", { title: s(i.nome), client: pickClient(app, s(i.cliente)), list: pickList(app, s(i.lista)) })),
    make("criar_painel", "Prepara a visualização de painel (gráficos) numa lista.", { lista: str("Lista") }, [], (i) => act("painel", { list: pickList(app, s(i.lista)) })),
  ];
}

/* ---------- Modo simples, sem modelo de IA ---------- */

const WEEK = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];
/** Entende data, prioridade, cliente e pessoa escritos na frase, e devolve o que sobrar como título. */
export function parseTask(app: AppState, text: string): ActionData {
  let rest = ` ${text.trim()} `;
  const take = (re: RegExp) => { const m = re.exec(plain(rest)); if (!m) return null; rest = rest.slice(0, m.index) + " " + rest.slice(m.index + m[0].length); return m; };
  let due = "";
  const dated = take(/\s(?:para |ate |no dia |dia )?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?(?=[\s,.])/);
  if (dated) {
    const [dia, mes] = [dated[1].padStart(2, "0"), dated[2].padStart(2, "0")];
    const ano = Number(TODAY.slice(0, 4));
    // Sem ano, vale a próxima vez que essa data chega.
    due = dated[3] ? `${dated[3]}-${mes}-${dia}` : `${`${ano}-${mes}-${dia}` < TODAY ? ano + 1 : ano}-${mes}-${dia}`;
  }
  else if (take(/\s(?:para |ate )?hoje(?=[\s,.])/)) due = TODAY;
  else if (take(/\s(?:para |ate )?amanha(?=[\s,.])/)) due = addDays(TODAY, 1);
  else {
    const day = take(/\s(?:para |ate |na |no )?(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:-feira)?(?=[\s,.])/);
    if (day) due = addDays(TODAY, ((WEEK.indexOf(day[1]) - new Date(`${TODAY}T12:00:00`).getDay() + 7) % 7) || 7);
  }
  const priority = (take(/\s(?:com )?(?:prioridade )?(urgente|alta|baixa)(?=[\s,.])/)?.[1] ?? "normal") as PriorityId;
  let client = app.client === "all" ? "" : app.client;
  for (const c of CLIENTS) if (take(new RegExp(`\\s(?:(?:para|do|da) (?:o |a )?(?:cliente )?)?${plain(c.name)}(?=[\\s,.])`))) { client = c.id; break; }
  let owner = ME;
  for (const p of PEOPLE) if (take(new RegExp(`\\s(?:para|com) (?:o |a )?${plain(p.split(" ")[0])}(?: exemplo)?(?=[\\s,.])`))) { owner = p; break; }
  const title = rest.replace(/\s+/g, " ").trim().replace(/^[:,\-\s]+|[,.\s]+$/g, "");
  return { title: title ? title[0].toUpperCase() + title.slice(1) : "Nova tarefa", due, priority, client, owner, list: defaultList(app), subtasks: [] };
}

export function local(app: AppState, q: string): Reply {
  const open = app.tasks.filter((t) => t.status !== "publicado" && (app.client === "all" || t.client === app.client));
  const p = plain(q.trim());
  const rest = (re: RegExp) => q.trim().slice(re.exec(p)?.[0].length ?? 0).replace(/^[:\s-]+/, "").trim();
  const one = (kind: ActionKind, data: ActionData, text = "Preparei. Confira e confirme:"): Reply => ({ text, actions: [act(kind, data)] });
  const listing = (rows: Task[], head: string, none: string): Reply => ({ text: rows.length ? `${head}\n${rows.slice(0, 12).map((t) => `• ${t.title}${t.due ? ` (${dm(t.due)})` : ""}`).join("\n")}` : none, actions: [] });
  const make = /^(?:por favor,? )?(?:crie|criar|cria|adicione|adicionar|abra|nova|novo)(?: uma?| o| a)?(?: nov[oa])? (tarefa|lista|espaco|canal|documento|planilha|formulario|painel)(?: (?:chamad[oa]|de nome|sobre|para|de|do|da|na|no|em))?\s*/;
  const what = make.exec(p)?.[1];
  if (what) {
    const name = rest(make);
    const title = name ? name[0].toUpperCase() + name.slice(1) : "";
    const inList = listsOf(app).find((l) => p.includes(plain(l)));
    if (what === "tarefa") return one("tarefa", parseTask(app, name));
    if (what === "lista") { const space = app.spaces.find((s) => s.folders.length) ?? app.spaces[0]; return one("lista", { title: title || "Nova lista", space: space.name, folder: space.folders[0]?.name ?? "Planejamentos" }); }
    if (what === "espaco") return one("espaco", { title: title || "Novo espaço" });
    if (what === "canal") return one("canal", { list: inList ?? defaultList(app) });
    if (what === "planilha") return one("planilha", { list: inList ?? defaultList(app) });
    if (what === "painel") return one("painel", { list: inList ?? defaultList(app) });
    if (what === "documento") return one("documento", { title: title || "Documento sem título", client: pickClient(app), text: "" });
    return one("formulario", { title: title || "Novo formulário", client: pickClient(app), list: inList ?? defaultList(app) });
  }
  const msg = /^(?:envie|mande|enviar|mandar)(?: uma)? mensagem(?: (?:no|para o|ao|em))?(?: canal)?\s*#?(geral|conteudo|trafego|comercial)?\s*:?\s*/;
  if (msg.test(p)) { const channel = msg.exec(p)![1] ?? "geral", text = rest(msg); return text ? one("mensagem", { channel, text }) : { text: "O que você quer dizer? Exemplo: “envie mensagem no geral: reunião às 10h”.", actions: [] }; }
  const verb = /^(conclua|concluir|exclua|excluir|apague)(?: a)?(?: tarefa)?\s*/;
  if (verb.test(p)) {
    const term = plain(rest(verb));
    const t = open.find((x) => term && plain(x.title).includes(term));
    if (!t) return { text: "Não achei essa tarefa. Escreva parte do título.", actions: [] };
    return /^conclu/.test(p) ? one("concluir", { task: t.id, title: t.title }, "Confirme antes de concluir:") : one("excluir", { task: t.id, title: t.title, list: t.list }, "Confirme antes de excluir:");
  }
  if (/atrasad/.test(p)) return listing(open.filter((t) => t.due && t.due < TODAY), "Estão atrasadas:", "Nada atrasado.");
  if (/vence|para hoje|de hoje/.test(p)) return listing(open.filter((t) => t.due && t.due <= TODAY), "Vencem hoje ou estão atrasadas:", "Nada vence hoje.");
  const client = CLIENTS.find((c) => p.includes(plain(c.name)));
  if (client) return listing(open.filter((t) => t.client === client.id), `Tarefas abertas de ${client.name}:`, `${client.name} não tem tarefas abertas.`);
  if (/resumo|como (esta|estamos)|meu dia/.test(p)) return { text: `Você tem ${open.length} tarefas abertas: ${open.filter((t) => t.due === TODAY).length} vencem hoje, ${open.filter((t) => t.due && t.due < TODAY).length} atrasadas e ${open.filter((t) => t.status === "aprovacao").length} em aprovação.`, actions: [] };
  if (/legenda/.test(p)) return { text: "Uma opção (texto de exemplo):\nSeu fim de semana começa com pão quentinho. Passa aqui e leva o seu. 🥖", actions: [] };
  const words = p.split(/\W+/).filter((w) => w.length > 3);
  const hits = app.tasks.filter((t) => words.some((w) => plain(t.title).includes(w)));
  if (hits.length) return listing(hits, "Achei estas tarefas:", "");
  return { text: "No modo simples eu entendo pedidos como “crie uma tarefa…”, “o que vence hoje?”, “resumo” e “crie um documento…”.", actions: [] };
}

/* ---------- Ligação com o modelo ---------- */

interface Sample {
  (input: { role: "user" | "assistant"; content: string }[] | string, options?: Record<string, unknown>): Promise<{ text: string; sources?: Source[] }>;
  json: <T>(input: string, options?: Record<string, unknown>) => Promise<T>;
}
let ready: Promise<Sample | null> | null = null;
/** O modelo disponível, ou null. Troque esta função para ligar a sua própria API. */
export function engine(): Promise<Sample | null> {
  const claude = typeof window === "undefined" ? undefined : (window as unknown as { claude?: { use: (n: string) => Promise<unknown> } }).claude;
  ready ??= claude?.use ? Promise.race([claude.use("sample") as Promise<Sample | null>, new Promise<null>((done) => window.setTimeout(() => done(null), 12000))]).catch(() => null) : Promise.resolve(null);
  return ready;
}

export interface AskOptions { agent?: string; web?: boolean; deep?: boolean; attachments?: string[]; signal?: AbortSignal; onText?: (text: string) => void }

export async function askEmma(app: AppState, history: { from: "eu" | "emma"; text: string }[], o: AskOptions = {}): Promise<Reply> {
  const reply = await answer(app, history, o);
  if (!o.deep || real()) return reply;
  // “Pensar” mostra o que foi consultado para responder.
  const open = app.tasks.filter((t) => t.status !== "publicado" && (app.client === "all" || t.client === app.client));
  return { ...reply, thinking: [
    "Li o pedido e o histórico desta conversa.",
    `Consultei ${open.length} tarefas abertas${app.client === "all" ? " de todos os clientes" : " do cliente selecionado"}.`,
    o.web ? "Pesquisei na web." : "Conferi clientes, listas e pessoas da agência.",
    reply.actions.length ? "Preparei o que você pediu para você confirmar." : "Montei a resposta.",
  ] };
}

interface RespostaDoServidor { resposta?: string; erro?: string; propostas?: { id: string; nome: string; argumentos: Record<string, unknown>; resumo: string }[] }

async function askServer(history: { from: "eu" | "emma"; text: string }[], o: AskOptions): Promise<Reply> {
  const say = (text: string): Reply => ({ text, actions: [] });
  const ignored = [o.web && "A pesquisa na web ainda não está ligada.", o.attachments?.length && "Os arquivos anexados ainda não são lidos."].filter(Boolean).join(" ") || undefined;
  const turns = history.filter((m) => m.text).slice(-12).map((m) => ({ role: m.from === "eu" ? "user" : "assistant", content: m.text }));
  const last = turns[turns.length - 1];
  if (o.agent && last) last.content = `(Atue como o agente: ${o.agent})\n${last.content}`;
  try {
    const r = await fetch("/api/ia", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mensagens: turns, caminho: window.location.pathname, pensar: o.deep }), signal: o.signal });
    if (r.status === 403) return say("Por enquanto a Emma está liberada só para administradores.");
    const d = (await r.json()) as RespostaDoServidor;
    if (!r.ok || d.erro) return say(d.erro ?? "Não consegui responder agora. Tente de novo em instantes.");
    const actions = (d.propostas ?? []).map((p) => act("servidor", { title: p.resumo, tool: p.nome, args: p.argumentos }));
    return { text: d.resposta || (actions.length ? "Confira e confirme:" : "Não encontrei nada para responder."), actions, note: ignored };
  } catch (e) {
    return say((e as Error).name === "AbortError" ? "Parei." : "Não consegui falar com a IA agora. Confira a internet e tente de novo.");
  }
}

/** Grava o que a pessoa confirmou numa proposta da IA do servidor. */
export async function runServerAction(a: Action): Promise<{ ok: boolean; text: string }> {
  try {
    const r = await fetch("/api/ia/executar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nome: a.data.tool, argumentos: a.data.args }) });
    const d = (await r.json()) as { ok?: boolean; resumo?: string; erro?: string };
    return d.ok ? { ok: true, text: d.resumo ?? "Gravado." } : { ok: false, text: d.erro ?? "Não foi gravado." };
  } catch {
    return { ok: false, text: "Não deu para confirmar se foi gravado. Atualize a tela antes de tentar de novo." };
  }
}

async function answer(app: AppState, history: { from: "eu" | "emma"; text: string }[], o: AskOptions): Promise<Reply> {
  if (real()) return askServer(history, o);
  const question = history[history.length - 1]?.text ?? "";
  const sample = await engine();
  const simple = (note?: string): Reply => ({ ...local(app, question), note });
  if (!sample) return simple("Modo simples: a IA não está disponível aqui.");
  const actions: Action[] = [];
  const rules = o.web
    ? "Você é a Emma, assistente de uma agência de marketing. Responda em português do Brasil, curto, em texto simples."
    : context(app);
  const extra = [o.agent && `Você está atuando como o agente: ${o.agent}`, o.attachments?.length && `A pessoa anexou estes arquivos (só os nomes estão disponíveis): ${o.attachments.join(", ")}`].filter(Boolean).join("\n");
  const turns = [{ role: "user" as const, content: `${rules}\n${extra}` }, ...history.slice(-10).filter((m) => m.text).map((m) => ({ role: m.from === "eu" ? ("user" as const) : ("assistant" as const), content: m.text }))];
  try {
    const res = await sample(turns, {
      cache: false, signal: o.signal, modelTier: o.deep ? "complex" : "default",
      onText: ({ text }: { text: string }) => o.onText?.(text),
      ...(o.web ? { webSearch: true } : { tools: tools(app, (a) => actions.push(a)) }),
    });
    return { text: res.text, actions, sources: res.sources?.filter((x) => /^https?:\/\//.test(x.url)) };
  } catch (e) {
    const err = e as { code?: string; text?: string };
    if (err.code === "cancelled") return { text: err.text || "Parei.", actions };
    // O que a Emma já tinha preparado continua valendo.
    if (actions.length) return { text: err.text || "Preparei o que pedi abaixo.", actions };
    if (err.code === "not_granted") return simple("Você não autorizou o uso da IA nesta página, então respondi no modo simples.");
    if (err.code === "rate_limited") return simple("Muitos pedidos seguidos. Respondi no modo simples; tente a IA de novo em instantes.");
    return simple("Não consegui falar com a IA agora; respondi no modo simples.");
  }
}

/** Preenche o formulário de tarefa a partir de uma frase. */
export async function fillTask(app: AppState, sentence: string): Promise<ActionData> {
  const basic = parseTask(app, sentence.replace(/^(crie|criar|cria|nova)( uma)? tarefa( de| para)?\s*/i, ""));
  const sample = await engine();
  if (!sample) return basic;
  try {
    const r = await sample.json<Record<string, unknown>>(
      `Hoje é ${TODAY}. Transforme o pedido em uma tarefa de agência de marketing. Responda só com JSON: {"titulo":"","descricao":"","cliente":"","lista":"","responsavel":"","prioridade":"urgente|alta|normal|baixa","vencimento":"AAAA-MM-DD ou vazio","subtarefas":[""]}.\nClientes: ${CLIENTS.map((c) => c.name).join("; ")}\nListas: ${listsOf(app).join("; ")}\nPessoas: ${PEOPLE.join("; ")}\nPedido: ${sentence}`,
      { cache: false },
    );
    let made: Action | undefined;
    tools(app, (a) => { made = a; })[0].execute(r);
    return { ...basic, ...made?.data };
  } catch {
    return basic;
  }
}
