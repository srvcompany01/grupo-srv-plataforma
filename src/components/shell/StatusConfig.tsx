"use client";

/** "Editar status": herdar do espaço ou usar status próprios, com modelos e os grupos Ativos, Feitos e Fechados. */
import { CircleHelp, Ellipsis, GripVertical, Info, Pencil, Plus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { FIXED_STATUS, type StatusDef } from "@/lib/lists";
import { useStored } from "@/lib/store";
import { Button, IconButton } from "../ui/button";
import { Dialog } from "../ui/dialog";
import { Flutuante } from "../ui/flutuante";
import { Input, Select } from "../ui/field";
import { MenuItem, MenuSeparator } from "../ui/menu";
import { SeletorDeCor } from "../ui/seletor-cor";
import { StatusRing } from "../ui/status-ring";
import { useToast } from "../ui/toast";
import { useApp } from "./app-context";

/** Ponto de partida do seletor para quem ainda usa uma das cores nomeadas. */
const HEX: Record<StatusDef["color"], string> = { gray: "#6b7280", blue: "#2563eb", indigo: "#4f46e5", violet: "#7c3aed", pink: "#db2777", red: "#dc2626", orange: "#ea580c", amber: "#d97706", brown: "#92400e", green: "#16a34a", teal: "#0d9488" };

type Grupo = NonNullable<StatusDef["grupo"]>;
const GRUPOS: [Grupo, string, string][] = [["ativo", "Ativos", "Trabalho ainda em andamento."], ["feito", "Feitos", "Pronto, mas ainda não encerrado."], ["fechado", "Fechados", "Encerra a tarefa."]];
const comGrupo = (l: StatusDef[]): StatusDef[] => l.map((s, i) => ({ ...s, grupo: s.grupo ?? (i === l.length - 1 ? "fechado" : "ativo") }));
const ordenar = (l: StatusDef[]) => GRUPOS.flatMap(([g]) => l.filter((s) => s.grupo === g));

/** Todo modelo mantém "pendente", "aprovacao" e "publicado", que o portal e as contagens usam. */
type Modelo = { nome: string; status: StatusDef[] };
const MODELOS: Modelo[] = [
  { nome: "Produção de conteúdo", status: [
    { id: "pendente", name: "Pauta", color: "gray", grupo: "ativo" }, { id: "s-roteiro", name: "Roteiro", color: "blue", grupo: "ativo" }, { id: "progresso", name: "Produção", color: "indigo", grupo: "ativo" },
    { id: "aprovacao", name: "Em aprovação", color: "amber", grupo: "ativo" }, { id: "s-agendado", name: "Agendado", color: "violet", grupo: "feito" }, { id: "publicado", name: "Publicado", color: "green", grupo: "fechado" },
  ] },
  { nome: "Simples", status: [
    { id: "pendente", name: "A fazer", color: "gray", grupo: "ativo" }, { id: "aprovacao", name: "Em revisão", color: "amber", grupo: "ativo" }, { id: "publicado", name: "Concluído", color: "green", grupo: "fechado" },
  ] },
];
const igual = (a: StatusDef[], b: StatusDef[]) => JSON.stringify(a.map((s) => [s.id, s.name])) === JSON.stringify(b.map((s) => [s.id, s.name]));

export function StatusConfig(props: { open: boolean; onClose: () => void; list?: string }) {
  // O rascunho nasce a cada abertura.
  return props.open ? <Janela key={props.list ?? ""} {...props} /> : null;
}

function Janela({ onClose, list }: { onClose: () => void; list?: string }) {
  const app = useApp();
  const toast = useToast();
  const own = list ? app.setupOf(list).statuses : undefined;
  const atuais = comGrupo(own ?? app.statuses);
  const [proprio, setProprio] = useState(!list || !!own);
  const [draft, setDraft] = useState<StatusDef[]>(() => ordenar(atuais));
  const [salvos, setSalvos] = useStored<Modelo[]>("modelosDeStatus", []);
  const [nomeModelo, setNomeModelo] = useState<string | null>(null);
  const [novo, setNovo] = useState<{ grupo: Grupo; nome: string } | null>(null);
  const [renomeando, setRenomeando] = useState<string | null>(null);
  const [arrastado, setArrastado] = useState<string | null>(null);
  const [sobre, setSobre] = useState<string | null>(null);
  const [ajuda, setAjuda] = useState(false);

  const lista = proprio ? draft : ordenar(comGrupo(app.statuses));
  const modelos: Modelo[] = [{ nome: "Padrão do espaço", status: comGrupo(app.statuses) }, ...MODELOS, ...salvos];
  const modeloAtual = modelos.find((m) => igual(m.status, lista))?.nome ?? "";
  const mudou = list ? proprio !== !!own || (proprio && JSON.stringify(draft) !== JSON.stringify(ordenar(atuais))) : JSON.stringify(draft) !== JSON.stringify(ordenar(atuais));
  const patch = (id: string, p: Partial<StatusDef>) => setDraft((d) => d.map((s) => (s.id === id ? { ...s, ...p } : s)));

  const mover = (id: string, grupo: Grupo, antesDe?: string) => setDraft((d) => {
    const item = d.find((s) => s.id === id);
    if (!item || id === antesDe) return d;
    if (item.grupo === "ativo" && grupo !== "ativo" && d.filter((s) => s.grupo === "ativo").length === 1) { toast("Precisa sobrar pelo menos um status ativo."); return d; }
    const resto = d.filter((s) => s.id !== id);
    const em = antesDe ? resto.findIndex((s) => s.id === antesDe) : -1;
    resto.splice(em < 0 ? resto.length : em, 0, { ...item, grupo });
    return ordenar(resto);
  });
  const criar = () => {
    const nome = novo?.nome.trim();
    if (nome && novo) setDraft((d) => ordenar([...d, { id: `s${Date.now()}`, name: nome, color: novo.grupo === "feito" ? "teal" : "blue", grupo: novo.grupo }]));
    setNovo(null);
  };
  const aplicar = () => {
    if (!list) app.setStatuses(draft);
    else {
      const next = proprio ? draft : app.statuses;
      // Quem estava num status que saiu volta para o anterior.
      app.allTasks.filter((t) => t.list === list && !next.some((s) => s.id === t.status)).forEach((t) => {
        const antes = atuais.slice(0, atuais.findIndex((s) => s.id === t.status)).reverse().find((s) => next.some((n) => n.id === s.id));
        app.patchTask(t.id, { status: antes?.id ?? next[0].id });
      });
      app.setSetup(list, { statuses: proprio ? draft : undefined });
    }
    toast("Status atualizados.");
    onClose();
  };
  const salvarModelo = () => {
    const nome = nomeModelo?.trim();
    if (!nome) return;
    if ([{ nome: "Padrão do espaço" }, ...MODELOS].some((m) => m.nome === nome)) { toast("Esse nome já é de um modelo pronto."); return; }
    setSalvos([...salvos.filter((m) => m.nome !== nome), { nome, status: lista }]);
    setNomeModelo(null);
    toast(`Modelo “${nome}” salvo.`);
  };
  const radio = (valor: boolean, rotulo: string) => (
    <label className="flex min-h-8 cursor-pointer items-center gap-2">
      <input type="radio" name="tipo-de-status" checked={proprio === valor} onChange={() => { setProprio(valor); setNovo(null); setRenomeando(null); }} className="size-4 accent-[var(--action)]" />{rotulo}
    </label>
  );

  return (
    <Dialog open onClose={onClose} variant="medium" title={list ? `Editar status de ${list}` : "Editar status do espaço"} footer={<>
      <button type="button" aria-expanded={ajuda} onClick={() => setAjuda(!ajuda)} className="mr-auto flex items-center gap-1.5 text-xs text-muted underline hover:text-ink"><CircleHelp size={14} aria-hidden />Saiba mais sobre os status</button>
      {nomeModelo === null ? <Button onClick={() => setNomeModelo("")}>Salvar como modelo</Button> : (
        <form className="flex items-center gap-1" onSubmit={(e) => { e.preventDefault(); salvarModelo(); }}>
          <Input autoFocus aria-label="Nome do modelo" placeholder="Nome do modelo" maxLength={40} value={nomeModelo} onChange={(e) => setNomeModelo(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); setNomeModelo(null); } }} className="!w-40" />
          <Button type="submit" disabled={!nomeModelo.trim()}>Salvar modelo</Button>
        </form>
      )}
      <Button variant="primary" disabled={!mudou} onClick={aplicar}>Aplicar alterações</Button>
    </>}>
      <div className="-m-4 flex min-h-[24rem] max-sm:flex-col">
        <div className="flex w-60 shrink-0 flex-col gap-4 border-r border-line p-4 max-sm:w-full max-sm:border-b max-sm:border-r-0">
          {list ? (
            <fieldset><legend className="mb-1 text-xs font-medium text-muted">Tipo de status</legend>{radio(false, "Herdar do espaço")}{radio(true, "Usar status personalizados")}</fieldset>
          ) : <p className="text-muted">Estes são os status que as listas herdam do espaço.</p>}
          <label className="flex flex-col gap-1 text-xs font-medium text-muted">Modelo de status
            <Select value={modeloAtual} disabled={!proprio} onChange={(e) => { const m = modelos.find((x) => x.nome === e.target.value); if (m) setDraft(ordenar(comGrupo(m.status))); }}>
              <option value="" disabled>Personalizado</option>
              {modelos.map((m) => <option key={m.nome}>{m.nome}</option>)}
            </Select>
          </label>
          {ajuda ? <p className="text-xs text-muted">A rodinha começa tracejada no primeiro status, enche a cada etapa e fecha com o visto no último. “Pendente”, “Em aprovação” e “Publicado” não podem ser excluídos: o portal do cliente e as contagens usam esses três.</p> : null}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-4 p-4">
          {!proprio ? <p className="text-xs text-faint">Herdado do espaço. Para mudar só nesta lista, escolha “Usar status personalizados”.</p> : null}
          {GRUPOS.map(([g, titulo, dica]) => (
            <section key={g} aria-label={titulo} onDragOver={(e) => { if (arrastado && g !== "fechado") { e.preventDefault(); setSobre(g); } }}
              onDrop={(e) => { e.preventDefault(); if (arrastado && g !== "fechado") mover(arrastado, g); setSobre(null); }}>
              <header className="mb-1 flex min-h-7 items-center gap-1.5">
                <h3 className="text-xs font-medium text-muted">{titulo}</h3><span title={dica} className="text-faint"><Info size={12} aria-label={dica} /></span>
                {proprio && g !== "fechado" ? <IconButton icon={Plus} label={`Adicionar status em ${titulo}`} size={14} onClick={() => setNovo({ grupo: g, nome: "" })} className="ml-auto !size-7" /> : null}
              </header>
              <ul className="flex flex-col gap-1.5">
                {lista.filter((s) => s.grupo === g).map((s) => (
                  <Linha key={s.id} s={s} conjunto={lista} editavel={proprio} arrasta={proprio && g !== "fechado"} alvo={sobre === s.id}
                    excluivel={!FIXED_STATUS.includes(s.id) && !(g === "ativo" && lista.filter((x) => x.grupo === "ativo").length === 1)}
                    renomeando={renomeando === s.id} renomear={(sim) => setRenomeando(sim ? s.id : null)}
                    mudar={(p) => patch(s.id, p)} excluir={() => setDraft((d) => d.filter((x) => x.id !== s.id))}
                    pegar={() => setArrastado(s.id)} soltar={() => { setArrastado(null); setSobre(null); }}
                    passar={() => setSobre(s.id)} receber={() => { if (arrastado) mover(arrastado, g, s.id); setSobre(null); }} arrastando={!!arrastado && g !== "fechado"} />
                ))}
              </ul>
              {proprio && g !== "fechado" ? (novo?.grupo === g ? (
                <form className="mt-1.5" onSubmit={(e) => { e.preventDefault(); criar(); }}>
                  <Input autoFocus aria-label={`Nome do novo status em ${titulo}`} placeholder="Nome do status, depois Enter" maxLength={30} value={novo.nome} onChange={(e) => setNovo({ grupo: g, nome: e.target.value })} onBlur={criar} onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); setNovo(null); } }} />
                </form>
              ) : (
                <button type="button" onClick={() => setNovo({ grupo: g, nome: "" })} className={cn("mt-1.5 flex h-9 w-full items-center gap-2 rounded-lg border border-dashed border-line-strong pl-8 text-faint hover:bg-hover hover:text-ink", sobre === g && "border-action bg-tint")}><Plus size={14} aria-hidden />Adicionar status</button>
              )) : null}
            </section>
          ))}
        </div>
      </div>
    </Dialog>
  );
}

