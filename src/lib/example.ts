/** Dados de exemplo. Com a pessoa conectada, "dados-reais.ts" troca o conteúdo destas coleções pelo que está no banco. */
/** Ligado só na demonstração: nesse caso os números inventados aparecem. */
export const EXEMPLO = process.env.NEXT_PUBLIC_DADOS_EXEMPLO === "1";
export let TODAY = "2026-12-25";
export const definirHoje = (dia: string) => { TODAY = dia; };

export interface Client { id: string; name: string; color: string; segment: string; contact: string; since: string; plan: number }
export const CLIENTS: Client[] = [
  { id: "aurora", name: "Padaria Aurora", color: "#b45309", segment: "Alimentação", contact: "Marina Exemplo", since: "2024-03-01", plan: 2400 },
  { id: "bemviver", name: "Clínica Bem Viver", color: "#2563eb", segment: "Saúde", contact: "Otávio Exemplo", since: "2023-08-15", plan: 3800 },
  { id: "horizonte", name: "Móveis Horizonte", color: "#0f766e", segment: "Varejo", contact: "Paula Exemplo", since: "2025-01-10", plan: 3200 },
  { id: "solar", name: "Solar do Norte", color: "#15803d", segment: "Energia", contact: "Rui Exemplo", since: "2025-06-02", plan: 4100 },
  { id: "lume", name: "Studio Lume", color: "#7c3aed", segment: "Beleza", contact: "Sara Exemplo", since: "2026-02-20", plan: 1900 },
  { id: "vitoria", name: "Ótica Vitória", color: "#be123c", segment: "Varejo", contact: "Tiago Exemplo", since: "2026-09-05", plan: 2100 },
];
/** As telas ainda não ligadas citam os clientes de exemplo: eles continuam encontrados pelo id, sem aparecer nas listas. */
const EXEMPLOS = [...CLIENTS];
export const clientOf = (id: string) => CLIENTS.find((c) => c.id === id) ?? EXEMPLOS.find((c) => c.id === id);
/** Cliente criado na demonstração: passa a aparecer em todas as caixas seletoras. */
export function addClient(name: string, segment: string): Client {
  const colors = ["#a3174f", "#1f4fa8", "#0f766e", "#7c3aed", "#b45309", "#15803d"];
  const client: Client = { id: `c${Date.now()}`, name, segment, color: colors[CLIENTS.length % colors.length], contact: "", since: TODAY, plan: 0 };
  CLIENTS.push(client);
  return client;
}

export const PEOPLE = ["Ana Exemplo", "Bruno Exemplo", "Carla Exemplo", "Diego Exemplo"];
export const DEPARTMENTS = ["Social e conteúdo", "Tráfego pago", "Comercial", "Gestão"];

/** "pendente", "publicado" (conclusão), "aprovacao" e os status criados pela equipe. */
export type StatusId = string;
export type PriorityId = "urgente" | "alta" | "normal" | "baixa";
export type Approval = "rascunho" | "aguardando" | "ajustes" | "agendado" | "publicado";
export interface Post { network: "Instagram" | "Google Meu Negócio" | "Blog"; format: string; caption: string; hashtags: string; date: string; time: string; approval: Approval; feedback?: string; media?: { name: string; size: string; url?: string; type?: string }[] }
/** `cid` é o identificador do comentário no banco e `mine` marca o que é de quem está usando. */
export interface Entry { who: string; text: string; when: string; kind?: "publicacao" | "email"; to?: string; assignee?: string; cid?: string; mine?: boolean }
export interface Task {
  id: string; title: string; client: string; status: StatusId; priority: PriorityId; start: string; due: string; owners: string[];
  list: string; department: string; tags: string[]; description: string; recurrence: string; seconds: number; format: string; channel: string;
  /** Preenchido quando a tarefa é subtarefa de outra. */
  parent?: string;
  /** AAAA-MM-DD em que foi criada. */
  created?: string;
  kind?: string; estimate?: number; links?: { id: string; type: string }[]; checklist?: { id: string; title: string; done: boolean }[]; comments: Entry[]; history: Entry[]; attachments: { name: string; size: string; url?: string; type?: string }[]; post?: Post;
  repeat?: { every: number; days: number[]; monthDay: number; end: "nunca" | "data" | "vezes"; until: string; times: number; lead?: number; paused?: boolean };
}

