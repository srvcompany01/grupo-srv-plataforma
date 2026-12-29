"use client";

/** A exibição das subtarefas, igual em todas as visualizações. A escolha fica guardada neste navegador, por lista. */
import { CornerDownRight, ListTree } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { itensComSubtarefas, subtarefasSoltas, type ModoSubtarefas, type PrefSubtarefas } from "@/dominio/subtarefas";
import type { Task } from "@/lib/example";
import { IconButton } from "@/components/ui/button";
import { MenuItem, MenuSeparator, Popover } from "@/components/ui/menu";
import { useApp } from "@/components/shell/app-context";
import { Table, type Column, type Tree } from "@/components/blocks";

export const SUB_MODES: [ModoSubtarefas, string][] = [["recolhidas", "Subtarefas recolhidas"], ["expandidas", "Subtarefas expandidas"], ["tarefas", "Ver subtarefas como tarefas"]];

export function usePrefSubtarefas(chave: string, modoPadrao: ModoSubtarefas = "recolhidas"): [PrefSubtarefas, (m: Partial<PrefSubtarefas>) => void] {
  const onde = `grupo-srv:subtarefas:${chave}`;
  const ler = useCallback((): PrefSubtarefas => {
    try {
      const x = JSON.parse(window.localStorage.getItem(onde) ?? "null") as Partial<PrefSubtarefas> | null;
      return { modo: SUB_MODES.some(([m]) => m === x?.modo) ? x!.modo! : modoPadrao, ocultarMae: x?.ocultarMae === true };
    } catch { return { modo: modoPadrao, ocultarMae: false }; }
  }, [onde, modoPadrao]);
  const [estado, setEstado] = useState<{ onde: string; pref: PrefSubtarefas } | null>(null);
  useEffect(() => { setEstado({ onde, pref: ler() }); }, [onde, ler]);
  const pref = estado?.onde === onde ? estado.pref : { modo: modoPadrao, ocultarMae: false };
  const mudar = (m: Partial<PrefSubtarefas>) => {
    const proxima = { ...pref, ...m };
    setEstado({ onde, pref: proxima });
    try { window.localStorage.setItem(onde, JSON.stringify(proxima)); } catch { /* vale só até recarregar */ }
  };
  return [pref, mudar];
}

export function OpcoesSubtarefas({ pref, mudar, fechar }: { pref: PrefSubtarefas; mudar: (m: Partial<PrefSubtarefas>) => void; fechar: () => void }) {
  return (
    <>
      {SUB_MODES.map(([m, n]) => <MenuItem key={m} checked={pref.modo === m} onSelect={() => { fechar(); mudar({ modo: m }); }}>{n}</MenuItem>)}
      <MenuSeparator />
      <MenuItem checked={pref.ocultarMae} onSelect={() => { fechar(); mudar({ ocultarMae: !pref.ocultarMae }); }}>Ocultar tarefa-mãe</MenuItem>
    </>
  );
}

export function BotaoSubtarefas({ pref, mudar }: { pref: PrefSubtarefas; mudar: (m: Partial<PrefSubtarefas>) => void }) {
  return (
    <Popover label="Exibição das subtarefas" role="menu" trigger={(p) => <IconButton {...p} icon={ListTree} label="Exibição das subtarefas" active={pref.modo !== "recolhidas" || pref.ocultarMae} />}>
      {(close) => <OpcoesSubtarefas pref={pref} mudar={mudar} fechar={close} />}
    </Popover>
  );
}

/** Nome da tarefa-mãe, mostrado junto da subtarefa quando ela aparece sozinha. */
export function NomeDaMae({ task }: { task: Task }) {
  const app = useApp();
  const mae = task.parent ? app.allTasks.find((x) => x.id === task.parent) : undefined;
  return mae ? <span className="flex items-center gap-1 text-xs font-normal text-muted"><CornerDownRight size={11} aria-hidden />{mae.title}</span> : null;
}

/** Tabela de tarefas (pasta, espaço) com a mesma exibição de subtarefas das listas. `tasks` são as tarefas principais. */
export function TabelaDeTarefas({ chave, label, columns, tasks, empty }: { chave: string; label: string; columns: Column<Task>[]; tasks: Task[]; empty?: string }) {
  const app = useApp();
  const [pref, mudar] = usePrefSubtarefas(chave);
  const [trocadas, setTrocadas] = useState<string[]>([]);
  const soltas = subtarefasSoltas(pref);
  const todas = [...tasks, ...tasks.flatMap((t) => app.childrenOf(t.id))];
  const rows = soltas ? itensComSubtarefas(todas, app.childrenOf, pref) : tasks;
  const tree: Tree<Task> | undefined = soltas ? undefined : {
    childrenOf: (t) => (t.parent ? [] : app.childrenOf(t.id)), isOpen: (t) => trocadas.includes(t.id) !== (pref.modo === "expandidas"),
    toggle: (t) => setTrocadas((l) => (l.includes(t.id) ? l.filter((x) => x !== t.id) : [...l, t.id])), leading: () => null,
  };
  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-end"><BotaoSubtarefas pref={pref} mudar={(m) => { setTrocadas([]); mudar(m); }} /></div>
      <Table label={label} tree={tree} rows={rows} onOpen={(t) => app.openTask(t.id)} empty={empty}
        columns={soltas ? columns.map((c) => (c.id === "titulo" ? { ...c, render: (t: Task) => <span className="block py-1">{t.title}<NomeDaMae task={t} /></span> } : c)) : columns} />
    </div>
  );
}
