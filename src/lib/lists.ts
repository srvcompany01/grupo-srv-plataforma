import type { Aparencia } from "@/dominio/aparencia";

/** O que cada lista tem: visualizações criadas, canal, campos personalizados e favorito. */
export type FieldKind =
  | "dropdown" | "text" | "date" | "textarea" | "number" | "rollup" | "labels" | "aggregate" | "files" | "signature" | "rating" | "button" | "checkbox"
  | "money" | "email" | "formula" | "location" | "people" | "progressAuto" | "progress" | "relation" | "site" | "tasks" | "phone" | "voting";

export type SubMode = "recolhidas" | "expandidas" | "tarefas";
export interface StatusDef { id: string; name: string; color: "gray" | "blue" | "indigo" | "violet" | "pink" | "red" | "orange" | "amber" | "brown" | "green" | "teal";
  /** Onde aparece em "Editar status"; sem isso, o último é "fechado" e os demais são "ativo". */
  grupo?: "ativo" | "feito" | "fechado";
  /** Cor exata (Hex) e efeito; sem eles, vale o nome de cor acima. */
  cor?: string; aparencia?: Aparencia | null }
/** A primeira é o início e a última é a conclusão; a rodinha enche conforme a posição. */
export const DEFAULT_STATUSES: StatusDef[] = [
  { id: "pendente", name: "Pendente", color: "gray" }, { id: "progresso", name: "Em progresso", color: "indigo" },
  { id: "aprovacao", name: "Em aprovação", color: "amber" }, { id: "publicado", name: "Publicado", color: "green" },
];
/** Usados pela aprovação do cliente e pelo cálculo de concluídas: não podem ser excluídos. */
export const FIXED_STATUS = ["pendente", "aprovacao", "publicado"];

export interface CustomField { id: string; name: string; kind: FieldKind; options: string[];
  /** Só dos campos de fórmula: o texto (veja dominio/formulas.ts) e como mostrar o número. */
  formula?: string; formato?: "auto" | "numero" | "moeda" | "percentual"; decimals?: number
  /** Cor e ícone escolhidos (icone "lc-<nome>"); sem escolha, vale o desenho do tipo. */
  cor?: string; icone?: string; aparencia?: Aparencia | null; coresDasOpcoes?: Record<string, string>; efeitosDasOpcoes?: Record<string, Aparencia> }
export interface ListSetup { views: string[]; channel: boolean; fields: string[]; favorite: boolean; messages: { who: string; text: string; when: string }[]; subMode: SubMode; open: string[];
  /** Status próprios desta lista; sem isso, vale o conjunto padrão. */
  statuses?: StatusDef[];
  /** Visualizações fixadas (abrem primeiro) e privadas (só quem criou vê). */
  pinned?: string[]; privateViews?: string[] }

/** Lista nova: só a visualização Lista, sem canal. */
export const newSetup = (): ListSetup => ({ views: ["lista"], channel: false, fields: [], favorite: false, messages: [], subMode: "recolhidas", open: [] });

/** “Máquina de Conteúdo” vem com favorito e conversa de exemplo, mas também começa só com a Lista. */
export const initialSetup = (): Record<string, ListSetup> => ({
  "Máquina de Conteúdo": {
    views: ["lista"], channel: false, fields: [], favorite: true, subMode: "recolhidas", open: ["T-106"],
    messages: [
      { who: "Carla Exemplo", text: "Pessoal, o calendário de janeiro já está na lista.", when: "ontem, 17:10" },
      { who: "Bruno Exemplo", text: "Vou gravar os vídeos na terça de manhã.", when: "hoje, 09:02" },
    ],
  },
});

export const EXAMPLE_FIELDS: CustomField[] = [
  { id: "ex-verba", name: "Verba do post", kind: "money", options: [] },
  { id: "ex-ref", name: "Link de referência", kind: "site", options: [] },
  { id: "ex-etapa", name: "Etapa da produção", kind: "dropdown", options: ["Roteiro", "Gravação", "Edição", "Revisão"] },
];

/** Opções dos campos que toda tarefa já tem. Editáveis em Configurações, em Campos personalizados. */
export const STANDARD_OPTIONS: Record<"format" | "channel" | "department", { name: string; options: string[]; excluido?: boolean }> = {
  format: { name: "Formato", options: ["Imagem", "Carrossel", "Vídeo curto", "Stories", "Artigo"] },
  channel: { name: "Canal", options: ["Instagram", "Google Meu Negócio", "Blog", "WhatsApp"] },
  department: { name: "Departamento", options: ["Social e conteúdo", "Tráfego pago", "Comercial", "Gestão"] },
};

/** Campos do cadastro do cliente, editáveis em Configurações, em Campos de cliente. */
export const CLIENT_FIELDS = () => [["Segmento", "Texto", "Dados gerais"], ["Contato", "Texto", "Contato"], ["E-mail", "Texto", "Contato"], ["Cliente desde", "Data", "Contrato"], ["Plano mensal", "Moeda", "Contrato"]]
  .map(([nome, tipo, grupo], i): Record<string, string> => ({ id: String(i), nome, tipo, grupo, obrigatorio: "Não" }));
