"use client";

import { CornerDownLeft } from "lucide-react";
import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { CLIENTS } from "@/lib/example";
import { SCREENS } from "@/lib/screens";
import { cn } from "@/lib/cn";
import { ClientDot, Kbd } from "../ui/badge";
import { Dialog } from "../ui/dialog";
import { useApp } from "./app-context";

const plain = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const app = useApp();
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);
  const id = useId();
  useEffect(() => { if (open) { setQuery(""); setAt(0); } }, [open]);

  const q = plain(query.trim());
  const results = [
    ...SCREENS.filter((s) => !s.adminOnly || app.role === "Administrador").map((s) => ({ key: s.id, group: "Telas", name: s.name, run: () => app.navigate(s.id), dot: null as string | null })),
    ...app.tasks.map((t) => ({ key: t.id, group: "Tarefas (exemplo)", name: t.title, run: () => app.openTask(t.id), dot: t.client })),
    ...CLIENTS.map((c) => ({ key: c.id, group: "Clientes (exemplo)", name: c.name, run: () => { app.setClient(c.id); app.navigate("pagina-do-cliente"); }, dot: c.id })),
  ].filter((r) => plain(r.name).includes(q)).slice(0, q ? 12 : 8);

  const run = (i: number) => { const r = results[i]; if (!r) return; onClose(); r.run(); };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = (at + (e.key === "ArrowDown" ? 1 : -1) + results.length) % Math.max(1, results.length);
      setAt(next);
      document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: "nearest" });
    }
    if (e.key === "Enter") { e.preventDefault(); run(at); }
  };

  return (
    <Dialog open={open} onClose={onClose} title="Busca rápida" variant="top" bare>
      <input autoFocus role="combobox" aria-expanded="true" aria-controls={`${id}-list`} aria-activedescendant={results[at] ? `${id}-${at}` : undefined} aria-label="Buscar telas, tarefas e clientes"
        placeholder="Buscar telas, tarefas e clientes" value={query} onChange={(e) => { setQuery(e.target.value); setAt(0); }} onKeyDown={onKeyDown}
        className="h-12 w-full border-b border-line bg-transparent px-4 text-lg outline-none placeholder:text-faint focus-visible:outline-none" />
      <ul id={`${id}-list`} role="listbox" aria-label="Resultados" className="max-h-[50dvh] overflow-y-auto p-1.5">
        {results.map((r, i) => (
          <li key={r.group + r.key} role="presentation">
            {i === 0 || results[i - 1].group !== r.group ? <div className="px-2 pb-1 pt-2 text-xs font-medium text-faint">{r.group}</div> : null}
            <div id={`${id}-${i}`} role="option" aria-selected={i === at} onClick={() => run(i)} onPointerMove={() => setAt(i)}
              className={cn("flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2", i === at && "bg-tint text-tint-ink")}>
              {r.dot ? <ClientDot id={r.dot} /> : null}
              <span className="min-w-0 flex-1 truncate">{r.name}</span>
              {i === at ? <CornerDownLeft size={14} aria-hidden /> : null}
            </div>
          </li>
        ))}
      </ul>
      {results.length === 0 ? <p className="px-4 pb-4 text-muted">Nada encontrado para “{query}”.</p> : null}
      <div className="flex gap-3 border-t border-line px-4 py-2 text-xs text-faint max-md:hidden">
        <span><Kbd>↑</Kbd> <Kbd>↓</Kbd> navegar</span><span><Kbd>Enter</Kbd> abrir</span><span><Kbd>Esc</Kbd> fechar</span>
      </div>
    </Dialog>
  );
}
