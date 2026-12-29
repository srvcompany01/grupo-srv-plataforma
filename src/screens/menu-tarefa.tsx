"use client";

/**
 * Botão direito numa tarefa (linha da lista ou cartão do quadro, marcados com `data-tarefa`).
 * É por aqui que uma tarefa sem etiqueta ganha a primeira.
 */
import { ArrowUpRight, Pencil, Plus, Tag } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Task } from "@/lib/example";
import { Flutuante } from "@/components/ui/flutuante";
import { MenuItem } from "@/components/ui/menu";
import { useApp } from "@/components/shell/app-context";
import { PainelDaTarefa } from "./etiquetas";

export function MenuDaTarefa({ renomear, subtarefa }: { renomear: (t: Task) => void; subtarefa: (t: Task) => void }) {
  const app = useApp();
  const ref = useRef<HTMLSpanElement>(null);
  const [onde, setOnde] = useState<{ id: string; x: number; y: number; etiquetas: boolean } | null>(null);
  useEffect(() => {
    const abrir = (e: MouseEvent) => {
      const alvo = e.target as HTMLElement;
      if (alvo.closest('input:not([type="checkbox"]), textarea')) return;
      const id = alvo.closest<HTMLElement>("[data-tarefa]")?.dataset.tarefa;
      if (!id) return;
      e.preventDefault();
      setOnde({ id, x: e.clientX, y: e.clientY, etiquetas: false });
    };
    document.addEventListener("contextmenu", abrir);
    return () => document.removeEventListener("contextmenu", abrir);
  }, []);
  const task = onde ? app.allTasks.find((t) => t.id === onde.id) : undefined;
  if (!onde || !task) return null;
  const fechar = () => setOnde(null);
  const fazer = (fn: () => void) => () => { fechar(); fn(); };
  return (
    <>
      <span ref={ref} aria-hidden style={{ position: "fixed", left: onde.x, top: onde.y, width: 0, height: 0 }} />
      <Flutuante key={`${onde.x},${onde.y},${onde.etiquetas}`} ancora={ref} aberto fechar={fechar} label={onde.etiquetas ? "Etiquetas" : `Ações de ${task.title}`} role={onde.etiquetas ? "dialog" : "menu"}>
        {onde.etiquetas ? <PainelDaTarefa task={task} /> : (
          <>
            <MenuItem icon={ArrowUpRight} onSelect={fazer(() => app.openTask(task.id))}>Abrir tarefa</MenuItem>
            <MenuItem icon={Pencil} onSelect={fazer(() => renomear(task))}>Renomear</MenuItem>
            {task.parent ? null : <MenuItem icon={Plus} onSelect={fazer(() => subtarefa(task))}>Adicionar subtarefa</MenuItem>}
            <MenuItem icon={Tag} onSelect={() => setOnde({ ...onde, etiquetas: true })}>{task.tags.length ? "Etiquetas" : "Adicionar etiqueta"}</MenuItem>
          </>
        )}
      </Flutuante>
    </>
  );
}
