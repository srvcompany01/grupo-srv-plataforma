"use client";

/** A central da pessoa: foto, nome, cargo e as abas Atividade, Tarefas, Comentários, Calendário e Gráfico organizacional. */
import { AlarmClock, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { definirCargoEChefeAcao, definirMinhaFotoAcao, lerPerfisAcao, minhaAtividadeAcao } from "@/acoes/atalhos";
import { dataLocal, horaLocal, somarDias } from "@/dominio/agenda";
import { formaCiclo, grupoDoDia, montarOrganograma, type Grupo, type Lembrete, type NoOrganograma } from "@/dominio/atalhos";
import type { ItemMinhaAtividade, Perfis } from "@/servicos/atalhos";
import { alterarLembrete, carregarLembretes, excluirLembrete, lembretes, meuId, nomeDaPessoa, porMinhaFoto } from "@/lib/atalhos";
import { atribuidosAMim } from "@/lib/dados-extras";
import { extrasOk, papelReal, quando, tarefaDoBanco } from "@/lib/dados-reais";
import { TODAY, type EVENTS, type Task } from "@/lib/example";
import { ME } from "@/lib/profile";
import { read, useVersion } from "@/lib/store";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { LoadingRows } from "@/components/ui/states";
import { MenuItem, Popover } from "@/components/ui/menu";
import { Tabs } from "@/components/ui/tabs";
import { useApp } from "../app-context";
import { AnexosDoLembrete } from "./Lembretes";

export type AbaCentral = "atividade" | "tarefas" | "comentarios" | "calendario" | "organograma";
const PAPEL = { admin: "Administrador", gestor: "Gestor", membro: "Membro" } as const;
const feita = (t: Task) => t.status === "publicado";
const MAIS: { id: AbaCentral; name: string }[] = [{ id: "calendario", name: "Calendário" }, { id: "organograma", name: "Gráfico organizacional" }];

const Vazio = ({ children }: { children: ReactNode }) => <p className="py-2 text-faint">{children}</p>;

/** Foto reduzida a um quadrado pequeno, para caber no banco. */
async function reduzir(arquivo: File): Promise<string> {
  const img = await createImageBitmap(arquivo);
  const lado = Math.min(img.width, img.height), tela = document.createElement("canvas");
  tela.width = tela.height = 256;
  tela.getContext("2d")!.drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, 256, 256);
  return tela.toDataURL("image/jpeg", 0.82);
}

function LinhaTarefaCentral({ t, abrir, extra }: { t: Task; abrir: (id: string) => void; extra?: string }) {
  return (
    <li><button type="button" onClick={() => abrir(t.id)} className="flex min-h-9 w-full items-center gap-2 rounded-lg px-2 text-left hover:bg-hover">
      <span className={cn("min-w-0 flex-1 truncate", feita(t) && "line-through")}>{t.title}</span>
      {extra ? <span className="max-w-32 truncate text-xs text-muted">{extra}</span> : null}
      <span className="shrink-0 text-xs tabular-nums text-faint">{t.due ? t.due.slice(8, 10) + "/" + t.due.slice(5, 7) : ""}</span>
    </button></li>
  );
}

function LinhaLembrete({ l }: { l: Lembrete }) {
  return (
    <li className="flex items-start gap-2 px-2 py-1">
      <input type="checkbox" aria-label={`Concluir lembrete ${l.titulo}`} checked={!!l.feitoEm} disabled={l.para !== meuId()} className="mt-1" onChange={(e) => alterarLembrete(l.id, { feitoEm: e.target.checked ? new Date().toISOString() : null })} />
      <span className="min-w-0 flex-1">
        <span className={cn("flex items-center gap-1", l.feitoEm && "line-through")}><AlarmClock size={13} aria-hidden className="shrink-0 text-muted" /><span className="truncate">{l.titulo}</span></span>
        <span className="block text-xs text-muted">{quando(l.quando)}{l.de !== l.para ? (l.para === meuId() ? ` · de ${nomeDaPessoa(l.de)}` : ` · para ${nomeDaPessoa(l.para)}${l.feitoEm ? " (concluído)" : ""}`) : ""}</span>
        <AnexosDoLembrete l={l} />
      </span>
      <IconButton icon={Trash2} size={14} label={`Excluir lembrete ${l.titulo}`} onClick={() => excluirLembrete(l.id)} />
    </li>
  );
}

