"use client";

import {
  AlignJustify, Atom, AtSign, CheckCheck, ChevronDown, ChevronRight, CircleCheck, CircleDollarSign, CircleStop, Ellipsis, Folder, Glasses, Inbox, List,
  Megaphone, Network, Orbit, PhoneCall, Pin, PinOff, Plus, Reply, Send, SquarePen, UserCheck, UserRoundCheck, Zap, Hash, type LucideIcon,
} from "lucide-react";
import { useState, useSyncExternalStore, type MouseEvent, type ReactNode } from "react";
import { MODULES, SCREENS, screenById, type ModuleId, type Screen } from "@/lib/screens";
import { cn } from "@/lib/cn";
import { Badge } from "../ui/badge";
import { NetLogo } from "../blocks";
import { useApp } from "./app-context";
import { COR_DO_ITEM, MenuDeItem, type Pedido } from "./MenuDeItem";
import { MarcaVisual } from "../ui/seletor-icone";
import { foiEscolhido } from "@/dominio/aparencia";
import { aparenciaDe } from "@/lib/aparencia";
import { alternarNaBarra, barra, BARRA_VAZIA, type Barra } from "@/lib/barra-lateral";
import { real, refDoAlvo, type Alvo } from "@/lib/dados-reais";
import { useVersion } from "@/lib/store";

const NETWORKS = [
  { name: "Instagram", active: true }, { name: "Google Meu Negócio", active: true }, { name: "Blog", active: true },
  { name: "X", active: false }, { name: "LinkedIn", active: false }, { name: "YouTube", active: false }, { name: "TikTok", active: false }, { name: "Pinterest", active: false },
];

const row = "flex min-h-8 w-full min-w-0 items-center gap-2.5 rounded-lg px-2 text-left focus-visible:-outline-offset-2 max-md:min-h-11";
const tone = (on: boolean) => (on ? "bg-hover font-semibold text-ink" : "text-muted hover:bg-hover hover:text-ink");

type AbrirMenu = (alvo: Alvo, e: MouseEvent<HTMLElement>) => void;
/** Aparece ao passar o mouse ou chegar pelo teclado; no celular fica sempre visível. */
const acao = "flex size-7 shrink-0 items-center justify-center rounded-md text-faint hover:bg-hover hover:text-ink max-md:size-10 md:hidden md:group-focus-within:flex md:group-hover:flex";

function Opcoes({ alvo, abrir }: { alvo: Alvo; abrir: AbrirMenu }) {
  const nome = alvo.lista ?? alvo.pasta ?? alvo.espaco;
  return <button type="button" aria-haspopup="menu" aria-label={`Opções de ${nome}`} title="Opções" onClick={(e) => abrir(alvo, e)} className={acao}><Ellipsis size={14} aria-hidden /></button>;
}

/** Os itens que a interface monta para agrupar não existem no banco: não têm menu. */
const temMenu = (a: Alvo) => !real() || !(a.tipo === "espaco" ? a.espaco === "Sem espaço" : a.tipo === "pasta" && a.pasta === "Sem pasta");
const chaveDoItem = (a: Alvo) => `${a.tipo}:${refDoAlvo(a)?.id ?? a.lista ?? a.pasta ?? a.espaco}`;

/** Cor e ícone escolhidos para o item; sem escolha, o desenho de sempre. */
function marca(a: Alvo, padrao: LucideIcon, size: number): ReactNode {
  const ref = refDoAlvo(a);
  if (!foiEscolhido(ref?.icone)) return null;
  return <MarcaVisual cor={ref?.cor ?? COR_DO_ITEM[a.tipo]} aparencia={aparenciaDe(chaveDoItem(a))} icone={ref?.icone} padrao={padrao} size={size} />;
}

function alvoDaLista(spaces: ReturnType<typeof useApp>["spaces"], lista: string): Alvo | null {
  for (const s of spaces) for (const f of s.folders) if (f.lists.includes(lista)) return { tipo: "lista", espaco: s.name, pasta: f.name, lista };
  return null;
}

