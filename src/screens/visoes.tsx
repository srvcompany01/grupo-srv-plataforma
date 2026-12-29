"use client";

import { ChevronRight, Folder, List, Plus, type LucideIcon } from "lucide-react";
import { Fragment, useState, type ReactNode } from "react";
import { dm, PEOPLE, TODAY, type Space, type Task } from "@/lib/example";
import { Avatar, Progress, StatusPill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, Stat } from "@/components/ui/states";
import { Tabs } from "@/components/ui/tabs";
import { useApp } from "@/components/shell/app-context";
import { SPACE_ICON } from "@/components/shell/ModulePanel";
import { marcaDoAlvo } from "@/components/shell/marca";
import { Grid, Table } from "@/components/blocks";
import { HBars } from "@/components/blocks/chart";
import { taskColumns } from "./lista";
import { TabelaDeTarefas } from "./subtarefas";

export function findList(spaces: Space[], list: string) {
  for (const s of spaces) for (const f of s.folders) if (f.lists.includes(list)) return { space: s.name, folder: f.name };
  return { space: "Operação", folder: undefined };
}

/** Caminho Espaço / Pasta / Lista: cada parte abre a sua visualização. */
export function Crumbs({ space, folder, list, current, compacto }: { space: string; folder?: string; list?: string; current?: ReactNode; compacto?: boolean }) {
  const app = useApp();
  const parts: { name: string; icon: LucideIcon; go?: () => void; square?: boolean; marca?: ReactNode }[] = [{ marca: marcaDoAlvo({ tipo: "espaco", espaco: space }, SPACE_ICON[app.spaces.find((x) => x.name === space)?.icon ?? ""] ?? Folder, compacto ? 16 : 20), name: space, icon: SPACE_ICON[app.spaces.find((x) => x.name === space)?.icon ?? ""] ?? Folder, go: () => app.navigate("espaco", space), square: true }];
  if (folder) parts.push({ marca: marcaDoAlvo({ tipo: "pasta", espaco: space, pasta: folder }, Folder, compacto ? 15 : 18), name: folder, icon: Folder, go: () => app.navigate("pasta", `${space}|${folder}`) });
  if (list) parts.push({ marca: marcaDoAlvo({ tipo: "lista", espaco: space, pasta: folder, lista: list }, List, compacto ? 15 : 18), name: list, icon: List });
  return (
    <nav aria-label="Caminho">
      <ol className={compacto ? "flex flex-wrap items-center gap-0.5 text-[13px]" : "flex flex-wrap items-center gap-1"}>
        {parts.map((p, i) => {
          const last = i === parts.length - 1;
          const Icon = p.icon;
          return (
            <Fragment key={i}>
              {i ? <li aria-hidden><ChevronRight size={compacto ? 12 : 14} className="text-faint" /></li> : null}
              <li>{last && current ? current : last ? <span aria-current="page" className={compacto ? "flex min-h-7 items-center gap-1.5 px-1 font-semibold" : "flex min-h-8 items-center gap-1.5 px-1 text-base font-semibold"}>{p.marca ?? <Icon size={16} aria-hidden />}{p.name}</span>
                : <button type="button" onClick={p.go} className={compacto ? "flex min-h-7 items-center gap-1 rounded-md px-1 text-muted hover:bg-hover hover:text-ink max-md:min-h-10" : "flex min-h-8 items-center gap-1.5 rounded-md px-1 text-muted hover:bg-hover hover:text-ink max-md:min-h-10"}>{p.marca ?? (p.square ? <span aria-hidden className={compacto ? "flex size-4 items-center justify-center rounded bg-[#d93a40] text-white [&_svg]:!size-2.5" : "flex size-5 items-center justify-center rounded bg-[#d93a40] text-white [&_svg]:!size-2.5"}><Icon size={10} strokeWidth={2.4} /></span> : <Icon size={14} aria-hidden />)}{p.name}</button>}</li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}

const done = (t: Task) => t.status === "publicado";
const late = (t: Task) => !done(t) && !!t.due && t.due < TODAY;
const pct = (list: Task[]) => (list.length ? Math.round((list.filter(done).length / list.length) * 100) : 0);
const nextDue = (list: Task[]) => list.filter((t) => !done(t) && t.due).sort((a, b) => a.due.localeCompare(b.due));

function Meter({ tasks, name }: { tasks: Task[]; name: string }) {
  return <span className="flex items-center gap-2"><span className="min-w-20 flex-1"><Progress value={pct(tasks)} label={`Progresso de ${name}`} /></span><span className="text-xs tabular-nums text-muted">{tasks.filter(done).length}/{tasks.length}</span></span>;
}

/** Informações gerais de um espaço ou de uma pasta. */
export function Overview({ space, folders, lists, tasks, showFolders }: { space: string; folders: { name: string; lists: string[] }[]; lists: { list: string; folder: string }[]; tasks: Task[]; showFolders?: boolean }) {
  const app = useApp();
  if (!lists.length) return <Card><EmptyState icon={Folder} title="Nada aqui dentro ainda" text="Crie a primeira pasta com uma lista para acompanhar as tarefas." action={<Button onClick={() => (folders.length === 1 && !showFolders ? app.newList(space, folders[0].name) : app.navigate("espacos"))}>{showFolders ? "Criar pasta" : "Criar lista"}</Button>} /></Card>;
  const of = (names: string[]) => tasks.filter((t) => names.includes(t.list));
  const upcoming = nextDue(tasks).slice(0, 5);
  const recent = tasks.flatMap((t) => [...t.comments.map((c) => ({ ...c, task: t })), ...t.history.map((h) => ({ ...h, task: t }))]).slice(0, 6);
  const rows = lists.map((l) => ({ id: l.list, ...l, tasks: of([l.list]) }));
  return (
    <div className="flex flex-col gap-3">
      <Grid min="10rem">
        {showFolders ? <Stat label="Pastas" value={String(folders.length)} /> : null}
        <Stat label="Listas" value={String(lists.length)} />
        <Stat label="Tarefas abertas" value={String(tasks.filter((t) => !done(t)).length)} />
        <Stat label="Em atraso" value={String(tasks.filter(late).length)} />
        <Stat label="Concluídas" value={`${pct(tasks)}%`} />
      </Grid>
      {showFolders ? (
        <section aria-label="Pastas">
          <h3 className="mb-1.5 font-semibold">Pastas</h3>
          <Grid min="15rem">{folders.map((f) => (
            <button key={f.name} type="button" onClick={() => app.navigate("pasta", `${space}|${f.name}`)} className="flex flex-col gap-1.5 rounded-xl border border-line bg-surface p-3 text-left hover:border-line-strong hover:bg-hover">
              <span className="flex items-center gap-2 font-semibold"><Folder size={16} aria-hidden className="text-muted" />{f.name}</span>
              <span className="text-xs text-muted">{f.lists.length} {f.lists.length === 1 ? "lista" : "listas"}, {of(f.lists).length} tarefas</span>
              <Meter tasks={of(f.lists)} name={f.name} />
            </button>
          ))}</Grid>
        </section>
      ) : null}
      <section aria-label="Listas">
        <h3 className="mb-1.5 font-semibold">Listas</h3>
        <Table label="Listas" rows={rows} onOpen={(r) => app.navigate("lista", r.list)} columns={[
          { id: "l", name: "Lista", render: (r) => <span className="flex items-center gap-2 font-medium"><List size={14} aria-hidden className="text-muted" />{r.list}</span>, sort: (r) => r.list },
          ...(showFolders ? [{ id: "p", name: "Pasta", render: (r: (typeof rows)[number]) => r.folder, sort: (r: (typeof rows)[number]) => r.folder }] : []),
          { id: "g", name: "Progresso", width: "14rem", render: (r) => <Meter tasks={r.tasks} name={r.list} />, sort: (r) => pct(r.tasks) },
          { id: "a", name: "Abertas", align: "right" as const, render: (r) => r.tasks.filter((t) => !done(t)).length, sort: (r) => r.tasks.filter((t) => !done(t)).length },
          { id: "x", name: "Em atraso", align: "right" as const, render: (r) => <span className={r.tasks.some(late) ? "font-semibold text-bad" : "text-muted"}>{r.tasks.filter(late).length}</span>, sort: (r) => r.tasks.filter(late).length },
          { id: "v", name: "Próximo vencimento", render: (r) => (nextDue(r.tasks)[0] ? dm(nextDue(r.tasks)[0].due) : "—") },
        ]} />
      </section>
      <Grid min="20rem">
        <Card title="Tarefas por status"><HBars format={(n) => String(n)} rows={app.statuses.map((s) => ({ label: s.name, value: tasks.filter((t) => t.status === s.id).length }))} /></Card>
        <Card title="Tarefas abertas por pessoa"><HBars format={(n) => String(n)} rows={PEOPLE.map((p) => ({ label: p, value: tasks.filter((t) => !done(t) && t.owners.includes(p)).length }))} /></Card>
        <Card title="Próximos vencimentos">{upcoming.length ? <ul className="divide-y divide-line">{upcoming.map((t) => <li key={t.id}><button type="button" onClick={() => app.openTask(t.id)} className="flex min-h-10 w-full items-center gap-2 text-left hover:text-link"><span className="min-w-0 flex-1 truncate">{t.title}</span><StatusPill status={t.status} list={t.list} /><span className="text-xs tabular-nums text-muted">{dm(t.due)}</span></button></li>)}</ul> : <p className="text-muted">Nada com prazo.</p>}</Card>
        <Card title="Atividade recente">{recent.length ? <ul className="flex flex-col gap-2">{recent.map((r, i) => <li key={i} className="flex gap-2"><Avatar name={r.who} /><button type="button" onClick={() => app.openTask(r.task.id)} className="min-w-0 text-left hover:text-link"><span className="block"><strong>{r.who}</strong> {r.text}</span><span className="block truncate text-xs text-faint">{r.task.title}, {r.when}</span></button></li>)}</ul> : <p className="text-muted">Sem atividade.</p>}</Card>
      </Grid>
    </div>
  );
}

export function FolderScreen() {
  const app = useApp();
  const [spaceName, folderName] = app.param.split("|");
  const space = app.spaces.find((s) => s.name === spaceName && s.folders.some((f) => f.name === folderName)) ?? app.spaces.find((s) => s.folders.length) ?? app.spaces[0];
  const folder = space.folders.find((f) => f.name === folderName) ?? space.folders.find((f) => f.name === "Planejamentos") ?? space.folders[0];
  const [tab, setTab] = useState("geral");
  const lists = folder.lists.map((l) => ({ list: l, folder: folder.name }));
  const tasks = app.tasks.filter((t) => folder.lists.includes(t.list) && (app.client === "all" || t.client === app.client));
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2"><Crumbs space={space.name} folder={folder.name} /><Button icon={Plus} className="ml-auto" onClick={() => app.newList(space.name, folder.name)}>Nova lista</Button></div>
      <Tabs label="Seções da pasta" value={tab} onChange={setTab} items={[{ id: "geral", name: "Visão geral" }, { id: "tarefas", name: "Tarefas", count: tasks.length }]} />
      {tab === "geral" ? <Overview space={space.name} folders={[folder]} lists={lists} tasks={tasks} /> : <TabelaDeTarefas key={`${space.name}|${folder.name}`} chave={`pasta:${space.name}|${folder.name}`} label="Tarefas da pasta" columns={taskColumns(["cliente", "status", "prioridade", "vence", "responsavel"])} tasks={tasks} empty="Nenhuma tarefa nesta pasta." />}
    </div>
  );
}