function Tarefas({ abrir }: { abrir: (id: string) => void }) {
  const app = useApp();
  const eu = meuId();
  const minhas = app.allTasks.filter((t) => t.owners.includes(ME));
  const meusLembretes = lembretes().filter((l) => l.para === eu);
  const doGrupo = (g: Grupo) => ({
    tarefas: minhas.filter((t) => !feita(t) && grupoDoDia(t.due, TODAY) === g),
    lembretes: meusLembretes.filter((l) => !l.feitoEm && grupoDoDia(dataLocal(l.quando), TODAY) === g),
  });
  const grupos: { nome: string; tarefas: Task[]; lembretes: Lembrete[] }[] = [
    ...(["Hoje", "Em atraso", "Próximo", "Não programado"] as Grupo[]).map((g) => ({ nome: g, ...doGrupo(g) })),
    { nome: "Feito", tarefas: minhas.filter(feita), lembretes: meusLembretes.filter((l) => l.feitoEm) },
    { nome: "Delegado", tarefas: app.allTasks.filter((t) => !feita(t) && t.history[0]?.who === ME && t.owners.length > 0 && !t.owners.includes(ME)), lembretes: lembretes().filter((l) => l.de === eu && l.para !== eu) },
  ];
  return (
    <div className="divide-y divide-line">
      {grupos.map((g) => (
        <details key={g.nome} open={g.nome === "Hoje"}>
          <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-1"><span className="font-semibold">{g.nome}</span><span className="text-xs text-faint">{g.tarefas.length + g.lembretes.length}</span></summary>
          {g.tarefas.length + g.lembretes.length === 0 ? <Vazio>{g.nome === "Hoje" ? "As tarefas e os lembretes atribuídos a você aparecem aqui." : "Nada aqui."}</Vazio> : (
            <ul className="pb-2">
              {g.lembretes.map((l) => <LinhaLembrete key={l.id} l={l} />)}
              {g.tarefas.slice(0, 100).map((t) => <LinhaTarefaCentral key={t.id} t={t} abrir={abrir} extra={g.nome === "Delegado" ? t.owners.join(", ") : t.list} />)}
            </ul>
          )}
        </details>
      ))}
    </div>
  );
}

function Atividade({ abrir }: { abrir: (id: string) => void }) {
  const [itens, setItens] = useState<ItemMinhaAtividade[] | null>(null);
  const [erro, setErro] = useState("");
  useEffect(() => { void minhaAtividadeAcao().then((r) => { setItens(r.dados ?? []); setErro(r.erro ?? ""); }).catch(() => { setItens([]); setErro("Não foi possível carregar."); }); }, []);
  if (!itens) return <LoadingRows rows={5} />;
  if (erro) return <p role="alert" className="py-2 text-bad">{erro}</p>;
  if (!itens.length) return <Vazio>O que você fizer nas tarefas aparece aqui.</Vazio>;
  return (
    <ul className="divide-y divide-line">
      {itens.map((i) => (
        <li key={i.id}><button type="button" onClick={() => { const id = tarefaDoBanco(i.tarefaId); if (id) abrir(id); }} className="block w-full px-1 py-2 text-left hover:bg-hover">
          <span className="block truncate font-medium">{i.tarefa}</span><span className="block text-muted">{i.texto}</span><span className="block text-xs text-faint">{quando(i.em)}</span>
        </button></li>
      ))}
    </ul>
  );
}

