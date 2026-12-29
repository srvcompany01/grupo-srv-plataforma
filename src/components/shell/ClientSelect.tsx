"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { CLIENTS } from "@/lib/example";
import { cn } from "@/lib/cn";
import { ClientDot } from "../ui/badge";
import { SearchInput } from "../ui/field";
import { MenuItem, Popover } from "../ui/menu";
import { useApp } from "./app-context";

/** A única forma de escolher cliente na plataforma: uma caixa seletora. */
export function ClientSelect({ className }: { className?: string }) {
  const { client, setClient } = useApp();
  const [query, setQuery] = useState("");
  const current = CLIENTS.find((c) => c.id === client);
  const options = [{ id: "all", name: "Todos os clientes" }, ...CLIENTS].filter((c) => c.name.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <Popover label="Escolher cliente" full className="w-64 max-md:w-auto"
      trigger={(p) => (
        <button type="button" {...p} className={cn("flex h-8 w-full items-center gap-2 rounded-lg border border-line-strong bg-surface px-2.5 text-left hover:bg-hover max-md:h-10", className)}>
          <ClientDot id={client} />
          <span className="min-w-0 flex-1 truncate font-medium"><span className="sr-only">Cliente: </span>{current?.name ?? "Todos os clientes"}</span>
          <ChevronDown size={14} aria-hidden className="shrink-0 text-faint" />
        </button>
      )}>
      {(close) => (
        <>
          <SearchInput aria-label="Buscar cliente" placeholder="Buscar cliente" value={query} onChange={(e) => setQuery(e.target.value)} />
          <div className="mt-1 max-h-64 overflow-y-auto">
            {options.map((c) => (
              <MenuItem key={c.id} checked={client === c.id} leading={<ClientDot id={c.id} />} onSelect={() => { setClient(c.id); setQuery(""); close(); }}>{c.name}</MenuItem>
            ))}
            {options.length === 0 ? <p className="px-2 py-3 text-muted">Nenhum cliente com esse nome.</p> : null}
          </div>
        </>
      )}
    </Popover>
  );
}
