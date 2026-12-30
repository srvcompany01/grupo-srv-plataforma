"use client";

import { createContext, useContext } from "react";
import type { Space, Task } from "@/lib/example";
import type { CustomField, ListSetup, StatusDef } from "@/lib/lists";

export type Theme = "claro" | "escuro" | "sistema";
export type Role = "Administrador" | "Gestor" | "Membro" | "Cliente";

export interface AppState {
  screen: string;
  /** Item aberto na tela (cliente, funil, documento…). */
  param: string;
  navigate: (id: string, param?: string) => void;
  theme: Theme;
  setTheme: (t: Theme) => void;
  role: Role;
  setRole: (r: Role) => void;
  client: string;
  setClient: (id: string) => void;
  pins: string[];
  togglePin: (id: string) => void;
  openEmma: () => void;
  openHelp: () => void;
  /** Abre a janela de tarefa nova, se quiser já numa lista. */
  openCreate: (list?: unknown) => void;
  /** Só as tarefas principais. */
  tasks: Task[];
  /** Tarefas e subtarefas. */
  allTasks: Task[];
  childrenOf: (id: string) => Task[];
  statuses: StatusDef[];
  setStatuses: (s: StatusDef[]) => void;
  openStatuses: (list?: string) => void;
  /** Status que valem numa lista (os dela ou o padrão). */
  statusesOf: (list?: string, statusId?: string) => StatusDef[];
  patchTask: (id: string, patch: Partial<Task>, note?: string) => void;
  /** Cria e devolve o identificador. */
  addTask: (t: Partial<Task> & { title: string }) => string;
  removeTasks: (ids: string[]) => void;
  /** Abre a janela da tarefa. */
  openTask: (id: string) => void;
  taskId: string;
  /** Espaços, pastas e listas (compartilhados pela lateral e pelas telas). */
  spaces: Space[];
  setSpaces: (s: Space[]) => void;
  /** Abre a janela de nova lista numa pasta. */
  newList: (space: string, folder: string) => void;
  /** Visualizações, canal, campos e favorito de cada lista. */
  setupOf: (list: string) => ListSetup;
  setSetup: (list: string, patch: Partial<ListSetup>) => void;
  favorites: string[];
  fields: CustomField[];
  addField: (f: Omit<CustomField, "id">) => CustomField;
  updateField: (id: string, patch: Partial<Omit<CustomField, "id">>) => void;
  removeField: (id: string) => void;
  /** Exclui o campo de vez: o campo e os valores saem de todas as listas. Devolve false se não deu (o aviso já foi mostrado). */
  deleteField: (id: string) => Promise<boolean>;
  /** Troca o nome da lista e leva junto tarefas e configurações. */
  renameList: (from: string, to: string) => void;
  values: Record<string, Record<string, string>>;
  setValue: (task: string, field: string, value: string) => void;
  /** Copia o campo, com os valores que as tarefas da lista já têm. */
  duplicateField: (list: string, fieldId: string) => void;
  /** Atualiza na tela o nome de uma etiqueta que mudou (no banco ela já muda sozinha). */
  renameTag: (list: string, from: string, to: string) => void;
  /** Tira da tela uma etiqueta excluída, nas tarefas das listas indicadas (no banco ela já saiu). */
  removeTag: (name: string, affects: (list: string) => boolean) => void;
}

export const AppContext = createContext<AppState | null>(null);

export function useApp(): AppState {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp precisa estar dentro do AppShell");
  return ctx;
}