type Fala = { chave: string; task: string; titulo: string; texto: string; quando: string };
function falas(tarefas: Task[]): { atribuidos: Fala[]; mencoes: Fala[] } {
  return {
    atribuidos: atribuidosAMim().map((c) => ({ chave: c.id, task: c.task, titulo: c.title, texto: c.text, quando: c.when })),
    mencoes: tarefas.flatMap((t) => t.comments.filter((c) => c.who !== ME && c.text.includes(`@${ME}`)).map((c, i) => ({ chave: c.cid ?? `${t.id}-${i}`, task: t.id, titulo: `${c.who} em “${t.title}”`, texto: c.text, quando: c.when }))),
  };
}
function Comentarios({ abrir }: { abrir: (id: string) => void }) {
  const f = falas(useApp().allTasks);
  return (
    <div className="flex flex-col gap-3">
      {([["Atribuídos a você", f.atribuidos], ["Menções a você", f.mencoes]] as const).map(([nome, itens]) => (
        <section key={nome}>
          <h3 className="font-semibold">{nome} <span className="text-xs font-normal text-faint">{itens.length}</span></h3>
          {!itens.length ? <Vazio>Nenhum.</Vazio> : <ul className="divide-y divide-line">{itens.map((i) => <li key={i.chave}><button type="button" onClick={() => abrir(i.task)} className="block w-full px-1 py-2 text-left hover:bg-hover"><span className="block truncate font-medium">{i.titulo}</span><span className="line-clamp-2 text-muted">{i.texto}</span><span className="block text-xs text-faint">{i.quando}</span></button></li>)}</ul>}
        </section>
      ))}
    </div>
  );
}

const mesPorExtenso = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
function Calendario({ abrir, abrirAgenda }: { abrir: (id: string) => void; abrirAgenda: () => void }) {
  const app = useApp();
  const [dia, setDia] = useState(TODAY);
  const eventos = read<(typeof EVENTS)[number][]>("eventos", []);
  const tarefas = app.allTasks.filter((t) => t.owners.includes(ME) && t.due);
  const meus = lembretes().filter((l) => l.para === meuId());
  const primeiro = `${dia.slice(0, 7)}-01`;
  const inicio = somarDias(primeiro, -new Date(`${primeiro}T12:00:00Z`).getUTCDay());
  const tem = (d: string) => tarefas.some((t) => t.due === d) || eventos.some((e) => e.date === d) || meus.some((l) => dataLocal(l.quando) === d);
  const virar = (n: number) => { const [a, m] = dia.split("-").map(Number); setDia(new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 10)); };
  const doDia = { tarefas: tarefas.filter((t) => t.due === dia), eventos: eventos.filter((e) => e.date === dia), lembretes: meus.filter((l) => dataLocal(l.quando) === dia) };
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1"><IconButton icon={ChevronLeft} label="Mês anterior" onClick={() => virar(-1)} /><p className="flex-1 text-center font-semibold capitalize">{mesPorExtenso.format(new Date(`${primeiro}T12:00:00Z`))}</p><IconButton icon={ChevronRight} label="Próximo mês" onClick={() => virar(1)} /></div>
      <div className="grid grid-cols-7 gap-0.5 text-center text-xs">
        {["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => <span key={i} aria-hidden className="text-faint">{d}</span>)}
        {Array.from({ length: 42 }, (_, i) => somarDias(inicio, i)).map((d) => (
          <button key={d} type="button" aria-label={`Dia ${d.slice(8)}/${d.slice(5, 7)}${tem(d) ? ", com itens" : ""}`} aria-pressed={d === dia} onClick={() => setDia(d)}
            className={cn("flex h-9 flex-col items-center justify-center rounded-lg hover:bg-hover", d.slice(0, 7) !== primeiro.slice(0, 7) && "text-faint", d === TODAY && "font-bold text-link", d === dia && "bg-tint text-tint-ink")}>
            {Number(d.slice(8))}<span aria-hidden className={cn("size-1 rounded-full", tem(d) ? "bg-action" : "bg-transparent")} />
          </button>
        ))}
      </div>
      {doDia.tarefas.length + doDia.eventos.length + doDia.lembretes.length === 0 ? <Vazio>Nada neste dia.</Vazio> : (
        <ul>
          {doDia.eventos.map((e) => <li key={`e${e.id}`} className="flex min-h-9 items-center gap-2 px-2"><span className="text-xs tabular-nums text-muted">{e.time}</span><span className="min-w-0 truncate">{e.title}</span></li>)}
          {doDia.lembretes.map((l) => <li key={l.id} className="flex min-h-9 items-center gap-2 px-2"><span className="text-xs tabular-nums text-muted">{horaLocal(l.quando)}</span><AlarmClock size={13} aria-hidden /><span className={cn("min-w-0 truncate", l.feitoEm && "line-through")}>{l.titulo}</span></li>)}
          {doDia.tarefas.map((t) => <LinhaTarefaCentral key={t.id} t={t} abrir={abrir} extra={t.list} />)}
        </ul>
      )}
      <Button variant="ghost" onClick={abrirAgenda}>Abrir a Agenda</Button>
    </div>
  );
}