function Linha({ s, conjunto, editavel, arrasta, excluivel, alvo, arrastando, renomeando, renomear, mudar, excluir, pegar, soltar, passar, receber }:
  { s: StatusDef; conjunto: StatusDef[]; editavel: boolean; arrasta: boolean; excluivel: boolean; alvo: boolean; arrastando: boolean; renomeando: boolean; renomear: (sim: boolean) => void;
    mudar: (p: Partial<StatusDef>) => void; excluir: () => void; pegar: () => void; soltar: () => void; passar: () => void; receber: () => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [menu, setMenu] = useState(false);
  return (
    <li draggable={arrasta && !renomeando} onDragStart={(e) => { e.dataTransfer.setData("text/plain", s.id); e.dataTransfer.effectAllowed = "move"; pegar(); }} onDragEnd={soltar}
      onDragOver={(e) => { if (arrastando) { e.preventDefault(); e.stopPropagation(); passar(); } }} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); receber(); }}
      onContextMenu={editavel ? (e) => { e.preventDefault(); setMenu(true); } : undefined}
      className={cn("flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-2 shadow-sm", arrasta && "cursor-grab", alvo && "border-action bg-tint", !editavel && "opacity-70")}>
      <span aria-hidden className={cn("flex w-4 justify-center text-faint", !arrasta && "invisible")}><GripVertical size={14} /></span>
      <StatusRing status={s.id} size={16} conjunto={conjunto} />
      {renomeando ? (
        <input autoFocus aria-label={`Nome de ${s.name}`} defaultValue={s.name} maxLength={30} onBlur={(e) => { const n = e.target.value.trim(); if (n) mudar({ name: n }); renomear(false); }}
          onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") { e.preventDefault(); renomear(false); } }} className="h-7 min-w-0 flex-1 rounded-md border border-line-strong bg-surface px-2 uppercase" />
      ) : <span onDoubleClick={() => editavel && renomear(true)} className="min-w-0 flex-1 truncate font-medium uppercase">{s.name}</span>}
      {editavel ? <span ref={ref}><IconButton icon={Ellipsis} label={`Opções de ${s.name}`} size={14} aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)} className="!size-7" /></span> : null}
      <Flutuante ancora={ref} aberto={menu} fechar={() => setMenu(false)} label={`Opções de ${s.name}`} className="!max-h-[85vh] w-64">
        <MenuItem icon={Pencil} onSelect={() => { setMenu(false); renomear(true); }}>Renomear</MenuItem>
        <MenuSeparator />
        <SeletorDeCor cor={s.cor ?? HEX[s.color]} aparencia={s.aparencia} aoMudar={(cor, aparencia) => mudar({ cor, aparencia })} />
        <MenuSeparator />
        {excluivel ? <MenuItem icon={Trash2} onSelect={() => { setMenu(false); excluir(); }}>Excluir status</MenuItem> : <p className="px-2 py-1 text-xs text-faint">Este status é usado pela plataforma e não pode ser excluído.</p>}
      </Flutuante>
    </li>
  );
}
