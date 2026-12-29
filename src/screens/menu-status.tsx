"use client";

/** Menu de um grupo de status (lista) ou de uma coluna (quadro): pelos três pontinhos ou pelo botão direito no status. */
import { Bot, CheckCheck, ChevronsDownUp, ChevronsUpDown, CircleChevronDown, CircleChevronUp, Ellipsis, EyeOff, Settings } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { IconButton } from "@/components/ui/button";
import { Flutuante } from "@/components/ui/flutuante";
import { MenuItem, MenuSeparator } from "@/components/ui/menu";

export interface AcoesDoGrupo {
  recolhido: boolean; todosRecolhidos: boolean;
  recolher: () => void; recolherTodos: () => void; selecionarTudo: () => void; editar: () => void; ocultar: () => void; automatizar: () => void;
}

export function MenuDoStatus({ nome, acoes: a, children }: { nome: string; acoes: AcoesDoGrupo; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [aberto, setAberto] = useState(false);
  const item = (icone: typeof Bot, texto: string, fn: () => void) => <MenuItem icon={icone} onSelect={() => { setAberto(false); fn(); }}>{texto}</MenuItem>;
  return (
    <>
      <span className="inline-flex items-center gap-2" onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); setAberto(true); }}>
        {children}
        <span ref={ref} className="inline-flex">
          <IconButton icon={Ellipsis} label={`Opções do status ${nome}`} size={14} aria-haspopup="menu" aria-expanded={aberto} onClick={(e) => { e.preventDefault(); e.stopPropagation(); setAberto(!aberto); }} className="!size-6" />
        </span>
      </span>
      <Flutuante ancora={ref} aberto={aberto} fechar={() => setAberto(false)} label={`Status ${nome}`} role="menu">
        {item(a.recolhido ? CircleChevronDown : CircleChevronUp, a.recolhido ? "Expandir grupo" : "Recolher grupo", a.recolher)}
        {item(a.todosRecolhidos ? ChevronsUpDown : ChevronsDownUp, a.todosRecolhidos ? "Expandir todos os grupos" : "Recolher todos os grupos", a.recolherTodos)}
        <MenuSeparator />
        {item(CheckCheck, "Selecionar tudo", a.selecionarTudo)}
        <MenuSeparator />
        {item(Settings, "Editar status", a.editar)}
        {item(EyeOff, "Ocultar status", a.ocultar)}
        <MenuSeparator />
        {item(Bot, "Automatizar", a.automatizar)}
      </Flutuante>
    </>
  );
}
