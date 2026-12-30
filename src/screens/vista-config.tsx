"use client";

/** O que é de cada visualização: as abas (arrastar e fixar), o aviso de salvar, o "Agrupar por" e a legenda. */
import { Copy, Layers, Lock, Pencil, Pin, PinOff, Save, Trash2, X, type LucideIcon } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { extrasOk, real } from "@/lib/dados-reais";
import type { Task } from "@/lib/example";
import type { CustomField } from "@/lib/lists";
import { Button, IconButton } from "@/components/ui/button";
import { Flutuante } from "@/components/ui/flutuante";
import { IconTile, type TileColor } from "@/components/ui/icon-tile";
import { MenuItem, MenuLabel, Popover } from "@/components/ui/menu";
import { FieldValue } from "./campos";

export interface Aba { id: string; name: string; icon?: LucideIcon; color?: TileColor; fixada?: boolean; privada?: boolean; fixa?: boolean }
export interface AcoesDaAba { fixar: (id: string) => void; renomear?: (id: string) => void; duplicar?: (id: string) => void; remover?: (id: string) => void }

function AbaDeVista({ aba, ativa, escolher, mover, acoes }: { aba: Aba; ativa: boolean; escolher: () => void; mover: (de: string, para: string, fixada: boolean) => void; acoes?: AcoesDaAba }) {
  const ref = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState(false);
  const [sobre, setSobre] = useState(false);
  // O tipo do arraste separa os dois grupos: fixada só cai entre fixadas, solta só entre soltas.
  const tipo = aba.fixada ? "text/aba-fixada" : "text/aba-solta";
  const arrasta = !aba.fixa;
  const item = (icon: LucideIcon, nome: string, fn?: (id: string) => void) => (fn ? <MenuItem icon={icon} onSelect={() => { setMenu(false); fn(aba.id); }}>{nome}</MenuItem> : null);
  return (
    <div ref={ref} className={cn("shrink-0 rounded-md", sobre && "bg-tint")} draggable={arrasta || undefined}
      onDragStart={arrasta ? (e) => { e.dataTransfer.setData(tipo, aba.id); e.dataTransfer.effectAllowed = "move"; } : undefined}
      onDragOver={arrasta ? (e) => { if (e.dataTransfer.types.includes(tipo)) { e.preventDefault(); setSobre(true); } } : undefined}
      onDragLeave={() => setSobre(false)}
      onDrop={arrasta ? (e) => { setSobre(false); const de = e.dataTransfer.getData(tipo); if (!de) return; e.preventDefault(); if (de !== aba.id) mover(de, aba.id, !!aba.fixada); } : undefined}
      onContextMenu={acoes && !aba.fixa ? (e) => { e.preventDefault(); setMenu(true); } : undefined}>
      <button type="button" role="tab" data-aba={aba.id} aria-selected={ativa} onClick={escolher}
        className={cn("flex h-8 items-center gap-1.5 whitespace-nowrap border-b-2 px-2 text-[13px] font-medium focus-visible:-outline-offset-2 max-md:h-10", ativa ? "border-action text-ink" : "border-transparent text-muted hover:text-ink")}>
        {aba.icon ? <IconTile icon={aba.icon} color={aba.color ?? "gray"} size={17} desenho={9} /> : null}{aba.name}
        {aba.fixada ? <Pin size={11} aria-label="fixada" className="text-faint" /> : null}
        {aba.privada ? <Lock size={11} aria-label="privada" className="text-faint" /> : null}
      </button>
      {acoes && !aba.fixa ? (
        <Flutuante ancora={ref} aberto={menu} fechar={() => setMenu(false)} label={`Visualização ${aba.name}`} role="menu">
          {menu ? (
            <div className="w-56">
              {item(aba.fixada ? PinOff : Pin, aba.fixada ? "Desafixar" : "Fixar", acoes.fixar)}
              {aba.icon ? item(Pencil, "Renomear", acoes.renomear) : null}
              {aba.icon ? item(Copy, "Duplicar", acoes.duplicar) : null}
              {aba.id === "lista" || !aba.icon ? null : item(Trash2, "Remover", acoes.remover)}
            </div>
          ) : null}
        </Flutuante>
      ) : null}
    </div>
  );
}

