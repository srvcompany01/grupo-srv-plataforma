"use client";

/** Calcula os campos de fórmula com o que está na tela (tarefa, valores e subtarefas). */
import { calcularCampoDeFormula, valorNaFormula, type AmbienteDeFormula } from "@/dominio/formula-campos";
import { chaveDeOrdem, formatarResultado, type Resultado, type Valor } from "@/dominio/formulas";
import type { AppState } from "@/components/shell/app-context";
import { CLIENTS, daysBetween, TODAY, type Task } from "./example";
import type { CustomField } from "./lists";

export function ambienteDaTarefa(task: Task, app: AppState): AmbienteDeFormula {
  // Os campos da lista da tarefa vêm primeiro: com nomes repetidos, vale o dela.
  const daLista = new Set(app.setupOf(task.list).fields);
  const campos = [...app.fields].sort((a, b) => Number(daLista.has(b.id)) - Number(daLista.has(a.id)));
  const subtarefas = () => app.childrenOf(task.id);
  const concluidas = () => subtarefas().filter((s) => s.status === "publicado").length;
  return {
    hoje: TODAY,
    campos: campos.map((f) => ({ id: f.id, nome: f.name, tipo: f.kind, formula: f.formula })),
    valorDe: (c): Valor => {
      const bruto = app.values[task.id]?.[c.id] ?? "";
      if (c.tipo === "progressAuto") return subtarefas().length ? Math.round((concluidas() / subtarefas().length) * 100) : 0;
      if (c.tipo === "rollup") return subtarefas().length;
      if (c.tipo === "aggregate") return concluidas();
      if (c.tipo === "labels" || c.tipo === "people") return bruto ? bruto.split("\n") : [];
      return valorNaFormula(c.tipo === "textarea" ? "long_text" : c.tipo, bruto);
    },
    tarefa: {
      titulo: task.title, inicio: task.start, vencimento: task.due, criadaEm: task.created,
      status: app.statusesOf(task.list).find((s) => s.id === task.status)?.name,
      concluida: task.status === "publicado",
      prioridade: { urgente: "Urgente", alta: "Alta", normal: "Normal", baixa: "Baixa" }[task.priority],
      estimativaHoras: task.estimate, rastreadoHoras: task.seconds / 3600,
      responsaveis: task.owners, cliente: CLIENTS.find((c) => c.id === task.client)?.name,
      etiquetas: task.tags, formato: task.format, canal: task.channel, departamento: task.department,
    },
  };
}

export const resultadoNaTarefa = (campo: CustomField, task: Task, app: AppState): Resultado =>
  calcularCampoDeFormula({ id: campo.id, nome: campo.name, tipo: "formula", formula: campo.formula }, ambienteDaTarefa(task, app));

/** Texto que ainda não tem fórmula: o que o campo sempre mostrou. */
export const semFormula = (task: Task) => (task.due ? `${daysBetween(TODAY, task.due)} dias` : "—");

/** O que a coluna mostra (para agrupar) e a chave para classificar. */
export function textoDaFormula(campo: CustomField, task: Task, app: AppState): string {
  if (!campo.formula?.trim()) return task.due ? semFormula(task) : "";
  const r = resultadoNaTarefa(campo, task, app);
  return r.ok && r.valor !== null && r.valor !== "" ? formatarResultado(r.valor, campo) : "";
}
export function ordemDaFormula(campo: CustomField, task: Task, app: AppState): string | number {
  if (!campo.formula?.trim()) return task.due ? daysBetween(TODAY, task.due) : Number.MAX_SAFE_INTEGER;
  const r = resultadoNaTarefa(campo, task, app);
  return r.ok ? chaveDeOrdem(r.valor) : "";
}

/** Até três tarefas de verdade para a pré-visualização do editor. */
export const previasDaLista = (lista: string | undefined, app: AppState) =>
  app.tasks.filter((t) => !lista || t.list === lista).slice(0, 3).map((t) => ({ titulo: t.title, ambiente: ambienteDaTarefa(t, app) }));

/** Campos que uma fórmula pode citar (todos, menos ela mesma). */
export const camposParaFormula = (app: AppState, lista: string | undefined, menos?: string) => {
  const daLista = new Set(lista ? app.setupOf(lista).fields : []);
  return [...app.fields].filter((f) => f.id !== menos).sort((a, b) => Number(daLista.has(b.id)) - Number(daLista.has(a.id))).map((f) => ({ id: f.id, nome: f.name, tipo: f.kind, formula: f.formula }));
};
