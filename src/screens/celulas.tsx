"use client";

/** As colunas que toda tarefa tem, editáveis direto na linha. */
import { CalendarPlus, UserPlus } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { addDays, CLIENTS, dm, PEOPLE, TODAY, type Task } from "@/lib/example";
import { STANDARD_OPTIONS } from "@/lib/lists";
import { read } from "@/lib/store";
import { Avatar, Priority, StatusPill } from "@/components/ui/badge";
import { Flutuante } from "@/components/ui/flutuante";
import { MenuItem, MenuSeparator } from "@/components/ui/menu";
import { StatusRing } from "@/components/ui/status-ring";
import { useApp } from "@/components/shell/app-context";
import { Pilula, SeletorCliente } from "./etiquetas";
import { PRIORITIES } from "./tarefa";

export const CELULA = "-ml-1.5 flex min-h-7 w-full min-w-16 items-center gap-1 whitespace-nowrap rounded-md px-1.5 text-left hover:bg-hover hover:ring-1 hover:ring-line-strong max-md:min-h-10";

function Celula({ rotulo, role = "menu", children, painel }: { rotulo: string; role?: "menu" | "dialog"; children: ReactNode; painel: (fechar: () => void) => ReactNode }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [aberto, setAberto] = useState(false);
  const fechar = () => setAberto(false);
  return (
    <>
      <button ref={ref} type="button" aria-label={rotulo} aria-haspopup={role} aria-expanded={aberto} onClick={() => setAberto(!aberto)} className={CELULA}>{children}</button>
      <Flutuante ancora={ref} aberto={aberto} fechar={fechar} label={rotulo} role={role}>{aberto ? painel(fechar) : null}</Flutuante>
    </>
  );
}

export function CelulaCliente({ task }: { task: Task }) {
  const c = CLIENTS.find((x) => x.id === task.client);
  return <SeletorCliente task={task} rotulo={`Cliente de ${task.title}: ${c?.name ?? "sem cliente"}`} className={CELULA}>{c ? <Pilula cor={c.color} chave={`cliente:${c.id}`}>{c.name}</Pilula> : <span className="text-faint">—</span>}</SeletorCliente>;
}

export function CelulaStatus({ task }: { task: Task }) {
  const app = useApp();
  const statuses = app.statusesOf(task.list, task.status);
  return (
    <Celula rotulo={`Status de ${task.title}`} painel={(fechar) => statuses.map((s) => (
      <MenuItem key={s.id} checked={s.id === task.status} leading={<StatusRing status={s.id} list={task.list} size={14} />} onSelect={() => { fechar(); app.patchTask(task.id, { status: s.id as Task["status"] }, `mudou o status para ${s.name}`); }}>{s.name}</MenuItem>
    ))}>
      <StatusPill status={task.status} list={task.list} />
    </Celula>
  );
}

export function CelulaPrioridade({ task }: { task: Task }) {
  const app = useApp();
  return (
    <Celula rotulo={`Prioridade de ${task.title}`} painel={(fechar) => PRIORITIES.map(([v, n]) => (
      <MenuItem key={v} checked={v === task.priority} onSelect={() => { fechar(); app.patchTask(task.id, { priority: v }, `mudou a prioridade para ${n}`); }}><Priority level={v} /></MenuItem>
    ))}>
      <Priority level={task.priority} />
    </Celula>
  );
}

export function CelulaVencimento({ task }: { task: Task }) {
  const app = useApp();
  const dia = new Date(`${TODAY}T00:00:00Z`).getUTCDay();
  const atalhos: [string, string][] = [["Hoje", TODAY], ["Amanhã", addDays(TODAY, 1)], ["Próxima semana", addDays(TODAY, ((8 - dia) % 7) || 7)], ["Em 2 semanas", addDays(TODAY, 14)]];
  const por = (due: string) => app.patchTask(task.id, { due }, due ? `mudou o vencimento para ${dm(due)}` : "tirou o vencimento");
  const atrasada = task.due && task.due < TODAY && task.status !== "publicado";
  return (
    <Celula role="dialog" rotulo={`Vencimento de ${task.title}: ${task.due ? dm(task.due) : "sem data"}`} painel={(fechar) => (
      <div className="w-56">
        {atalhos.map(([n, d]) => <MenuItem key={n} hint={dm(d)} onSelect={() => { fechar(); por(d); }}>{n}</MenuItem>)}
        <MenuSeparator />
        <label className="flex flex-col gap-1 px-2 py-1 text-xs text-muted">Escolher a data
          <input type="date" value={task.due} onChange={(e) => { if (e.target.value && Number(e.target.value.slice(0, 4)) >= 2000) por(e.target.value); }} className="h-8 rounded-md border border-line-strong bg-surface px-2 text-sm text-ink max-md:h-10" />
        </label>
        {task.due ? <><MenuSeparator /><MenuItem onSelect={() => { fechar(); por(""); }}>Sem vencimento</MenuItem></> : null}
      </div>
    )}>
      {task.due ? <span className={cn("tabular-nums", atrasada && "font-semibold text-bad")}>{dm(task.due)}</span> : <CalendarPlus size={15} aria-hidden className="text-faint" />}
    </Celula>
  );
}

export function CelulaResponsavel({ task }: { task: Task }) {
  const app = useApp();
  return (
    <Celula rotulo={`Responsável por ${task.title}: ${task.owners.join(", ") || "ninguém"}`} painel={() => PEOPLE.map((p) => (
      <MenuItem key={p} checked={task.owners.includes(p)} leading={<Avatar name={p} size={20} />} onSelect={() => app.patchTask(task.id, { owners: task.owners.includes(p) ? task.owners.filter((o) => o !== p) : [...task.owners, p] }, "mudou o responsável")}>{p}</MenuItem>
    ))}>
      {task.owners.length ? task.owners.map((o) => <Avatar key={o} name={o} size={22} />) : <UserPlus size={15} aria-hidden className="text-faint" />}
    </Celula>
  );
}

/** Formato e departamento: opções padrão, editáveis em "Editar campo". */
export function CelulaOpcao({ task, campo }: { task: Task; campo: "format" | "department" }) {
  const app = useApp();
  const def = read("opcoesPadrao", STANDARD_OPTIONS)[campo];
  const atual = task[campo];
  const opcoes = atual && !def.options.includes(atual) ? [...def.options, atual] : def.options;
  const por = (v: string) => app.patchTask(task.id, { [campo]: v }, `mudou ${def.name.toLowerCase()}`);
  return (
    <Celula rotulo={`${def.name} de ${task.title}: ${atual || "vazio"}`} painel={(fechar) => (
      <>
        {opcoes.map((o) => <MenuItem key={o} checked={o === atual} onSelect={() => { fechar(); por(o); }}>{o}</MenuItem>)}
        <MenuSeparator /><MenuItem onSelect={() => { fechar(); por(""); }}>Deixar vazio</MenuItem>
      </>
    )}>
      {atual || <span className="text-faint">—</span>}
    </Celula>
  );
}
