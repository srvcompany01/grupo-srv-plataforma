"use client";

import { DeleteButton } from "@/components/blocks";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { FIXED_STATUS, type StatusDef } from "@/lib/lists";
import { Button, IconButton } from "../ui/button";
import { Dialog } from "../ui/dialog";
import { Input, Switch } from "../ui/field";
import { BotaoCor } from "../ui/seletor-cor";
import { StatusRing } from "../ui/status-ring";
import { useApp } from "./app-context";

/** Ponto de partida do seletor para quem ainda usa uma das cores nomeadas. */
const HEX: Record<StatusDef["color"], string> = { gray: "#6b7280", blue: "#2563eb", indigo: "#4f46e5", violet: "#7c3aed", pink: "#db2777", red: "#dc2626", orange: "#ea580c", amber: "#d97706", brown: "#92400e", green: "#16a34a", teal: "#0d9488" };

export function StatusConfig({ open, onClose, list }: { open: boolean; onClose: () => void; list?: string }) {
  const app = useApp();
  const own = list ? app.setupOf(list).statuses : undefined;
  const statuses = own ?? app.statuses;
  const setStatuses = (next: StatusDef[]) => {
    if (!own || !list) { app.setStatuses(next); return; }
    // Quem estava num status excluído volta para o anterior.
    app.allTasks.filter((t) => t.list === list && !next.some((s) => s.id === t.status)).forEach((t) => {
      const before = statuses.slice(0, statuses.findIndex((s) => s.id === t.status)).reverse().find((s) => next.some((n) => n.id === s.id));
      app.patchTask(t.id, { status: before?.id ?? next[0].id });
    });
    app.setSetup(list, { statuses: next });
  };
  const last = statuses.length - 1;
  const patch = (id: string, p: Partial<StatusDef>) => setStatuses(statuses.map((s) => (s.id === id ? { ...s, ...p } : s)));
  const move = (i: number, step: number) => { const next = [...statuses]; [next[i], next[i + step]] = [next[i + step], next[i]]; setStatuses(next); };
  const add = () => setStatuses([...statuses.slice(0, last), { id: `s${Date.now()}`, name: "Novo status", color: "blue" }, statuses[last]]);
  return (
    <Dialog open={open} onClose={onClose} title="Status das tarefas" footer={<Button variant="primary" onClick={onClose}>Concluir</Button>}>
      <p className="mb-3 text-muted">A rodinha começa vazia no primeiro status, enche a cada etapa e fica completa no último.</p>
      {list ? <div className="mb-3"><Switch label={`Usar status próprios em “${list}”`} checked={!!own} onChange={(v) => app.setSetup(list, { statuses: v ? app.statuses.map((s) => ({ ...s })) : undefined })} /></div> : null}
      <p className="mb-2 text-xs text-faint">{own ? "As mudanças abaixo valem só para esta lista." : "As mudanças abaixo valem para todas as listas que usam o padrão."}</p>
      <ul className="flex flex-col gap-2">
        {statuses.map((s, i) => (
          <li key={s.id} className="flex flex-wrap items-center gap-2">
            <StatusRing status={s.id} size={18} list={list} />
            <Input aria-label={`Nome do status ${i + 1}`} value={s.name} onChange={(e) => patch(s.id, { name: e.target.value })} className="!w-auto min-w-28 flex-1" />
            <BotaoCor rotulo={`Cor de ${s.name}`} cor={s.cor ?? HEX[s.color]} aparencia={s.aparencia} aoConcluir={(cor, aparencia) => patch(s.id, { cor, aparencia: aparencia ?? undefined })} />
            <span className="flex">
              <IconButton icon={ArrowUp} label={`Subir ${s.name}`} size={14} disabled={i <= 1 || i === last} onClick={() => move(i, -1)} className="disabled:opacity-30" />
              <IconButton icon={ArrowDown} label={`Descer ${s.name}`} size={14} disabled={i === 0 || i >= last - 1} onClick={() => move(i, 1)} className="disabled:opacity-30" />
              <DeleteButton label={`Excluir ${s.name}`} size={14} disabled={FIXED_STATUS.includes(s.id)} className="disabled:opacity-30" onConfirm={() => setStatuses(statuses.filter((x) => x.id !== s.id))} />
            </span>
          </li>
        ))}
      </ul>
      <Button icon={Plus} className="mt-3" onClick={add}>Adicionar status</Button>
      <p className="mt-2 text-xs text-faint">O primeiro e o último ficam fixos nas pontas. “Em aprovação” não pode ser excluído porque o portal do cliente usa esse status.</p>
    </Dialog>
  );
}
