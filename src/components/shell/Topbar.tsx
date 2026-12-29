"use client";

import { ExternalLink, Bell, CalendarPlus, CheckSquare, ChevronDown, Clock, FileText, Keyboard, LogOut, Menu, Monitor, Moon, PencilRuler, Play, Plus, Search, Sparkles, Square, Sun, Building2 } from "lucide-react";
import { useEffect, useState } from "react";
import { EXEMPLO, NOTICES } from "@/lib/example";
import { useStored } from "@/lib/store";
import { ME, myProfile } from "@/lib/profile";
import { gravarPendentes, real } from "@/lib/dados-reais";
import { sair, trocarSenhaAcao } from "@/acoes/login";
import { Dialog } from "../ui/dialog";
import { UserRound } from "lucide-react";
import { cn } from "@/lib/cn";
import { Avatar } from "../ui/badge";
import { Button, IconButton } from "../ui/button";
import { MenuItem, MenuLabel, MenuSeparator, Popover } from "../ui/menu";
import { Segmented } from "../ui/tabs";
import { EmptyState } from "../ui/states";
import { Field, Input, Select } from "../ui/field";
import { useToast } from "../ui/toast";
import { useApp, type Role, type Theme } from "./app-context";
import { ClientSelect } from "./ClientSelect";
import { Atalhos } from "./atalhos/Atalhos";
import type { AbaCentral } from "./atalhos/Central";

const clock = (s: number) => [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, "0")).join(":");