function Organograma({ perfis, recarregar }: { perfis: Perfis; recarregar: () => Promise<void> }) {
  const admin = papelReal() === "admin" && extrasOk();
  const [editando, setEditando] = useState<{ id: string; cargo: string; chefe: string } | null>(null);
  const [erro, setErro] = useState("");
  const salvar = async () => {
    if (!editando) return;
    const r = await definirCargoEChefeAcao(editando.id, editando).catch(() => ({ erro: "Não foi possível falar com o servidor." }));
    if (r?.erro) return setErro(r.erro);
    setEditando(null); setErro("");
    await recarregar();
  };
  const no = (n: NoOrganograma<Perfis["pessoas"][number]>) => {
    const info = perfis.organograma[n.pessoa.id];
    return (
      <li key={n.pessoa.id}>
        <div className="flex items-center gap-2 py-1">
          {n.pessoa.foto ? <img src={n.pessoa.foto} alt="" className="size-8 rounded-full object-cover" /> : <Avatar name={n.pessoa.nome} size={32} />}
          <span className="min-w-0 flex-1"><span className="block truncate font-medium">{n.pessoa.nome}</span><span className="block truncate text-xs text-muted">{info?.cargo || "Cargo não informado"}</span></span>
          {admin ? <Button size="sm" variant="ghost" aria-label={`Editar ${n.pessoa.nome}`} onClick={() => { setErro(""); setEditando({ id: n.pessoa.id, cargo: info?.cargo ?? "", chefe: info?.chefe ?? "" }); }}>Editar</Button> : null}
        </div>
        {editando?.id === n.pessoa.id ? (
          <form className="mb-2 flex flex-col gap-2 rounded-lg border border-line p-2" onSubmit={(e) => { e.preventDefault(); void salvar(); }}>
            <Field label="Cargo">{(p) => <Input {...p} autoFocus maxLength={80} value={editando.cargo} onChange={(e) => setEditando({ ...editando, cargo: e.target.value })} />}</Field>
            <Field label="Responde a">{(p) => <Select {...p} value={editando.chefe} onChange={(e) => setEditando({ ...editando, chefe: e.target.value })}>
              <option value="">Ninguém (topo)</option>
              {perfis.pessoas.filter((x) => !formaCiclo(perfis.organograma, n.pessoa.id, x.id)).map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
            </Select>}</Field>
            {erro ? <p role="alert" className="text-xs text-bad">{erro}</p> : null}
            <div className="flex justify-end gap-2"><Button size="sm" onClick={() => setEditando(null)}>Cancelar</Button><Button size="sm" variant="primary" type="submit">Salvar</Button></div>
          </form>
        ) : null}
        {n.filhos.length ? <ul className="ml-4 border-l border-line pl-3">{n.filhos.map(no)}</ul> : null}
      </li>
    );
  };
  return (
    <div className="flex flex-col gap-2">
      {extrasOk() ? null : <p role="note" className="rounded-lg bg-warn-bg px-3 py-2 text-warn">Para definir cargos e quem responde a quem, falta atualizar o banco.</p>}
      <ul>{montarOrganograma(perfis.pessoas, perfis.organograma).map(no)}</ul>
    </div>
  );
}

export function Central({ aba, mudarAba, fechar }: { aba: AbaCentral | null; mudarAba: (a: AbaCentral) => void; fechar: () => void }) {
  useVersion();
  const app = useApp();
  const [perfis, setPerfis] = useState<Perfis | null>(null);
  const [erro, setErro] = useState("");
  const recarregar = useCallback(async () => {
    const r = await lerPerfisAcao().catch(() => ({ dados: undefined, erro: "Não foi possível falar com o servidor." }));
    if (r.dados) setPerfis(r.dados);
    setErro(r.erro ?? "");
  }, []);
  const aberta = !!aba;
  useEffect(() => { if (aberta) { void recarregar(); void carregarLembretes(); } }, [aberta, recarregar]);
  if (!aba) return null;
  const abrir = (id: string) => { fechar(); app.openTask(id); };
  const eu = meuId();
  const cargo = perfis?.organograma[eu]?.cargo;
  const status = read<Record<string, string>>("statusEquipe", {})[ME];
  const abertas = app.allTasks.filter((t) => t.owners.includes(ME) && !feita(t)).length + lembretes().filter((l) => l.para === eu && !l.feitoEm).length;
  const nFalas = falas(app.allTasks);
  const trocarFoto = async (arquivo?: File) => {
    if (!arquivo) return;
    try {
      const foto = await reduzir(arquivo);
      const r = await definirMinhaFotoAcao(foto);
      if (r?.erro) return setErro(extrasOk() ? r.erro : "Para guardar a foto, falta atualizar o banco.");
      porMinhaFoto(foto);
      await recarregar();
    } catch { setErro("Não foi possível usar essa imagem."); }
  };
  return (
    <Dialog open onClose={fechar} title="Sua central" variant="right">
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <label className="relative shrink-0 cursor-pointer rounded-full focus-within:outline-2 focus-within:outline-action" title="Trocar foto">
            <Avatar name={ME} size={72} />
            <input type="file" accept="image/*" className="sr-only" aria-label="Trocar foto" onChange={(e) => { void trocarFoto(e.target.files?.[0]); e.target.value = ""; }} />
            <span aria-hidden className="mt-1 block text-center text-xs text-link">Trocar foto</span>
          </label>
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold">{ME}</p>
            <p className="text-muted">{cargo ? `${cargo} · ` : ""}{PAPEL[papelReal()]}</p>
            <p className="flex items-center gap-1.5 text-ok"><span aria-hidden className="size-2 rounded-full bg-ok" />On-line{status && status !== "Disponível" && status !== "Ausente" ? ` · ${status}` : ""}</p>
          </div>
        </div>
        {erro ? <p role="alert" className="text-sm text-bad">{erro}</p> : null}
        {/* Como no ClickUp: três abas à vista e as outras em "2 mais...". A aberta sempre aparece. */}
        <div className="flex items-center gap-1 border-b border-line">
          <div className="min-w-0 flex-1"><Tabs bare label="Seções da central" value={aba} onChange={(id) => mudarAba(id as AbaCentral)} items={[
            { id: "atividade", name: "Atividade" }, { id: "tarefas", name: "Tarefas", count: abertas }, { id: "comentarios", name: "Comentários", count: nFalas.atribuidos.length + nFalas.mencoes.length },
            ...MAIS.filter((m) => m.id === aba),
          ]} /></div>
          <Popover label="Mais seções" align="end" role="menu" trigger={(p) => <button type="button" {...p} className="h-8 shrink-0 rounded-lg px-2 text-muted hover:bg-hover">2 mais...</button>}>
            {(close) => MAIS.map((m) => <MenuItem key={m.id} checked={aba === m.id} onSelect={() => { close(); mudarAba(m.id); }}>{m.name}</MenuItem>)}
          </Popover>
        </div>
        {aba === "atividade" ? <Atividade abrir={abrir} />
          : aba === "tarefas" ? <Tarefas abrir={abrir} />
            : aba === "comentarios" ? <Comentarios abrir={abrir} />
              : aba === "calendario" ? <Calendario abrir={abrir} abrirAgenda={() => { fechar(); app.navigate("agenda"); }} />
                : perfis ? <Organograma perfis={perfis} recarregar={recarregar} /> : <LoadingRows rows={5} />}
      </div>
    </Dialog>
  );
}
