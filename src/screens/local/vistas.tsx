"use client";

/** As visualizações de tarefas de um espaço ou pasta: as mesmas da lista, juntando tudo que está dentro. */
import { ChevronDown, ChevronLeft, ChevronRight, Network, Plus } from "lucide-react";
import { useState } from "react";
import { Board, Calendar, Table, type Column } from "@/components/blocks";
import { Avatar, ClientTag, Priority, Progress, StatusPill } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Input, SearchInput, Select } from "@/components/ui/field";
import { MenuItem, MenuLabel, Popover } from "@/components/ui/menu";
import { Card, EmptyState } from "@/components/ui/states";
import { StatusPicker, StatusRing } from "@/components/ui/status-ring";
import { useToast } from "@/components/ui/toast";
import { itensComSubtarefas, subtarefasSoltas, type ModoSubtarefas, type PrefSubtarefas } from "@/dominio/subtarefas";
import { agrupar, atrasada, concluida, filtrar, filtroVazio, NOME_PERIODO, PERIODOS, type Filtro } from "@/dominio/painel";
import { addDays, clientOf, CLIENTS, daysBetween, dm, PEOPLE, TODAY, type StatusId } from "@/lib/example";
import { ME } from "@/lib/profile";
import { load } from "@/lib/storage";
import { read, update, useVersion } from "@/lib/store";
import { FieldValue } from "../campos";
import { PilulasDaTarefa } from "../etiquetas";
import { taskColumns } from "../lista";
import { PRIORITIES } from "../tarefa";
import { BotaoSubtarefas, NomeDaMae, usePrefSubtarefas } from "../subtarefas";
import { ExtraView } from "../visualizacoes";
import type { DadosLocal, Local, Task } from "./comum";
import { tipoDaVista, useVista } from "@/lib/vistas";
import { AvisoSalvarVista, BotaoAgrupar, Legenda } from "../vista-config";

const BAIRROS = ["Icoaraci", "Val-de-Cans", "Marambaia", "Pedreira", "Marco", "Umarizal", "Reduto", "Nazaré", "São Brás", "Campina", "Batista Campos", "Cidade Velha", "Jurunas", "Guamá"];
/** Visualizações que mostram tarefas e por isso têm a barra de filtros. */
export const VISTAS_DE_TAREFAS = ["lista", "tabela", "kanban", "calendario", "gantt", "galeria", "linha", "atividade", "carga", "mapamental", "equipe", "mapa"];

type Preferencias = { agrupar: string };
type ConfigDoLocal = { group: string; filtro: Filtro; subModo: ModoSubtarefas; ocultarMae: boolean; periodo: "month" | "week" };

function Cartaozinho({ t, dados }: { t: Task; dados: DadosLocal }) {
  return (
    <>
      <button type="button" onClick={() => dados.app.openTask(t.id)} className="block w-full text-left font-medium hover:text-link">{t.title}</button>
      <p className="text-xs text-faint">{t.list}</p>
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">{t.client ? <ClientTag id={t.client} /> : null}<PilulasDaTarefa task={t} /><Priority level={t.priority} /></div>
      <div className="mt-1.5 flex items-center justify-between text-xs text-muted"><span className="tabular-nums">{dm(t.due)}</span><span className="flex gap-1">{t.owners.map((o) => <Avatar key={o} name={o} size={20} />)}</span></div>
    </>
  );
}

