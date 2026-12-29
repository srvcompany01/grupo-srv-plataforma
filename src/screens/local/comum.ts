"use client";

/** O que todas as visualizações e cartões de um espaço ou pasta precisam: as tarefas de dentro, rótulos e cores. */
import { useApp } from "@/components/shell/app-context";
import { DIMENSOES, type ContextoPainel } from "@/dominio/painel";
import { criadaEmDaTarefa, idDaLista } from "@/lib/dados-reais";
import { CLIENTS, dm, hm, PEOPLE, TODAY, type Task } from "@/lib/example";
import type { CustomField, StatusDef } from "@/lib/lists";
import { PRIORITIES } from "../tarefa";

export type Local = { espaco: string; pasta?: string; pastas: { name: string; lists: string[] }[]; listas: string[] };

export const nomeDoLocal = (l: Local) => (l.pasta ? `${l.espaco} › ${l.pasta}` : `${l.espaco} (espaço)`);

const COR_PRIORIDADE: Record<string, string> = { urgente: "red", alta: "amber", normal: "blue", baixa: "gray" };
const PALETA = ["blue", "pink", "teal", "amber", "violet", "green", "orange", "indigo", "red", "brown", "yellow"].map((c) => `var(--tile-${c})`);
const NUMERICOS = ["number", "money", "rating", "progress", "voting"];

const ordemDosStatus = (a: StatusDef, b: StatusDef) => Number(a.id === "publicado") - Number(b.id === "publicado") || Number(b.id === "pendente") - Number(a.id === "pendente");

export function useLocal(local: Local) {
  const app = useApp();
  const dentro = new Set(local.listas);
  const tarefas = app.allTasks.filter((t) => dentro.has(t.list) && (app.client === "all" || t.client === app.client));
  const principais = tarefas.filter((t) => !t.parent);

  // Cada lista pode ter os seus status: aqui valem todos, sem repetir.
  const unidos = new Map<string, StatusDef>();
  for (const l of local.listas) for (const s of app.statusesOf(l)) if (!unidos.has(s.id)) unidos.set(s.id, s);
  const status = [...(unidos.size ? unidos.values() : app.statuses)].sort(ordemDosStatus);

  const campos: CustomField[] = app.fields.filter((f) => local.listas.some((l) => app.setupOf(l).fields.includes(f.id)));
  const campo = (id: string) => app.fields.find((f) => f.id === id);
  const ctx: ContextoPainel = { hoje: TODAY, criada: criadaEmDaTarefa, valor: (t, c) => app.values[t]?.[c] ?? "" };
  const etiquetas = [...new Set(tarefas.flatMap((t) => t.tags))].sort((a, b) => a.localeCompare(b, "pt-BR"));

  const dimensoes: [string, string][] = [...DIMENSOES, ...campos.filter((f) => !["files", "signature", "button", "textarea"].includes(f.kind)).map((f): [string, string] => [`campo:${f.id}`, f.name])];
  const medidas = (op: string): [string, string][] => {
    const numericos = campos.filter((f) => (op === "contar" ? true : NUMERICOS.includes(f.kind))).map((f): [string, string] => [`campo:${f.id}`, f.name]);
    return [["tarefas", "Tarefas"], ["tempo", "Tempo rastreado"], ["estimativa", "Tempo estimado"], ...numericos].filter(([v]) => op === "contar" || v !== "tarefas") as [string, string][];
  };

  const formatar = (medida: string, op: string, n: number | null): string => {
    if (n === null) return "—";
    if (op === "percentual") return `${n}%`;
    const simples = n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
    if (op === "contar") return simples;
    if (medida === "tempo") return hm(Math.round(n));
    if (medida === "estimativa") return `${simples} h`;
    return medida.startsWith("campo:") && campo(medida.slice(6))?.kind === "money" ? n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : simples;
  };

  /** Ordem das chaves conhecidas de cada dimensão. */
  const ordem = (dimensao: string): string[] => dimensao === "status" ? status.map((s) => s.id) : dimensao === "prioridade" ? PRIORITIES.map((p) => p[0])
    : dimensao === "responsavel" ? PEOPLE : dimensao === "cliente" ? CLIENTS.map((c) => c.id) : dimensao === "lista" ? local.listas : dimensao.startsWith("campo:") ? campo(dimensao.slice(6))?.options ?? [] : [];

  const rotulo = (dimensao: string, chave: string, intervalo?: string): string => {
    if (dimensao === "data") return intervalo === "mes" ? `${chave.slice(5, 7)}/${chave.slice(2, 4)}` : dm(chave);
    if (!chave) return dimensao === "cliente" ? "Sem cliente" : dimensao === "responsavel" ? "Sem responsável" : dimensao === "etiqueta" ? "Sem etiqueta" : "Sem valor";
    if (dimensao === "status") return status.find((s) => s.id === chave)?.name ?? chave;
    if (dimensao === "prioridade") return PRIORITIES.find((p) => p[0] === chave)?.[1] ?? chave;
    if (dimensao === "cliente") return CLIENTS.find((c) => c.id === chave)?.name ?? "Cliente removido";
    return chave;
  };
  const cor = (dimensao: string, chave: string, i: number): string => {
    if (dimensao === "status") return `var(--tile-${status.find((s) => s.id === chave)?.color ?? "gray"})`;
    if (dimensao === "prioridade") return `var(--tile-${COR_PRIORIDADE[chave] ?? "gray"})`;
    if (dimensao === "cliente") return CLIENTS.find((c) => c.id === chave)?.color ?? "var(--tile-gray)";
    return chave ? PALETA[i % PALETA.length] : "var(--tile-gray)";
  };

  /** Identificadores do banco das listas daqui (arquivos e documentos). */
  const idsDasListas = local.listas.map(idDaLista).filter((x): x is string => !!x);

  return { app, tarefas, principais, status, campos, etiquetas, ctx, dimensoes, medidas, formatar, ordem, rotulo, cor, idsDasListas };
}
export type DadosLocal = ReturnType<typeof useLocal>;
export type { Task };
