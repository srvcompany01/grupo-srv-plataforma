"use client";

import { Calendar, ChevronDown, LogOut, Settings, UserPlus } from "lucide-react";
import { TODAY } from "@/lib/example";
import { MenuItem, Popover } from "../ui/menu";
import { useApp } from "./app-context";

/** Nome da empresa no alto da lateral, com atalho para a agenda de hoje. */
export function Workspace({ compact }: { compact: boolean }) {
  const app = useApp();
  return (
    <div className="flex h-12 shrink-0 items-center gap-1 border-b border-line px-1.5">
      <Popover label="Empresa" role="menu"
        trigger={(p) => (
          <button type="button" {...p} aria-label="Srv Company" className="flex h-9 items-center gap-2 rounded-lg bg-subtle px-1.5 font-semibold hover:bg-hover">
            <span aria-hidden className="flex size-6 items-center justify-center rounded-md bg-[#0b7cd6] text-xs font-bold text-white">S</span>
            {compact ? null : <><span className="text-[15px]">Srv Company</span><ChevronDown size={14} aria-hidden className="text-faint" /></>}
          </button>
        )}>
        {(close) => (
          <>
            <MenuItem icon={Settings} onSelect={() => { close(); app.navigate("personalizacao"); }}>Configurações</MenuItem>
            <MenuItem icon={UserPlus} onSelect={() => { close(); app.navigate("usuarios"); }}>Pessoas</MenuItem>
            <MenuItem icon={LogOut} onSelect={() => { close(); app.navigate("entrar"); }}>Sair</MenuItem>
          </>
        )}
      </Popover>
      {compact ? null : (
        <button type="button" aria-label="Agenda de hoje" title="Agenda de hoje" onClick={() => app.navigate("agenda")} className="relative flex size-9 items-center justify-center rounded-lg text-muted hover:bg-hover">
          <Calendar size={19} aria-hidden /><span aria-hidden className="absolute top-[15px] text-[8px] font-bold leading-none">{Number(TODAY.slice(8))}</span>
        </button>
      )}
    </div>
  );
}
