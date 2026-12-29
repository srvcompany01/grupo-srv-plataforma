"use client";

import { Calendar, ChartColumn, ChartNoAxesCombined, ClipboardCheck, Clock, FileText, FolderKanban, Grip, House, Keyboard, MessagesSquare, Orbit, Settings, Sparkles, Signature, SquarePen, Trophy, UserPlus, Users, Video, type LucideIcon } from "lucide-react";
import { Fragment } from "react";
import { MODULES, type ModuleId } from "@/lib/screens";
import { TODAY } from "@/lib/example";
import { cn } from "@/lib/cn";

type Props = { active: ModuleId; screen: string; onPick: (m: ModuleId) => void; onInsights: () => void };
type Entry = { name: string; icon: LucideIcon; screens?: string[]; module?: ModuleId; day?: boolean };

/** Ordem da barra: módulos e atalhos diretos para as telas mais usadas. */
const ENTRIES: Entry[] = [
  { name: "Entrada", icon: SquarePen, screens: ["entrada"] },
  { name: "Início", icon: House, module: "dia" },
  { name: "Espaços", icon: Orbit, screens: ["espaco"] },
  { name: "Chat", icon: MessagesSquare, screens: ["chat"] },
  { name: "Agenda", icon: Calendar, screens: ["agenda"], day: true },
  { name: "Clientes e conteúdo", icon: Users, module: "clientes" },
  { name: "Documentos", icon: FileText, screens: ["documentos", "editor-de-documento"] },
  { name: "Marketing e resultados", icon: ChartColumn, module: "marketing" },
  { name: "Insights", icon: ChartNoAxesCombined, screens: ["insights"] },
  { name: "Quadros brancos", icon: Signature, screens: ["quadros-brancos", "editor-de-quadro"] },
  { name: "Formulários", icon: ClipboardCheck, screens: ["formularios"] },
  { name: "Reuniões", icon: Video, screens: ["reunioes"] },
  { name: "Clientes trabalhados", icon: Trophy, screens: ["clientes-trabalhados"] },
  { name: "Time", icon: Clock, screens: ["time"] },
  { name: "Gestão e criação", icon: FolderKanban, module: "gestao" },
];

function RailButton({ name, icon: Icon, on, day, onClick }: { name: string; icon: LucideIcon; on?: boolean; day?: boolean; onClick: () => void }) {
  return (
    <button type="button" title={name} aria-label={name} aria-current={on ? "true" : undefined} onClick={onClick}
      className={cn("on-rail relative flex size-9 shrink-0 items-center justify-center rounded-[10px]", on ? "bg-white text-[#a3174f] shadow-sm" : "text-white/90 hover:bg-white/15 hover:text-white")}>
      <Icon size={19} strokeWidth={on ? 2.4 : 1.8} aria-hidden />
      {day ? <span aria-hidden className="absolute top-[15px] text-[8px] font-bold leading-none">{Number(TODAY.slice(8))}</span> : null}
    </button>
  );
}

/** Insights é uma aba própria da plataforma. */
export function Rail({ active, screen, onPick, onInsights, onGo, onEmma, onHelp, onMore }: Props & { onGo: (id: string, param?: string) => void; onEmma: () => void; onHelp: () => void; onMore: () => void }) {
  const direct = ENTRIES.find((e) => e.screens?.includes(screen));
  return (
    <nav aria-label="Módulos" className="rail-gradient m-1.5 flex w-12 shrink-0 flex-col items-center gap-1 rounded-2xl py-2 text-white">
      <div className="flex min-h-0 w-full flex-1 flex-col items-center gap-1 overflow-y-auto py-0.5 [scrollbar-width:none]">
        {ENTRIES.map((e) => (
          <RailButton key={e.name} name={e.name} icon={e.icon} day={e.day}
            on={e.screens ? direct === e : !direct && active === e.module}
            onClick={() => (e.module ? onPick(e.module) : e.name === "Insights" ? onInsights() : onGo(e.screens![0]))} />
        ))}
        <RailButton name="Mais telas" icon={Grip} onClick={onMore} />
      </div>
      <RailButton name="Emma (E)" icon={Sparkles} onClick={onEmma} />
      <RailButton name="Atalhos de teclado (?)" icon={Keyboard} onClick={onHelp} />
      <RailButton name="Convidar pessoas" icon={UserPlus} onClick={() => onGo("usuarios", "convidar")} />
      <RailButton name="Configurações" icon={Settings} on={!direct && active === "config"} onClick={() => onPick("config")} />
    </nav>
  );
}

const SHORT: Record<ModuleId, string> = { dia: "Dia a dia", clientes: "Clientes", marketing: "Marketing", gestao: "Gestão", documentos: "Docs", config: "Config." };

export function BottomBar({ active, screen, onPick, onInsights }: Props) {
  const insights = screen === "insights";
  const cell = "on-rail flex min-h-12 min-w-0 flex-auto flex-col items-center justify-center gap-0.5 rounded-lg text-xs";
  return (
    <nav aria-label="Módulos" className="rail-gradient no-print flex shrink-0 justify-around px-1 py-1 text-white md:hidden">
      {MODULES.map(({ id, icon: Icon }) => (
        <Fragment key={id}>
          <button type="button" aria-current={active === id && !insights ? "true" : undefined} onClick={() => onPick(id)} className={cn(cell, active === id && !insights && "bg-white/22 font-semibold")}>
            <Icon size={19} aria-hidden /><span className="max-w-full truncate px-0.5">{SHORT[id]}</span>
          </button>
          {id === "marketing" ? <button type="button" aria-current={insights ? "page" : undefined} onClick={onInsights} className={cn(cell, insights && "bg-white/22 font-semibold")}><ChartColumn size={19} aria-hidden /><span>Insights</span></button> : null}
        </Fragment>
      ))}
    </nav>
  );
}