function Item({ icon: Icon, name, on, onClick, count, leading, menu, abrir }: { icon: LucideIcon; name: string; on?: boolean; onClick: () => void; count?: number; leading?: ReactNode; menu?: Alvo | null; abrir?: AbrirMenu }) {
  return (
    <li className={menu ? "group flex items-center" : undefined} onContextMenu={menu && abrir ? (e) => abrir(menu, e) : undefined}>
      <button type="button" aria-current={on ? "page" : undefined} onClick={onClick} className={cn(row, tone(!!on), menu && "flex-1")}>
        {leading ?? <Icon size={16} aria-hidden className="shrink-0" />}<span className="min-w-0 flex-1 truncate">{name}</span>{count ? <span className="text-xs tabular-nums">{count}</span> : null}
      </button>
      {menu && abrir ? <Opcoes alvo={menu} abrir={abrir} /> : null}
    </li>
  );
}

/** Linha de uma tela, com botão para colocar nos favoritos. */
function ScreenRow({ screen, onGo }: { screen: Screen; onGo?: () => void }) {
  const app = useApp();
  const on = app.screen === screen.id;
  const pinned = app.pins.includes(screen.id);
  const Icon = screen.icon;
  return (
    <li className="group flex items-center gap-0.5">
      <button type="button" aria-current={on ? "page" : undefined} onClick={() => { app.navigate(screen.id); onGo?.(); }} className={cn(row, "flex-1", tone(on))}>
        <Icon size={16} aria-hidden className="shrink-0" /><span className="truncate">{screen.name}</span>
      </button>
      <button type="button" aria-pressed={pinned} aria-label={`${pinned ? "Desfavoritar" : "Favoritar"} ${screen.name}`} title={pinned ? "Tirar dos favoritos" : "Favoritar"} onClick={() => app.togglePin(screen.id)}
        className="flex size-7 shrink-0 items-center justify-center rounded-md text-faint opacity-0 hover:bg-hover hover:text-ink focus-visible:opacity-100 group-hover:opacity-100 max-md:size-10 max-md:opacity-100">
        {pinned ? <PinOff size={13} aria-hidden /> : <Pin size={13} aria-hidden />}
      </button>
    </li>
  );
}

function Favorites({ onGo, prefs, abrir }: { onGo?: () => void; prefs: Barra; abrir: AbrirMenu }) {
  const app = useApp();
  const [open, setOpen] = useState(true);
  const pinned = app.pins.map(screenById).filter((s): s is Screen => !!s && (!s.adminOnly || app.role === "Administrador"));
  const open_ = (list: string) => app.tasks.filter((t) => t.list === list && t.status !== "publicado").length;
  return (
    <div className="mt-3 border-t border-line pt-2">
      <h3><button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-7 items-center gap-1 rounded-md px-2 text-xs font-semibold text-muted hover:bg-hover">Favoritos<ChevronRight size={12} aria-hidden className={cn(open && "rotate-90")} /></button></h3>
      {open ? (
        <ul>
          {app.spaces.flatMap((s) => {
            const espaco: Alvo = { tipo: "espaco", espaco: s.name };
            const pastas = s.folders.map((f): Alvo => ({ tipo: "pasta", espaco: s.name, pasta: f.name }));
            return [espaco, ...pastas].filter((a) => prefs.favoritos.includes(chaveDoItem(a))).map((a) => {
              const nome = a.pasta ?? a.espaco, param = a.tipo === "pasta" ? `${a.espaco}|${a.pasta}` : a.espaco, icone = a.tipo === "pasta" ? Folder : SPACE_ICON[s.icon ?? ""] ?? Folder;
              return <Item key={chaveDoItem(a)} icon={icone} name={nome} leading={marca(a, icone, 18) ?? undefined} on={app.screen === a.tipo && app.param === param} onClick={() => { app.navigate(a.tipo, param); onGo?.(); }} menu={a} abrir={abrir} />;
            });
          })}
          {app.favorites.map((l) => { const a = alvoDaLista(app.spaces, l); return <Item key={l} icon={CircleStop} name={l} leading={(a && marca(a, List, 18)) || undefined} menu={a} abrir={abrir} count={open_(l)} on={app.screen === "lista" && (app.param.split("|")[0] || "Máquina de Conteúdo") === l} onClick={() => { app.navigate("lista", l); onGo?.(); }} />; })}
          {pinned.map((s) => <ScreenRow key={s.id} screen={s} onGo={onGo} />)}
        </ul>
      ) : null}
    </div>
  );
}