function Gantt({ tarefas, abrir }: { tarefas: Task[]; abrir: (id: string) => void }) {
  const [desvio, setDesvio] = useState(0);
  const [dias, setDias] = useState(28);
  const de = addDays(TODAY, desvio - Math.round(dias / 4));
  const pos = (d: string) => Math.min(100, Math.max(0, (daysBetween(de, d) / dias) * 100));
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <IconButton icon={ChevronLeft} label="Período anterior" onClick={() => setDesvio(desvio - Math.round(dias / 2))} />
        <Button size="sm" onClick={() => setDesvio(0)}>Hoje</Button>
        <IconButton icon={ChevronRight} label="Próximo período" onClick={() => setDesvio(desvio + Math.round(dias / 2))} />
        <span className="w-36"><Select aria-label="Escala do Gantt" value={dias} onChange={(e) => setDias(Number(e.target.value))}><option value={14}>2 semanas</option><option value={28}>4 semanas</option><option value={84}>12 semanas</option></Select></span>
        <span className="text-muted">{dm(de)} a {dm(addDays(de, dias - 1))}</span>
      </div>
      <div className="overflow-x-auto rounded-xl border border-line bg-surface">
        <div className="min-w-[46rem]">
          {tarefas.map((t) => {
            const a = pos(t.start || t.due || TODAY), b = pos(addDays(t.due || t.start || TODAY, 1));
            return (
              <div key={t.id} className="flex items-center border-b border-line last:border-0">
                <button type="button" onClick={() => abrir(t.id)} className="w-56 shrink-0 truncate px-3 py-2 text-left hover:text-link">{t.title}</button>
                <div className="relative h-8 flex-1">
                  <span aria-hidden className="absolute inset-y-0 w-px bg-action" style={{ left: `${pos(TODAY)}%` }} />
                  <button type="button" onClick={() => abrir(t.id)} aria-label={`${t.title}: de ${dm(t.start)} a ${dm(t.due)}`} title={`${dm(t.start)} a ${dm(t.due)}`} className="absolute top-2 h-4 rounded" style={{ left: `${a}%`, width: `${Math.max(2, b - a)}%`, background: clientOf(t.client)?.color ?? "var(--s1)" }} />
                </div>
              </div>
            );
          })}
          {!tarefas.length ? <EmptyState title="Nenhuma tarefa" text="Nenhuma tarefa para os filtros escolhidos." /> : null}
        </div>
      </div>
    </div>
  );
}