function Timer() {
  const [since, setSince] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const { tasks, patchTask } = useApp();
  const [task, setTask] = useState(tasks[0]?.id ?? "");
  const toast = useToast();
  useEffect(() => {
    if (since === null) return;
    const i = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(i);
  }, [since]);
  const elapsed = since === null ? 0 : Math.max(0, Math.floor((now - since) / 1000));
  return (
    <Popover label="Cronômetro" align="end" className="w-72 p-3 max-md:w-auto"
      trigger={(p) => (
        <button type="button" {...p} aria-label={since === null ? "Cronômetro parado" : `Cronômetro em andamento: ${clock(elapsed)}`} title="Cronômetro"
          className={cn("flex h-8 items-center gap-1.5 rounded-lg px-2 tabular-nums hover:bg-hover max-md:size-10 max-md:justify-center max-md:px-0", since === null ? "text-muted" : "bg-tint font-semibold text-tint-ink")}>
          <Clock size={17} aria-hidden />{since === null ? null : <span className="max-lg:hidden">{clock(elapsed)}</span>}
        </button>
      )}>
      {() => (
        <div className="flex flex-col gap-2">
          <p className="font-semibold">Cronômetro</p>
          <Select aria-label="Tarefa do cronômetro" value={task} disabled={since !== null} onChange={(e) => setTask(e.target.value)}>
            {tasks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
          </Select>
          <p className="text-center text-2xl font-semibold tabular-nums">{clock(elapsed)}</p>
          {since === null
            ? <Button variant="primary" icon={Play} onClick={() => { const t = Date.now(); setSince(t); setNow(t); }}>Iniciar</Button>
            : <Button icon={Square} onClick={() => { const t = tasks.find((x) => x.id === task); if (t) patchTask(t.id, { seconds: t.seconds + elapsed }, `registrou ${clock(elapsed)} no cronômetro`); toast(`${clock(elapsed)} somado à tarefa “${t?.title ?? ""}”.`); setSince(null); }}>Parar e registrar</Button>}
        </div>
      )}
    </Popover>
  );
}

function Bells() {
  const [filter, setFilter] = useState("todos");
  const [read, setRead] = useStored<number[]>("avisosLidos", []);
  const app = useApp();
  const list = NOTICES.map((n) => ({ ...n, unread: n.unread && !read.includes(n.id) }));
  const count = list.filter((n) => n.unread).length;
  const shown = filter === "todos" ? list : list.filter((n) => n.unread);
  return (
    <Popover label="Avisos" align="end" className="w-80 max-md:w-auto"
      trigger={(p) => <IconButton {...p} icon={Bell} label="Avisos" badge={count || undefined} />}>
      {(close) => (
        <>
          <div className="flex items-center gap-2 p-1.5">
            <Segmented label="Filtrar avisos" value={filter} onChange={setFilter} items={[{ id: "todos", name: "Todos" }, { id: "novos", name: "Não lidos" }]} />
            <Button size="sm" variant="ghost" className="ml-auto" disabled={!count} onClick={() => setRead(NOTICES.map((n) => n.id))}>Marcar como lidos</Button>
          </div>
          {shown.length === 0 ? <EmptyState icon={Bell} title="Tudo em dia" text="Você não tem avisos sem ler." /> : (
            <ul>
              {shown.map((n) => (
                <li key={n.id}>
                  <button type="button" onClick={() => { setRead((r) => [...r, n.id]); close(); app.openTask(n.task); }} className="flex w-full gap-2 rounded-lg p-2 text-left hover:bg-hover">
                    <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.unread ? "bg-action" : "bg-transparent")} />
                    <span className="min-w-0"><span className={cn("block", n.unread && "font-semibold")}>{n.title}{n.unread ? <span className="sr-only"> (não lido)</span> : null}</span><span className="block text-muted">{n.text}</span><span className="block text-xs text-faint">{n.when}</span></span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Popover>
  );
}

const ROLES: Role[] = ["Administrador", "Gestor", "Membro", "Cliente"];
const THEMES: { id: Theme; name: string; icon: typeof Sun }[] = [{ id: "claro", name: "Claro", icon: Sun }, { id: "escuro", name: "Escuro", icon: Moon }, { id: "sistema", name: "Igual ao aparelho", icon: Monitor }];

function ProfileDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const [me, setMe] = useStored("meuPerfil", myProfile);
  const [v, setV] = useState(me);
  const [pass, setPass] = useState({ now: "", next: "", again: "" });
  const [tried, setTried] = useState(false);
  useEffect(() => { if (open) { setV(me); setPass({ now: "", next: "", again: "" }); setTried(false); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const [saving, setSaving] = useState(false);
  const [refused, setRefused] = useState("");
  const changing = !!(pass.now || pass.next || pass.again);
  const error = refused || (changing ? (!pass.now ? "Informe a senha atual." : pass.next.length < 8 ? "A nova senha precisa de 8 caracteres." : pass.next !== pass.again ? "As senhas novas precisam ser iguais." : "") : "");
  const typePass = (part: Partial<typeof pass>) => { setRefused(""); setPass({ ...pass, ...part }); };
  const save = async () => {
    setTried(true);
    if (saving || !v.name.trim() || error) return;
    // Com dados reais, a única coisa que esta janela muda é a senha.
    if (real()) {
      if (!changing) { onClose(); return; }
      setSaving(true);
      const r = await trocarSenhaAcao(pass.now, pass.next).catch(() => ({ erro: "Não foi possível falar com o servidor." }));
      setSaving(false);
      if (r.erro) { setRefused(r.erro); return; }
      setPass({ now: "", next: "", again: "" }); onClose(); toast("Senha trocada.");
      return;
    }
    setMe(v); setPass({ now: "", next: "", again: "" }); onClose(); toast("Perfil salvo.");
  };
  return (
    <Dialog open={open} onClose={onClose} title="Meu perfil" footer={<><Button onClick={onClose}>Cancelar</Button><Button variant="primary" disabled={saving} onClick={() => void save()}>{real() ? "Trocar senha" : "Salvar perfil"}</Button></>}>
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        {real() ? (
          <div className="flex items-center gap-3"><Avatar name={ME} size={48} /><div className="min-w-0"><p className="font-semibold">{v.name}</p><p className="truncate text-sm text-muted">{v.email}</p><p className="text-xs text-faint">Nome e e-mail são alterados por um administrador, em Usuários.</p></div></div>
        ) : (<>
        <div className="flex items-center gap-3">{v.photo ? <img src={v.photo} alt="Sua foto" className="size-16 rounded-full object-cover" /> : <Avatar name={ME} size={64} />}
          <label className="inline-flex min-h-8 cursor-pointer items-center rounded-lg border border-line-strong px-3 font-medium hover:bg-hover focus-within:outline-2 focus-within:outline-action">Enviar foto<input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) setV({ ...v, photo: URL.createObjectURL(f) }); }} /></label>
          {v.photo ? <Button size="sm" variant="ghost" onClick={() => setV({ ...v, photo: "" })}>Tirar</Button> : null}
        </div>
        <Field label="Nome" error={tried && !v.name.trim() ? "Informe o nome." : undefined}>{(p) => <Input {...p} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />}</Field>
        <Field label="E-mail">{(p) => <Input {...p} type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />}</Field>
        <Field label="Telefone">{(p) => <Input {...p} type="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} />}</Field>
        </>)}
        <fieldset className="flex flex-col gap-3 border-t border-line pt-3"><legend className="font-semibold">Trocar senha</legend>
          <Field label="Senha atual">{(p) => <Input {...p} type="password" autoComplete="current-password" value={pass.now} onChange={(e) => typePass({ now: e.target.value })} />}</Field>
          <Field label="Nova senha">{(p) => <Input {...p} type="password" autoComplete="new-password" value={pass.next} onChange={(e) => typePass({ next: e.target.value })} />}</Field>
          <Field label="Repita a nova senha" error={tried && error ? error : undefined}>{(p) => <Input {...p} type="password" autoComplete="new-password" value={pass.again} onChange={(e) => typePass({ again: e.target.value })} />}</Field>
          {EXEMPLO ? <p className="text-xs text-faint">Demonstração: não use uma senha verdadeira.</p> : null}
        </fieldset>
        <button type="submit" className="sr-only" tabIndex={-1}>{real() ? "Trocar senha" : "Salvar perfil"}</button>
      </form>
    </Dialog>
  );
}

function Profile({ abrirCentral }: { abrirCentral: () => void }) {
  const app = useApp();
  const toast = useToast();
  const [me] = useStored("meuPerfil", myProfile);
  const [editing, setEditing] = useState(false);
  return (
    <>
    <ProfileDialog open={editing} onClose={() => setEditing(false)} />
    <button type="button" onClick={abrirCentral} aria-label="Abrir sua central" title="Sua central" className="flex h-8 shrink-0 items-center rounded-lg px-1 hover:bg-hover max-md:h-10 max-md:px-0">
      <Avatar name={ME} size={26} online />
    </button>
    <Popover label="Perfil" align="end" role="menu" className="w-64 max-md:w-auto"
      trigger={(p) => (
        <button type="button" {...p} aria-label="Seu perfil" className="flex h-8 w-5 items-center justify-center rounded-lg hover:bg-hover max-md:h-10 max-md:w-4">
          <ChevronDown size={13} aria-hidden className="text-faint" />
        </button>
      )}>
      {(close) => (
        <>
          <div role="presentation" className="px-2 py-1.5"><p className="font-semibold">{me.name}</p><p className="text-xs text-muted">{app.role}</p></div>
          <MenuSeparator />
          <MenuLabel>Tema</MenuLabel>
          {THEMES.map((t) => <MenuItem key={t.id} icon={t.icon} checked={app.theme === t.id} onSelect={() => app.setTheme(t.id)}>{t.name}</MenuItem>)}
          {EXEMPLO ? <>
            <MenuLabel>Ver como (demonstração)</MenuLabel>
            {ROLES.map((r) => <MenuItem key={r} checked={app.role === r} onSelect={() => { app.setRole(r); close(); }}>{r}</MenuItem>)}
          </> : null}
          <MenuSeparator />
          <MenuItem icon={UserRound} onSelect={() => { close(); setEditing(true); }}>Meu perfil</MenuItem>
          <MenuItem icon={Keyboard} onSelect={() => { close(); app.openHelp(); }} hint="?">Atalhos de teclado</MenuItem>
          <MenuItem icon={LogOut} onSelect={() => { close(); if (!real()) { app.navigate("entrar"); return; } gravarPendentes(); void sair(); }}>Sair</MenuItem>
          {EXEMPLO ? <MenuItem icon={ExternalLink} onSelect={() => { close(); app.navigate("portal"); }}>Ver telas externas</MenuItem> : null}
        </>
      )}
    </Popover>
    </>
  );
}

function CreateMenu() {
  const app = useApp();
  const more = [{ icon: FileText, name: "Documento", to: "editor-de-documento" }, { icon: PencilRuler, name: "Quadro branco", to: "editor-de-quadro" }, { icon: CalendarPlus, name: "Evento", to: "agenda" }, { icon: Building2, name: "Cliente", to: "clientes" }];
  return (
    <Popover label="Criar" align="end" role="menu"
      trigger={(p) => (
        <Button {...p} variant="primary" icon={Plus} className="max-md:w-10 max-md:px-0" aria-label="Criar"><span className="max-md:hidden">Criar</span></Button>
      )}>
      {(close) => (
        <>
          <MenuItem icon={CheckSquare} hint="C" onSelect={() => { close(); app.openCreate(); }}>Tarefa</MenuItem>
          {more.map((l) => <MenuItem key={l.name} icon={l.icon} onSelect={() => { close(); app.navigate(l.to, "novo"); }}>{l.name}</MenuItem>)}
        </>
      )}
    </Popover>
  );
}

export function Topbar({ onMenu, onSearch, onEmma, emmaOpen }: { onMenu: () => void; onSearch: () => void; onEmma: () => void; emmaOpen: boolean }) {
  const [central, setCentral] = useState<AbaCentral | null>(null);
  return (
    <header className="shrink-0 border-b border-line bg-surface">
      <div className="flex h-12 items-center gap-1 px-2 md:gap-1.5 md:px-3">
        <IconButton icon={Menu} label="Abrir menu" onClick={onMenu} className="md:hidden" />
        <button type="button" onClick={onSearch} className="flex h-8 min-w-0 max-w-md flex-1 items-center gap-2 rounded-lg border border-line bg-subtle px-2.5 text-left text-muted hover:border-line-strong max-md:hidden">
          <Search size={14} aria-hidden /><span className="min-w-0 flex-1 truncate">Buscar</span><span aria-hidden className="text-xs text-faint">Ctrl K</span>
        </button>
        <div className="w-52 shrink-0 max-lg:w-44 max-md:hidden"><ClientSelect /></div>
        <div className="ml-auto flex items-center gap-0.5 md:gap-1">
          <IconButton icon={Search} label="Buscar" onClick={onSearch} className="md:hidden" />
          <CreateMenu />
          <Bells />
          <Timer />
          <IconButton icon={Sparkles} label="Emma" active={emmaOpen} onClick={onEmma} aria-pressed={emmaOpen} />
          <Atalhos central={central} setCentral={setCentral} />
          <Profile abrirCentral={() => setCentral("tarefas")} />
        </div>
      </div>
      <div className="px-2 pb-2 md:hidden"><ClientSelect /></div>
    </header>
  );
}