export const SPACE_ICON: Record<string, LucideIcon> = { admin: AlignJustify, pessoas: Glasses, marketing: Zap, comercial: CircleDollarSign, produtos: Atom, projetos: Megaphone, operacao: CircleCheck };

function Toggle({ open, name, onClick }: { open: boolean; name: string; onClick: () => void }) {
  return <button type="button" aria-expanded={open} aria-label={`${open ? "Recolher" : "Expandir"} ${name}`} onClick={onClick} className="flex size-7 shrink-0 items-center justify-center rounded-md text-faint hover:bg-hover hover:text-ink max-md:size-10"><ChevronRight size={14} aria-hidden className={cn(open && "rotate-90")} /></button>;
}

/** Espaço, pasta e lista: o nome abre a visualização, a seta mostra o que há dentro. */
function Spaces({ onGo, prefs, abrir }: { onGo?: () => void; prefs: Barra; abrir: AbrirMenu }) {
  const app = useApp();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [folders, setFolders] = useState<Record<string, boolean>>({});
  const go = (id: string, p?: string) => { app.navigate(id, p); onGo?.(); };
  const plus = (label: string) => <button type="button" aria-label={label} title={label} onClick={() => go("espacos")} className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted hover:bg-hover hover:text-ink max-md:size-10"><Plus size={16} aria-hidden /></button>;
  const currentList = app.screen === "lista" ? app.param.split("|")[0] || "Máquina de Conteúdo" : "";
  const [verOcultos, setVerOcultos] = useState(false);
  const oculto = (a: Alvo) => prefs.ocultos.includes(chaveDoItem(a));
  const ocultos: Alvo[] = app.spaces.flatMap((s) => [
    { tipo: "espaco" as const, espaco: s.name },
    ...s.folders.flatMap((f) => [{ tipo: "pasta" as const, espaco: s.name, pasta: f.name }, ...f.lists.map((l) => ({ tipo: "lista" as const, espaco: s.name, pasta: f.name, lista: l }))]),
  ]).filter(oculto);
  return (
    <div className="mt-3">
      <div className="flex items-center justify-between"><h3 className="px-2 text-xs font-semibold text-muted">Espaços</h3>{plus("Novo espaço")}</div>
      <ul>
        <li>
          <button type="button" onClick={() => go("todas-as-tarefas")} className={cn(row, tone(app.screen === "todas-as-tarefas"))}>
            <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-md border border-line bg-surface"><Network size={13} /></span>
            <span className="min-w-0 truncate text-ink">Todas as tarefas <span className="text-xs text-faint">- Srv Company</span></span>
          </button>
        </li>
        {app.spaces.filter((s) => !oculto({ tipo: "espaco", espaco: s.name })).map((space) => {
          const Icon = SPACE_ICON[space.icon ?? ""] ?? Folder;
          const shown = open[space.name] ?? space.name === "Operação";
          const alvo: Alvo = { tipo: "espaco", espaco: space.name };
          return (
            <li key={space.name}>
              <div className="group flex items-center" onContextMenu={temMenu(alvo) ? (e) => abrir(alvo, e) : undefined}>
                <button type="button" onClick={() => { setOpen({ ...open, [space.name]: true }); go("espaco", space.name); }} className={cn(row, "flex-1", tone(app.screen === "espaco" && app.param === space.name))}>
                  {marca(alvo, Icon, 24) ?? <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-md bg-[#d93a40] text-white"><Icon size={14} strokeWidth={2.4} /></span>}
                  <span className="truncate">{space.name}</span>
                </button>
                {temMenu(alvo) ? <Opcoes alvo={alvo} abrir={abrir} /> : null}
                <Toggle open={shown} name={space.name} onClick={() => setOpen({ ...open, [space.name]: !shown })} />
              </div>
              {shown && space.folders.length ? (
                <ul className="ml-5 border-l border-line pl-1.5">
                  {space.folders.filter((f) => !oculto({ tipo: "pasta", espaco: space.name, pasta: f.name })).map((f) => {
                    const daPasta: Alvo = { tipo: "pasta", espaco: space.name, pasta: f.name };
                    const special = f.name === "Planejamentos";
                    const key = `${space.name}|${f.name}`;
                    const expanded = folders[key] ?? (f.lists.includes(currentList) || (app.screen === "pasta" && app.param === key));
                    return (
                      <li key={f.name}>
                        <div className="group flex items-center" onContextMenu={temMenu(daPasta) ? (e) => abrir(daPasta, e) : undefined}>
                          <button type="button" onClick={() => { setFolders({ ...folders, [key]: true }); go("pasta", key); }} className={cn(row, "flex-1", tone(app.screen === "pasta" && app.param === key))}>
                            {marca(daPasta, Folder, 18) ?? <Folder size={16} aria-hidden className={cn("shrink-0", special && "fill-[#cfdcff] text-[#1f4fd1]")} />}
                            <span className="truncate">{marca(daPasta, Folder, 18) ? null : special ? <span aria-hidden>🌀 </span> : "• "}{f.name}</span>
                          </button>
                          {temMenu(daPasta) ? <Opcoes alvo={daPasta} abrir={abrir} /> : null}
                          <button type="button" aria-label={`Nova lista em ${f.name}`} title={`Nova lista em ${f.name}`} onClick={() => { app.newList(space.name, f.name); onGo?.(); }} className="flex size-7 shrink-0 items-center justify-center rounded-md text-faint hover:bg-hover hover:text-ink max-md:size-10 md:hidden md:group-focus-within:flex md:group-hover:flex"><Plus size={14} aria-hidden /></button>
                          {f.lists.length ? <Toggle open={expanded} name={f.name} onClick={() => setFolders({ ...folders, [key]: !expanded })} /> : null}
                        </div>
                        {expanded ? <ul className="ml-6">{f.lists.map((l) => {
                          const daLista: Alvo = { tipo: "lista", espaco: space.name, pasta: f.name, lista: l };
                          return oculto(daLista) ? null : <Item key={l} icon={List} name={l} leading={marca(daLista, List, 18) ?? undefined} menu={daLista} abrir={abrir} on={currentList === l} onClick={() => go("lista", l)} />;
                        })}</ul> : null}
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
      {ocultos.length ? (
        <div className="mt-1">
          <button type="button" aria-expanded={verOcultos} onClick={() => setVerOcultos(!verOcultos)} className={cn(row, tone(false), "text-xs")}>Ocultos ({ocultos.length})<ChevronRight size={12} aria-hidden className={cn(verOcultos && "rotate-90")} /></button>
          {verOcultos ? (
            <ul>
              {ocultos.map((a) => { const nome = a.lista ?? a.pasta ?? a.espaco; return (
                <li key={chaveDoItem(a)} className="flex items-center gap-2 px-2 text-faint">
                  <span className="min-w-0 flex-1 truncate">{nome}</span>
                  <button type="button" aria-label={`Mostrar ${nome}`} onClick={() => alternarNaBarra("ocultos", chaveDoItem(a))} className="min-h-7 rounded-md px-2 text-xs font-medium text-muted hover:bg-hover hover:text-ink max-md:min-h-10">Mostrar</button>
                </li>
              ); })}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

const HOME_MENU: [LucideIcon, string, string][] = [
  [Inbox, "Caixa de entrada", "caixa-de-entrada"], [Reply, "Respostas", "respostas"], [UserRoundCheck, "Comentários atribuídos", "comentarios-atribuidos"], [Megaphone, "Posts", "agendamentos"],
  [AtSign, "Atividade do chat", "atividade-do-chat"], [Send, "Rascunhos e enviadas", "rascunhos"], [PhoneCall, "Atas da reunião", "reunioes"], [Hash, "Todos os canais", "chat"],
  [Orbit, "Todos os Espaços", "espaco"], [CheckCheck, "Todas as tarefas", "todas-as-tarefas"], [UserCheck, "Minhas tarefas", "minhas-tarefas"],
];
const MORE = ["home", "lista", "tarefa", "agenda", "time"];

function HomeMenu({ onGo }: { onGo?: () => void }) {
  const app = useApp();
  const [more, setMore] = useState(false);
  const go = (id: string) => { app.navigate(id); onGo?.(); };
  return (
    <ul>
      <Item icon={SquarePen} name="Novo" onClick={() => { onGo?.(); app.openCreate(); }} />
      {HOME_MENU.map(([icon, name, id]) => <Item key={id} icon={icon} name={name} on={app.screen === id && !(id === "espaco" && app.param)} onClick={() => go(id)} />)}
      <li><button type="button" aria-expanded={more} onClick={() => setMore(!more)} className={cn(row, tone(false))}><Ellipsis size={16} aria-hidden className="shrink-0" />Mais</button></li>
      {more ? MORE.map((id) => <ScreenRow key={id} screen={screenById(id)!} onGo={onGo} />) : null}
    </ul>
  );
}

const semAssinar = () => () => {};

export function ModulePanel({ module, onGo }: { module: ModuleId; onGo?: () => void }) {
  const app = useApp();
  const info = MODULES.find((m) => m.id === module)!;
  const screens = SCREENS.filter((s) => s.module === module && (!s.adminOnly || app.role === "Administrador"));
  const home = module === "dia";
  useVersion();
  const [pedido, setPedido] = useState<Pedido | null>(null);
  // As preferências vêm do navegador: só depois de montar, para o servidor e a tela desenharem igual.
  const montado = useSyncExternalStore(semAssinar, () => true, () => false);
  const prefs = montado ? barra() : BARRA_VAZIA;
  const abrir: AbrirMenu = (alvo, e) => {
    e.preventDefault();
    e.stopPropagation();
    // Pelo botão "…" (ou pelo teclado) o menu sai de baixo do elemento; pelo botão direito, do ponteiro.
    const r = e.currentTarget.getBoundingClientRect();
    const [x, y] = e.type === "contextmenu" && (e.clientX || e.clientY) ? [e.clientX, e.clientY] : [r.left, r.bottom];
    setPedido((p) => ({ alvo, x, y, n: (p?.n ?? 0) + 1 }));
  };
  const iconeDoPedido = pedido?.alvo.tipo === "lista" ? List : pedido?.alvo.tipo === "espaco" ? SPACE_ICON[app.spaces.find((s) => s.name === pedido.alvo.espaco)?.icon ?? ""] ?? Folder : Folder;
  return (
    <div className="flex h-full flex-col overflow-y-auto bg-subtle/40 px-2 pb-3 text-[14px]">
      <div className="sticky top-0 z-10 flex min-h-12 items-center gap-2 bg-surface px-1">
        <h2 className="min-w-0 flex-1 truncate text-lg font-semibold">{home ? "Início" : info.name}</h2>
        <button type="button" aria-label="Criar" onClick={() => { onGo?.(); app.openCreate(); }} className="flex h-8 shrink-0 items-center gap-1 rounded-lg border border-line-strong bg-surface px-2 hover:bg-hover max-md:h-10">
          <Plus size={16} aria-hidden /><ChevronDown size={13} aria-hidden className="text-faint" />
        </button>
      </div>
      {home ? <HomeMenu onGo={onGo} /> : <ul>{screens.map((s) => <ScreenRow key={s.id} screen={s} onGo={onGo} />)}</ul>}
      {module === "clientes" ? (
        <div className="mt-3">
          <h3 className="px-2 pb-1 text-xs font-semibold text-muted">Redes</h3>
          <ul>
            {NETWORKS.map((n) => (
              <li key={n.name}>
                <button type="button" disabled={!n.active} onClick={() => { app.navigate("rede", n.name); onGo?.(); }} className={cn(row, "text-muted enabled:hover:bg-hover enabled:hover:text-ink disabled:cursor-not-allowed disabled:text-faint")}>
                  <span className={cn("shrink-0", !n.active && "opacity-50")}><NetLogo name={n.name} size={18} /></span><span className="min-w-0 flex-1 truncate">{n.name}</span>{n.active ? null : <Badge>em breve</Badge>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <Favorites onGo={onGo} prefs={prefs} abrir={abrir} />
      {home ? <Spaces onGo={onGo} prefs={prefs} abrir={abrir} /> : null}
      {pedido ? <MenuDeItem key={pedido.n} pedido={pedido} prefs={prefs} icone={iconeDoPedido} fechar={() => setPedido(null)} onGo={onGo} /> : null}
    </div>
  );
}