function MapaMental({ local, dados, tarefas, soltas }: { local: Local; dados: DadosLocal; tarefas: Task[]; soltas: boolean }) {
  const ramo = "relative ml-4 border-l border-line-strong pl-3 before:absolute before:left-0 before:top-4 before:h-px before:w-3 before:bg-line-strong";
  const no = (t: Task, sub: boolean) => (
    <span className="my-0.5 inline-flex max-w-full items-center gap-2 rounded-lg border border-line bg-surface px-2 py-1">
      <StatusRing status={t.status} list={t.list} size={14} />
      <button type="button" onClick={() => dados.app.openTask(t.id)} className={sub ? "truncate text-left text-muted hover:text-link" : "truncate text-left hover:text-link"}>{t.title}</button>
    </span>
  );
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-surface p-3">
      <span className="rail-gradient inline-flex items-center gap-2 rounded-xl px-3 py-2 font-semibold text-white"><Network size={16} aria-hidden />{local.pasta ?? local.espaco}</span>
      <ul>
        {local.pastas.map((p) => (
          <li key={p.name} className={ramo}>
            {local.pasta ? null : <span className="my-1 inline-block rounded-lg bg-subtle px-2 py-1 font-semibold">{p.name}</span>}
            <ul>
              {p.lists.map((l) => (
                <li key={l} className={ramo}>
                  <details>
                    <summary className="cursor-pointer py-1 font-medium">{l} <span className="text-xs text-faint">{tarefas.filter((t) => t.list === l && (soltas || !t.parent)).length}</span></summary>
                    <ul>{tarefas.filter((t) => t.list === l && (soltas || !t.parent)).map((t) => <li key={t.id} className={ramo}>{no(t, false)}{soltas ? null : <ul>{dados.app.childrenOf(t.id).map((c) => <li key={c.id} className={ramo}>{no(c, true)}</li>)}</ul>}</li>)}</ul>
                  </details>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** O bairro de cada tarefa é o mesmo que se marca no Mapa da lista dela. */
function Mapa({ dados, tarefas }: { dados: DadosLocal; tarefas: Task[] }) {
  useVersion();
  const onde = (t: Task) => read<Record<string, string>>(`mapa:${t.list}`, {})[t.id] ?? "";
  const grupos = [...BAIRROS, ""].map((b) => ({ b, lista: tarefas.filter((t) => onde(t) === b) })).filter((g) => g.lista.length);
  if (!grupos.length) return <div className="rounded-xl border border-line bg-surface"><EmptyState title="Nenhuma tarefa" text="Nenhuma tarefa para os filtros escolhidos." /></div>;
  return (
    <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(18rem,1fr))" }}>
      {grupos.map((g) => (
        <Card key={g.b} title={g.b || "Sem local"} action={<span className="text-xs text-muted">{g.lista.length}</span>}>
          <ul className="flex max-h-72 flex-col gap-2 overflow-y-auto">
            {g.lista.map((t) => (
              <li key={t.id} className="flex flex-col gap-1">
                <button type="button" onClick={() => dados.app.openTask(t.id)} className="truncate text-left hover:text-link">{t.title}</button>
                <Select aria-label={`Bairro de ${t.title}`} value={g.b} onChange={(e) => update<Record<string, string>>(`mapa:${t.list}`, {}, (m) => ({ ...m, [t.id]: e.target.value }))}><option value="">Sem local</option>{BAIRROS.map((s) => <option key={s}>{s}</option>)}</Select>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}

/** Barra de filtros + a visualização de tarefas escolhida. */
export function VistaDeTarefas({ vista, local, dados, chave }: { vista: string; local: Local; dados: DadosLocal; chave: string }) {
  const { app } = dados;
  const toast = useToast();
  const tipo = tipoDaVista(vista);
  const [busca, setBusca] = useState("");
  const [legado] = useState<Preferencias>(() => load<Preferencias>(`local-pref:${chave}`, { agrupar: "status" }));
  const [legadoSub] = usePrefSubtarefas(`local:${chave}`);
  // Cada visualização guarda o seu agrupamento, filtros e subtarefas.
  const v = useVista<ConfigDoLocal>(`local:${chave}|${vista}`, {
    group: tipo === "lista" ? legado.agrupar : tipo === "kanban" ? "status" : tipo === "calendario" ? "cliente" : "",
    filtro: filtroVazio({ concluidas: true, subtarefas: false }), subModo: legadoSub.modo, ocultarMae: legadoSub.ocultarMae, periodo: "month",
  });
  const { group, filtro: f, periodo: modo } = v.config;
  const setF = (filtro: Filtro) => v.mudar({ filtro });
  const pref: PrefSubtarefas = { modo: v.config.subModo, ocultarMae: v.config.ocultarMae };
  const [abertas, setAbertas] = useState<string[]>([]);
  const separadas = subtarefasSoltas(pref);
  const q = busca.trim().toLocaleLowerCase("pt-BR");
  const bate = (t: Task) => !q || t.title.toLocaleLowerCase("pt-BR").includes(q) || (!separadas && app.childrenOf(t.id).some((c) => c.title.toLocaleLowerCase("pt-BR").includes(q)));
  const passam = filtrar(dados.tarefas, { ...f, subtarefas: true }, TODAY).filter(bate);
  const ids = new Set(passam.map((t) => t.id));
  const emArvore = tipo === "lista" || tipo === "tabela" || tipo === "tarefas";
  // Lista e tabela abrem as subtarefas dentro da tarefa; as outras mostram cada item conforme a exibição escolhida.
  const todas = emArvore && !separadas ? passam.filter((t) => !t.parent) : itensComSubtarefas(dados.tarefas, app.childrenOf, pref, (t) => ids.has(t.id));

  const subsDe = (t: Task) => app.childrenOf(t.id).filter((c) => f.concluidas || !concluida(c));
  const aberta = (t: Task) => abertas.includes(t.id) !== (pref.modo === "expandidas");
  const alternar = (t: Task) => setAbertas((a) => (a.includes(t.id) ? a.filter((x) => x !== t.id) : [...a, t.id]));
  const temStatus = (t: Task, s: string) => app.statusesOf(t.list).some((x) => x.id === s);
  const mudarStatus = (id: string, s: string) => {
    const t = app.allTasks.find((x) => x.id === id);
    if (!t) return;
    if (!temStatus(t, s)) { toast(`A lista ${t.list} não tem o status “${dados.rotulo("status", s)}”.`); return; }
    app.patchTask(id, { status: s as StatusId }, `mudou o status para ${dados.rotulo("status", s)}`);
  };
  const criar = (lista: string, parte: Partial<Task> = {}) => app.openTask(app.addTask({ title: "Nova tarefa", list: lista, client: f.cliente || (app.client === "all" ? "" : app.client), ...parte }));

  const tree = {
    childrenOf: (t: Task) => (separadas || t.parent ? [] : subsDe(t)), isOpen: (t: Task) => !separadas && aberta(t), toggle: alternar,
    leading: (t: Task) => <StatusPicker status={t.status} label={`Status de ${t.title}`} list={t.list} onChange={(v) => mudarStatus(t.id, v)} />,
  };
  const base = taskColumns(["cliente", "status", "prioridade", "vence", "responsavel"], dados.status.map((s) => s.id));
  const titulo: Column<Task> = separadas ? { ...base[0], render: (t) => <span className="block py-1">{t.title}<NomeDaMae task={t} /></span> } : base[0];
  const colunaLista: Column<Task> = { id: "lista", name: "Lista", width: "11rem", render: (t) => <button type="button" onClick={(e) => { e.stopPropagation(); app.navigate("lista", t.list); }} className="truncate text-left text-muted hover:text-link">{t.list}</button>, sort: (t) => t.list };
  const colunas: Column<Task>[] = [titulo, colunaLista, ...base.slice(1)];
  const colunasDaTabela: Column<Task>[] = [...colunas, ...dados.campos.map((c): Column<Task> => ({ id: c.id, name: c.name, width: "11rem", render: (t) => (app.setupOf(t.list).fields.includes(c.id) ? <FieldValue field={c} task={t} /> : <span className="text-faint">—</span>), sort: (t) => dados.ctx.valor(t.id, c.id) }))];

  const opcoesDeGrupo: [string, string][] = [...dados.dimensoes.filter((d) => d[0] !== "data"), ["", "Sem agrupamento"]];
  const grupos = group ? agrupar(todas, group, dados.ctx, { ordem: dados.ordem(group) }) : [{ chave: "", tarefas: todas }];
  const grupoDe = (t: Task) => grupos.find((g) => g.tarefas.some((x) => x.id === t.id))?.chave ?? "";
  const corDoGrupo = (k: string) => dados.cor(group, k, grupos.findIndex((g) => g.chave === k));
  // No quadro o agrupamento define as colunas.
  const chaves = group === "status" ? dados.status.map((s) => s.id) : [...new Set([...(group === "prioridade" || group === "responsavel" || group.startsWith("campo:") ? dados.ordem(group) : []), ...grupos.map((g) => g.chave)])];
  const moverNoQuadro = (id: string, k: string) => {
    const nome = dados.rotulo(group, k);
    if (group === "status") mudarStatus(id, k);
    else if (group === "prioridade" && k) app.patchTask(id, { priority: k as Task["priority"] }, `mudou a prioridade para ${nome}`);
    else if (group === "responsavel") app.patchTask(id, { owners: k ? [k] : [] }, `mudou o responsável para ${nome}`);
    else if (group === "cliente") app.patchTask(id, { client: k }, `mudou o cliente para ${nome}`);
    else if (group.startsWith("campo:")) app.setValue(id, group.slice(6), k);
    else toast("Neste agrupamento os cartões não mudam de coluna.");
  };
  const criarNoGrupo = (k: string) => {
    const l = listaPara(group === "status" ? k : undefined);
    if (group === "lista" && k) criar(k);
    else if (l) criar(l, group === "status" ? { status: k as StatusId } : group === "prioridade" && k ? { priority: k as Task["priority"] } : group === "responsavel" ? { owners: k ? [k] : [] } : group === "cliente" ? { client: k } : {});
  };
  const vazio = <div className="rounded-xl border border-line bg-surface"><EmptyState title="Nenhuma tarefa" text={dados.tarefas.length ? "Mude os filtros ou o cliente." : "Ainda não há tarefas aqui dentro."} /></div>;

  const escolha = (rotulo: string, valor: string, opcoes: [string, string][], parte: (v: string) => Partial<Filtro>) => (
    <span className="w-40 max-sm:w-[calc(50%-0.25rem)]"><Select aria-label={rotulo} value={valor} onChange={(e) => setF({ ...f, ...parte(e.target.value) })}>{opcoes.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</Select></span>
  );
  const menuDeListas = (parte: Partial<Task> = {}) => (
    <Popover label="Nova tarefa em qual lista" role="menu" align="end" className="max-h-72 overflow-y-auto" trigger={(p) => <Button {...p} variant="primary" icon={Plus}>Tarefa</Button>}>
      {(close) => <><MenuLabel>Criar em qual lista?</MenuLabel>{local.listas.map((l) => <MenuItem key={l} onSelect={() => { close(); criar(l, parte); }}>{l}</MenuItem>)}{!local.listas.length ? <MenuItem onSelect={() => { close(); app.navigate("espacos"); }}>Criar uma lista primeiro</MenuItem> : null}</>}
    </Popover>
  );
  /** Coluna do quadro: cria na lista filtrada ou na primeira que tem aquele status. */
  const listaPara = (status?: string) => (f.lista || local.listas.find((l) => !status || app.statusesOf(l).some((s) => s.id === status)));

  /** As visualizações que, agrupadas, se repetem uma vez por grupo. */
  const visao = (tarefas: Task[]) => (
    <>
      {tipo === "equipe" ? <Board columns={[...PEOPLE, ""].map((p) => ({ id: p, label: p || "Sem responsável", name: p || "Sem responsável" }))} items={tarefas} colOf={(t) => t.owners[0] ?? ""} onMove={(id, p) => app.patchTask(id, { owners: p ? [p] : [] }, p ? `passou a tarefa para ${p}` : "tirou o responsável")} onAdd={(p) => { const l = listaPara(); if (l) criar(l, { owners: p ? [p] : [] }); }} render={(t) => <Cartaozinho t={t} dados={dados} />} /> : null}
      {tipo === "gantt" ? <Gantt tarefas={tarefas} abrir={app.openTask} /> : null}
      {tipo === "galeria" ? (tarefas.length ? (
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(14rem,1fr))" }}>
          {tarefas.map((t) => {
            const arte = t.post?.media?.find((m) => m.url) ?? t.attachments.find((a) => a.url && /^(image|video)/.test(a.type ?? ""));
            return (
              <article key={t.id} className="overflow-hidden rounded-xl border border-line bg-surface">
                <button type="button" onClick={() => app.openTask(t.id)} aria-label={`Abrir ${t.title}`} className="block h-40 w-full text-left">
                  {arte?.url ? (arte.type?.startsWith("video") ? <video src={arte.url} muted className="size-full object-cover" /> : <img src={arte.url} alt={`Arte de ${t.title}`} className="size-full object-cover" />)
                    : <span className="flex size-full items-end p-3 text-white" style={{ background: `linear-gradient(140deg, ${clientOf(t.client)?.color ?? "#d9246d"}, #1c1d22 130%)` }}><span className="text-xs">{t.list}, sem arte</span></span>}
                </button>
                <div className="flex flex-col gap-1.5 p-3"><p className="font-medium">{t.title}</p><div className="flex flex-wrap gap-1.5">{t.client ? <ClientTag id={t.client} /> : null}<StatusPill status={t.status} list={t.list} /></div></div>
              </article>
            );
          })}
        </div>
      ) : vazio) : null}
      {tipo === "linha" ? <ExtraView id="linha" list="" tasks={tarefas} /> : null}
      {tipo === "carga" ? (
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(18rem,1fr))" }}>{PEOPLE.map((p) => {
          const minhas = tarefas.filter((t) => t.owners.includes(p) && !concluida(t));
          return (
            <Card key={p} title={p} action={<span className="text-xs text-muted">{minhas.length} {minhas.length === 1 ? "aberta" : "abertas"}</span>}>
              <Progress value={Math.min(100, minhas.length * 20)} label={`Carga de ${p}`} />
              {minhas.length > 5 ? <p className="mt-1 text-bad">Acima da capacidade</p> : null}
              <ul className="mt-2 flex max-h-72 flex-col gap-1 overflow-y-auto">{minhas.map((t) => <li key={t.id} className="flex items-center gap-2"><button type="button" onClick={() => app.openTask(t.id)} className="min-w-0 flex-1 truncate text-left hover:text-link">{t.title}</button><span className={atrasada(t, TODAY) ? "text-xs font-semibold text-bad" : "text-xs text-faint"}>{dm(t.due)}</span></li>)}</ul>
            </Card>
          );
        })}</div>
      ) : null}
      {tipo === "atividade" ? <Card title="Atividade">{atividadeDe(tarefas, dados)}</Card> : null}
      {tipo === "mapamental" ? <MapaMental local={local} dados={dados} tarefas={tarefas} soltas={separadas} /> : null}
      {tipo === "mapa" ? <Mapa dados={dados} tarefas={tarefas} /> : null}
    </>
  );

  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Filtros" className="flex flex-wrap items-center gap-2">
        <BotaoAgrupar valor={group} opcoes={opcoesDeGrupo.filter(([id]) => id || tipo !== "kanban")} mudar={(group) => v.mudar({ group })} />
        {escolha("Filtrar por cliente", f.cliente ?? "", [["", "Todos os clientes"], ...CLIENTS.map((c): [string, string] => [c.id, c.name])], (v) => ({ cliente: v }))}
        {escolha("Filtrar por status", f.status ?? "", [["", "Todos os status"], ...dados.status.map((s): [string, string] => [s.id, s.name])], (v) => ({ status: v }))}
        {escolha("Filtrar por lista", f.lista ?? "", [["", "Todas as listas"], ...local.listas.map((l): [string, string] => [l, l])], (v) => ({ lista: v }))}
        {escolha("Filtrar por responsável", f.responsavel ?? "", [["", "Toda a equipe"], ...PEOPLE.map((p): [string, string] => [p, p])], (v) => ({ responsavel: v }))}
        {escolha("Filtrar por prioridade", f.prioridade ?? "", [["", "Toda prioridade"], ...PRIORITIES], (v) => ({ prioridade: v }))}
        {dados.etiquetas.length ? escolha("Filtrar por etiqueta", f.etiqueta ?? "", [["", "Todas as etiquetas"], ...dados.etiquetas.map((e): [string, string] => [e, e])], (v) => ({ etiqueta: v })) : null}
        {escolha("Filtrar por prazo", f.periodo ?? "", PERIODOS.map((p) => [p, NOME_PERIODO[p]]), (v) => ({ periodo: v as Filtro["periodo"] }))}
        <label className="flex min-h-8 items-center gap-1.5"><input type="checkbox" checked={f.concluidas} onChange={(e) => setF({ ...f, concluidas: e.target.checked })} className="size-4 accent-[var(--action)]" />Concluídas</label>
        <label className="flex min-h-8 items-center gap-1.5"><input type="checkbox" checked={f.responsavel === ME} onChange={(e) => setF({ ...f, responsavel: e.target.checked ? ME : "" })} className="size-4 accent-[var(--action)]" />Só minhas</label>
        <BotaoSubtarefas pref={pref} mudar={(m) => { setAbertas([]); v.mudar({ subModo: m.modo ?? pref.modo, ocultarMae: m.ocultarMae ?? pref.ocultarMae }); }} />
        <span className="ml-auto flex items-center gap-2 max-sm:w-full">
          {tipo === "calendario" ? <span className="w-28"><Select aria-label="Período do calendário" value={modo} onChange={(e) => v.mudar({ periodo: e.target.value as "month" | "week" })}><option value="month">Mês</option><option value="week">Semana</option></Select></span> : null}
          <SearchInput aria-label="Buscar tarefa" placeholder="Buscar tarefa" className="w-44 max-sm:flex-1" value={busca} onChange={(e) => setBusca(e.target.value)} />
          {menuDeListas()}
        </span>
      </div>

      {emArvore ? (todas.length ? <div className={group ? "overflow-x-auto" : undefined}><div className={group ? "flex flex-col gap-4" : undefined}>
      {group ? <Table limpo cabecalho="so" label="Colunas" tree={tree} columns={tipo === "tabela" ? colunasDaTabela : tipo === "tarefas" ? base : colunas} rows={todas} /> : null}
      {grupos.map((g, i) => {
        const colunasDaVista = tipo === "tabela" ? colunasDaTabela : tipo === "tarefas" ? base : colunas;
        const tabela = <Table limpo cabecalho={group ? "sem" : undefined} label={group ? `Tarefas: ${g.chave || "todas"}` : "Tarefas"} tree={tree} columns={colunasDaVista} rows={g.tarefas} onOpen={(t) => app.openTask(t.id)} />;
        return !group ? <div key="todas">{tabela}</div> : (
          <details key={group + g.chave} className="group/g" open>
            <summary className="flex min-h-8 cursor-pointer list-none items-center gap-2 pl-3">
              <ChevronDown size={14} aria-hidden className="shrink-0 -rotate-90 text-muted group-open/g:rotate-0" />
              <span aria-hidden className="size-2.5 rounded-full" style={{ background: dados.cor(group, g.chave, i) }} />
              <span className="font-semibold">{dados.rotulo(group, g.chave)}</span><span className="text-xs text-faint">{g.tarefas.length}</span>
            </summary>
            {tabela}
          </details>
        );
      })}
      </div></div> : vazio) : null}
      {tipo === "kanban" ? <Board columns={chaves.map((k) => ({ id: k, label: dados.rotulo(group, k), name: group === "status" ? <StatusPill status={k} list={listaPara(k)} /> : dados.rotulo(group, k) }))} items={todas} colOf={grupoDe} onMove={moverNoQuadro} onAdd={criarNoGrupo} render={(t) => <Cartaozinho t={t} dados={dados} />} /> : null}
      {tipo === "calendario" ? (
        <>
          {group ? <Legenda titulo={opcoesDeGrupo.find(([id]) => id === group)?.[1] ?? ""} itens={grupos.filter((g) => g.tarefas.some((t) => t.due)).map((g) => ({ id: g.chave, nome: dados.rotulo(group, g.chave), cor: corDoGrupo(g.chave) }))} /> : null}
          <Calendar mode={modo} items={todas.filter((t) => t.due).map((t) => ({ id: t.id, date: t.due, title: t.title, color: group ? corDoGrupo(grupoDe(t)) : clientOf(t.client)?.color, onClick: () => app.openTask(t.id) }))} />
        </>
      ) : null}
      {!emArvore && tipo !== "kanban" && tipo !== "calendario" ? (group && todas.length ? grupos.map((g) => (
        <details key={group + g.chave} open>
          <summary className="mb-1.5 flex min-h-8 items-center gap-2"><span aria-hidden className="size-2.5 rounded-full" style={{ background: corDoGrupo(g.chave) }} /><span className="font-semibold">{dados.rotulo(group, g.chave)}</span><span className="text-xs text-faint">{g.tarefas.length}</span></summary>
          {visao(g.tarefas)}
        </details>
      )) : visao(todas)) : null}
      <AvisoSalvarVista aberto={v.perguntar} salvar={() => { v.salvar(); toast("Visualização salva."); }} reverter={v.reverter} dispensar={v.dispensar} />
    </div>
  );
}

function atividadeDe(tarefas: Task[], dados: DadosLocal) {
  const itens = tarefas.flatMap((t) => [...t.history, ...t.comments.map((c) => ({ ...c, text: `comentou: ${c.text}` }))].map((h) => ({ ...h, t })))
    .sort((a, b) => Number(b.when === "agora") - Number(a.when === "agora") || dados.ctx.criada(b.t.id).localeCompare(dados.ctx.criada(a.t.id))).slice(0, 50);
  if (!itens.length) return <p className="text-muted">Sem atividade.</p>;
  return <ol className="flex flex-col divide-y divide-line">{itens.map((h, i) => <li key={i} className="flex items-start gap-2 py-2"><Avatar name={h.who} /><p className="min-w-0 flex-1"><strong>{h.who}</strong> {h.text} em <button type="button" onClick={() => dados.app.openTask(h.t.id)} className="text-link hover:underline">{h.t.title}</button></p><span className="text-xs text-faint">{h.when}</span></li>)}</ol>;
}