type Row = [string, string, string, StatusId, PriorityId, string, string, string, string, string, Approval?];
const ROWS: Row[] = [
  ["T-101", "Calendário editorial de janeiro", "aurora", "progresso", "alta", "2026-12-21", "2026-12-28", "Ana Exemplo", "Planejamentos", "Social e conteúdo"],
  ["T-102", "Roteiro do vídeo de bastidores", "bemviver", "pendente", "normal", "2026-12-26", "2026-12-29", "Bruno Exemplo", "Máquina de Conteúdo", "Social e conteúdo"],
  ["T-103", "Carrossel da promoção de verão", "horizonte", "aprovacao", "urgente", "2026-12-22", "2026-12-26", "Carla Exemplo", "Máquina de Conteúdo", "Social e conteúdo", "aguardando"],
  ["T-104", "Relatório mensal de resultados", "solar", "publicado", "baixa", "2026-12-18", "2026-12-23", "Diego Exemplo", "Planejamentos", "Gestão"],
  ["T-105", "Post de boas festas", "aurora", "aprovacao", "alta", "2026-12-23", "2026-12-25", "Ana Exemplo", "Máquina de Conteúdo", "Social e conteúdo", "aguardando"],
  ["T-106", "Revisar verba da campanha de matrículas", "bemviver", "progresso", "urgente", "2026-12-20", "2026-12-24", "Ana Exemplo", "Máquina de Conteúdo", "Tráfego pago"],
  ["T-107", "Reels: como escolher a armação", "vitoria", "progresso", "normal", "2026-12-24", "2026-12-30", "Carla Exemplo", "Máquina de Conteúdo", "Social e conteúdo", "rascunho"],
  ["T-108", "Proposta de renovação do contrato", "lume", "pendente", "alta", "2026-12-28", "2027-01-06", "Bruno Exemplo", "Em aberto", "Comercial"],
  ["T-109", "Fotos dos novos sofás", "horizonte", "pendente", "normal", "2027-01-04", "2027-01-12", "Diego Exemplo", "Máquina de Conteúdo", "Social e conteúdo"],
  ["T-110", "Artigo: energia solar no inverno amazônico", "solar", "progresso", "normal", "2026-12-22", "2026-12-31", "Ana Exemplo", "Máquina de Conteúdo", "Social e conteúdo", "rascunho"],
  ["T-111", "Publicação de horário especial", "vitoria", "publicado", "baixa", "2026-12-19", "2026-12-22", "Carla Exemplo", "Máquina de Conteúdo", "Social e conteúdo", "publicado"],
  ["T-112", "Onboarding: coletar acessos", "lume", "pendente", "alta", "2026-12-23", "", "Ana Exemplo", "Primeiros passos", "Gestão"],
  ["T-113", "Stories da fornada da manhã", "aurora", "publicado", "normal", "2026-12-21", "2026-12-21", "Bruno Exemplo", "Máquina de Conteúdo", "Social e conteúdo", "publicado"],
  ["T-114", "Antes e depois de janeiro", "lume", "aprovacao", "normal", "2026-12-20", "2026-12-27", "Ana Exemplo", "Máquina de Conteúdo", "Social e conteúdo", "agendado"],
  ["T-115", "Vídeo de depoimento de cliente", "solar", "progresso", "alta", "2026-12-23", "2027-01-02", "Diego Exemplo", "Máquina de Conteúdo", "Social e conteúdo", "ajustes"],
  ["T-116", "Ajustar público dos anúncios locais", "horizonte", "pendente", "normal", "2026-12-25", "2026-12-25", "Ana Exemplo", "Máquina de Conteúdo", "Tráfego pago"],
  ["T-117", "Novo site da loja", "horizonte", "progresso", "alta", "2026-12-21", "2027-01-15", "Carla Exemplo", "Projetos ativos", "Gestão"],
  ["T-118", "Campanha de matrículas 2027", "bemviver", "progresso", "normal", "2026-12-22", "2027-01-31", "Ana Exemplo", "Projetos ativos", "Tráfego pago"],
  ["T-119", "Organizar o manual da marca", "aurora", "publicado", "baixa", "2026-12-14", "2026-12-18", "Diego Exemplo", "Materiais da marca", "Social e conteúdo"],
  ["T-120", "Atualizar logos e fontes", "lume", "pendente", "normal", "2027-01-04", "2027-01-08", "Bruno Exemplo", "Materiais da marca", "Social e conteúdo"],
  ["T-121", "Desenhar a jornada de compra", "solar", "progresso", "alta", "2026-12-23", "2027-01-05", "Bruno Exemplo", "Mapa da jornada", "Gestão"],
  ["T-122", "Revisar o roteiro de atendimento", "vitoria", "pendente", "normal", "2027-01-06", "2027-01-11", "Ana Exemplo", "Funil comercial", "Comercial"],
  ["T-123", "Treinar a equipe de vendas", "horizonte", "aprovacao", "normal", "2026-12-18", "2027-01-07", "Diego Exemplo", "Funil comercial", "Comercial"],
];

