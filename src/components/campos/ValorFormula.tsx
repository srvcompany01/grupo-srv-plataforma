"use client";

/** O resultado de um campo de fórmula numa tarefa. */
import { useApp } from "@/components/shell/app-context";
import { formatarResultado } from "@/dominio/formulas";
import { cn } from "@/lib/cn";
import type { Task } from "@/lib/example";
import { resultadoNaTarefa, semFormula } from "@/lib/formula-tarefa";
import type { CustomField } from "@/lib/lists";

export function ValorFormula({ field, task }: { field: CustomField; task: Task }) {
  const app = useApp();
  const nome = `${field.name} de ${task.title}`;
  if (!field.formula?.trim()) return <span className="tabular-nums">{semFormula(task)}</span>;
  const r = resultadoNaTarefa(field, task, app);
  if (!r.ok) return <span role="note" title={r.erro} aria-label={`${nome}: erro na fórmula. ${r.erro}`} className="px-1.5 text-xs text-bad">Erro na fórmula</span>;
  const texto = formatarResultado(r.valor, field);
  return <span aria-label={`${nome}: ${texto}`} className={cn("px-1.5 tabular-nums", /^atrasad/i.test(texto) && "font-semibold text-bad")}>{texto}</span>;
}