export function AbasDeVistas({ abas, value, onChange, mover, acoes }: { abas: Aba[]; value: string; onChange: (id: string) => void; mover: (de: string, para: string, fixada: boolean) => void; acoes: AcoesDaAba }) {
  return (
    <div role="tablist" aria-label="Visualizações" className="flex items-center gap-0.5 overflow-x-auto">
      {abas.map((a, i) => (
        <span key={a.id} className="flex shrink-0 items-center">
          {!a.fixada && !a.fixa && abas[i - 1]?.fixada ? <span aria-hidden className="mx-1 h-4 w-px bg-line-strong" /> : null}
          <AbaDeVista aba={a} ativa={a.id === value} escolher={() => onChange(a.id)} mover={mover} acoes={acoes} />
        </span>
      ))}
    </div>
  );
}

export function AvisoSalvarVista({ aberto, salvar, reverter, dispensar }: { aberto: boolean; salvar: () => void; reverter: () => void; dispensar: () => void }) {
  if (!aberto) return null;
  return (
    <div role="status" aria-label="Salvar visualização" className="fixed bottom-20 right-4 z-30 flex w-72 flex-col gap-2 rounded-xl border border-line bg-raised p-3 shadow-pop max-md:inset-x-2 max-md:w-auto">
      <div className="flex items-start gap-2">
        <Save size={15} aria-hidden className="mt-0.5 shrink-0 text-muted" />
        <p className="min-w-0 flex-1"><strong className="block">Salvar visualização?</strong><span className="text-xs text-muted">Vira o padrão desta visualização {real() && !extrasOk() ? "neste navegador" : "para a equipe toda"}.</span></p>
        <IconButton icon={X} label="Continuar sem salvar" size={14} className="size-6" onClick={dispensar} />
      </div>
      <div className="flex justify-end gap-1.5">
        <Button size="sm" variant="ghost" onClick={reverter}>Reverter</Button>
        <Button size="sm" variant="primary" onClick={salvar}>Salvar</Button>
      </div>
    </div>
  );
}

export function BotaoAgrupar({ valor, opcoes, mudar, extra }: { valor: string; opcoes: [string, string][]; mudar: (id: string) => void; extra?: (fechar: () => void) => ReactNode }) {
  const nome = opcoes.find(([id]) => id === valor)?.[1] ?? "Sem agrupamento";
  return (
    <Popover label="Agrupar por" role="menu" className="max-h-[70vh] overflow-y-auto" trigger={(p) => <button type="button" {...p} aria-label={`Agrupar por: ${nome}`} className="flex h-7 items-center gap-1.5 rounded-full bg-tint px-2.5 text-xs font-semibold text-tint-ink max-md:h-10"><Layers size={14} aria-hidden />{valor ? nome : "Agrupar"}</button>}>
      {(close) => <><MenuLabel>Agrupar por</MenuLabel>{opcoes.map(([id, n]) => <MenuItem key={id} checked={valor === id} onSelect={() => { close(); mudar(id); }}>{n}</MenuItem>)}{extra?.(close)}</>}
    </Popover>
  );
}

export function Legenda({ titulo, itens }: { titulo: string; itens: { id: string; nome: string; cor: string }[] }) {
  return (
    <ul aria-label={`Legenda: ${titulo}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      <li className="font-semibold text-muted">{titulo}:</li>
      {itens.map((i) => <li key={i.id} className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-sm" style={{ background: i.cor }} />{i.nome}</li>)}
    </ul>
  );
}

/** Os campos personalizados marcados para aparecer, dentro de um cartão. */
export function CamposDoCartao({ task, campos }: { task: Task; campos: CustomField[] }) {
  if (!campos.length) return null;
  return (
    <dl className="mt-1.5 flex flex-col gap-0.5 text-xs">
      {campos.map((c) => <div key={c.id} className="flex items-center gap-2"><dt className="w-24 shrink-0 truncate text-faint" title={c.name}>{c.name}</dt><dd className="min-w-0 flex-1"><FieldValue field={c} task={task} /></dd></div>)}
    </dl>
  );
}