export const TASKS: Task[] = ROWS.map(([id, title, client, status, priority, start, due, owner, list, department, approval], i) => {
  const format = /Reels|Vídeo|vídeo/.test(title) ? "Vídeo curto" : /Carrossel/.test(title) ? "Carrossel" : /Artigo/.test(title) ? "Artigo" : /Stories/.test(title) ? "Stories" : "Imagem";
  return {
    id, title, client, status, priority, start, due, owners: i % 5 === 2 ? [owner, PEOPLE[(i + 1) % 4]] : [owner], list, department,
    tags: approval ? ["conteúdo"] : [department === "Tráfego pago" ? "anúncios" : "interno"], description: `Tema: ${title}\n\n## Planejamento\n- Funil: Topo\n- Objetivo: Crescimento\n- Público: moradores da região de Belém (exemplo)\n- Formato: ${format}\n\n## O que entregar\nCombine aqui o objetivo, o público e o que precisa ser entregue.`,
    recurrence: /mensal|Calendário/.test(title) ? "Mensal" : "Não repete", seconds: (i % 6) * 1500, format, channel: format === "Artigo" ? "Blog" : "Instagram",
    comments: i % 3 === 0 ? [{ who: "Carla Exemplo", text: "@Ana Exemplo pode revisar até amanhã?", when: "ontem, 17:20" }] : [],
    history: [{ who: owner, text: "criou a tarefa", when: "20/12, 09:00" }], attachments: approval ? [{ name: "referencia-exemplo.png", size: "480 KB" }] : [],
    post: approval ? { network: format === "Artigo" ? "Blog" : "Instagram", format, approval, date: due || TODAY, time: "18:00", caption: `${title}. Texto de exemplo da legenda: conte o benefício, mostre o produto e chame para a conversa.`, hashtags: "#exemplo #belem #grupoSRV", feedback: approval === "ajustes" ? "Trocar a música e encurtar o começo." : undefined } : undefined,
  };
});

/** Subtarefas de exemplo: cada uma é uma tarefa, com status, responsável e prazo próprios. */
const SUB_STATUS: Record<string, StatusId[]> = {
  pendente: ["publicado", "pendente", "pendente"], progresso: ["publicado", "progresso", "pendente"],
  aprovacao: ["publicado", "publicado", "aprovacao"], publicado: ["publicado", "publicado", "publicado"],
};
export const SUBTASKS: Task[] = TASKS.flatMap((t) => ["Levantar referências", "Produzir a primeira versão", "Revisar com a equipe"].map((title, k) => ({
  ...t, id: `${t.id}-${k + 1}`, parent: t.id, title, status: SUB_STATUS[t.status][k], priority: "normal" as const, recurrence: "Não repete", seconds: 0, post: undefined,
  description: t.description, comments: [], attachments: [], history: [{ who: t.owners[0], text: "criou a subtarefa", when: "20/12, 09:05" }],
})));

export const NOTICES: { id: number; title: string; text: string; when: string; unread: boolean; task: string; who?: string }[] = [
  { id: 1, title: "Carla Exemplo mencionou você", text: "Em “Carrossel da promoção de verão”", when: "há 8 min", unread: true, task: "T-103" },
  { id: 2, title: "Post aprovado pelo cliente", text: "Studio Lume aprovou o post de domingo", when: "há 1 h", unread: true, task: "T-114" },
  { id: 3, title: "Tarefa vence amanhã", text: "Carrossel da promoção de verão", when: "ontem", unread: false, task: "T-103" },
];

export type Space = { name: string; icon?: string; folders: { name: string; lists: string[] }[] };
export const SPACES: Space[] = [
  { name: "Administrativo", icon: "admin", folders: [] },
  { name: "Pessoas & Cultura", icon: "pessoas", folders: [] },
  { name: "Marketing", icon: "marketing", folders: [] },
  { name: "Comercial", icon: "comercial", folders: [{ name: "Propostas", lists: ["Em aberto"] }] },
  { name: "Produtos", icon: "produtos", folders: [] },
  { name: "Projetos", icon: "projetos", folders: [] },
  { name: "Operação", icon: "operacao", folders: [
    { name: "Entrada do Cliente", lists: ["Primeiros passos"] }, { name: "Todos os Projetos", lists: ["Projetos ativos"] }, { name: "Central de Informações", lists: ["Materiais da marca"] },
    { name: "Jornada de Compra", lists: ["Mapa da jornada"] }, { name: "Processo Comercial", lists: ["Funil comercial"] }, { name: "Planejamentos", lists: ["Máquina de Conteúdo", "Planejamentos"] },
  ] },
];

export const EVENTS = [
  { id: 1, date: "2026-12-25", time: "10:00", title: "Plantão de publicações", category: "Conteúdo", tag: "equipe", client: "" },
  { id: 2, date: "2026-12-25", time: "15:30", title: "Alinhamento de verba de janeiro", category: "Reunião", tag: "tráfego", client: "bemviver" },
  { id: 3, date: "2026-12-28", time: "09:00", title: "Gravação na loja", category: "Gravação", tag: "vídeo", client: "horizonte" },
  { id: 4, date: "2026-12-29", time: "14:00", title: "Apresentação do calendário", category: "Reunião", tag: "conteúdo", client: "aurora" },
  { id: 5, date: "2026-12-31", time: "11:00", title: "Fechamento do mês", category: "Interno", tag: "equipe", client: "" },
  { id: 6, date: "2027-01-05", time: "16:00", title: "Kickoff de campanha", category: "Reunião", tag: "tráfego", client: "solar" },
];

/** Série diária fictícia e estável (não muda a cada render). */
export const series = (seed: number, n: number, base: number, swing = 0.3) =>
  Array.from({ length: n }, (_, i) => { const v = Math.sin((i + 1) * 12.9898 + seed * 78.233) * 43758.5453; return Math.round(base * (1 + (v - Math.floor(v) - 0.5) * swing * 2) * (1 + i / (n * 5))); });

export const nf = (n: number) => Math.round(n).toLocaleString("pt-BR");
export const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
export const dm = (iso: string) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : "Sem data");
export const addDays = (iso: string, n: number) => new Date(Date.parse(iso + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export const hm = (s: number) => `${Math.floor(s / 3600)} h ${String(Math.floor(s / 60) % 60).padStart(2, "0")} min`;
