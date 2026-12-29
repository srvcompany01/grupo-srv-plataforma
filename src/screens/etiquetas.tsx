"use client";

/** Seletor de etiquetas no estilo ClickUp: as escolhidas em cima, as opções coloridas embaixo e a engrenagem para editar. */
import { Settings, Tag, X } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { CORES_ETIQUETA } from "@/dominio/etiquetas";
import { aceitaEtiqueta, corDaEtiqueta, etiquetasDaLista, mudarCliente, mudarEtiqueta, registrarEtiqueta } from "@/lib/dados-reais";
import { CLIENTS, type Task } from "@/lib/example";
import { useVersion } from "@/lib/store";
import { cn } from "@/lib/cn";
import { IconButton } from "@/components/ui/button";
import { Flutuante } from "@/components/ui/flutuante";
import { useApp } from "@/components/shell/app-context";

export const fundo = (cor: string) => `color-mix(in srgb, ${cor} 85%, black)`;

export function Pilula({ cor, children, tirar, nome }: { cor: string; children: ReactNode; tirar?: () => void; nome?: string }) {
  return (
    <span className="inline-flex h-5 max-w-44 items-center gap-1 whitespace-nowrap rounded-full px-2 text-xs font-medium text-white" style={{ background: fundo(cor) }}>
      <span className="truncate">{children}</span>
      {tirar ? <button type="button" aria-label={`Tirar ${nome}`} onClick={tirar} className="-mr-1 flex size-4 items-center justify-center rounded-full opacity-80 hover:bg-white/20 hover:opacity-100"><X size={11} aria-hidden /></button> : null}
    </span>
  );
}

interface Opcao { id: string; nome: string; cor: string }

function Painel({ titulo, opcoes, marcadas, marcar, criar, editar, aviso }:
  { titulo: string; opcoes: Opcao[]; marcadas: string[]; marcar: (id: string, sim: boolean) => void; criar?: (nome: string) => void; editar: (id: string, nome: string, cor: string) => void; aviso?: string }) {
  const [busca, setBusca] = useState("");
  const [mexer, setMexer] = useState(false);
  const [em, setEm] = useState<{ id: string; nome: string; cor: string } | null>(null);
  const q = busca.trim().toLocaleLowerCase("pt-BR");
  const livres = opcoes.filter((o) => (mexer || !marcadas.includes(o.id)) && o.nome.toLocaleLowerCase("pt-BR").includes(q));
  const exata = opcoes.find((o) => o.nome.toLocaleLowerCase("pt-BR") === q);
  const enter = () => {
    if (exata) marcar(exata.id, true); else if (criar && q) criar(busca.trim().slice(0, 40)); else if (livres[0]) marcar(livres[0].id, true); else return;
    setBusca("");
  };
  const salvar = () => { if (!em?.nome.trim()) return; editar(em.id, em.nome.trim(), em.cor); setEm(null); };
  return (
    <div className="w-64">
      <div className="flex min-h-10 flex-wrap items-center gap-1 border-b border-line px-1 pb-1.5">
        {marcadas.map((id) => opcoes.find((o) => o.id === id)).filter((o) => !!o).map((o) => <Pilula key={o.id} cor={o.cor} nome={o.nome} tirar={() => marcar(o.id, false)}>{o.nome}</Pilula>)}
        <input autoFocus value={busca} maxLength={40} aria-label={`Buscar em ${titulo}`} placeholder={marcadas.length ? "" : "Buscar"} onChange={(e) => setBusca(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); enter(); } }} className="h-7 min-w-16 flex-1 bg-transparent outline-none" />
      </div>
      <div className="flex items-center justify-between px-1 pt-1.5 text-xs text-muted">
        <span>{mexer ? "Editar nome e cor" : "Selecione uma opção"}</span>
        <IconButton icon={Settings} label={mexer ? "Terminar edição" : "Editar opções"} size={14} active={mexer} onClick={() => { setMexer(!mexer); setEm(null); }} className="size-7" />
      </div>
      <ul className="flex flex-col pb-1">
        {livres.map((o) => (
          <li key={o.id}>
            {em?.id === o.id ? (
              <form onSubmit={(e) => { e.preventDefault(); salvar(); }} className="flex flex-col gap-1.5 rounded-lg bg-hover p-1.5">
                <input autoFocus value={em.nome} maxLength={40} aria-label="Nome" onChange={(e) => setEm({ ...em, nome: e.target.value })} className="h-8 rounded-md border border-line-strong bg-surface px-2" />
                <span role="group" aria-label="Cor" className="flex flex-wrap gap-1">{[...new Set([...CORES_ETIQUETA, em.cor])].map((c) => <button key={c} type="button" aria-label={`Cor ${c}`} aria-pressed={c === em.cor} onClick={() => setEm({ ...em, cor: c })} className={cn("size-5 rounded-full border-2 border-transparent", c === em.cor && "border-ink")} style={{ background: fundo(c) }} />)}</span>
                <span className="flex gap-1"><button type="submit" className="rounded-md bg-action px-2 py-1 text-xs font-semibold text-white">Salvar</button><button type="button" onClick={() => setEm(null)} className="rounded-md px-2 py-1 text-xs hover:bg-surface">Cancelar</button></span>
              </form>
            ) : (
              <button type="button" onClick={() => (mexer ? setEm({ id: o.id, nome: o.nome, cor: o.cor }) : (marcar(o.id, true), setBusca("")))} className="flex min-h-8 w-full items-center gap-2 rounded-lg px-1 text-left hover:bg-hover max-md:min-h-11"><Pilula cor={o.cor}>{o.nome}</Pilula></button>
            )}
          </li>
        ))}
      </ul>
      {criar && q && !exata ? <button type="button" onClick={enter} className="flex min-h-8 w-full items-center gap-2 rounded-lg px-1 text-left hover:bg-hover">Criar <Pilula cor={corDaEtiqueta("", busca.trim())}>{busca.trim()}</Pilula></button> : null}
      {!livres.length && !(criar && q) ? <p className="px-1 pb-1 text-xs text-faint">{aviso ?? (q ? "Nada com esse nome." : marcadas.length ? "Não há outras opções." : criar ? "Digite um nome para criar." : "Nenhuma opção.")}</p> : null}
    </div>
  );
}

/** Cliente da tarefa: um só, escolhido na caixa. */
export function SeletorCliente({ task, rotulo, className, children }: { task: Task; rotulo: string; className: string; children: ReactNode }) {
  const app = useApp();
  const ref = useRef<HTMLButtonElement>(null);
  const [aberto, setAberto] = useState(false);
  const escolher = (id: string) => app.patchTask(task.id, { client: id }, "mudou o cliente");
  return (
    <>
      <button ref={ref} type="button" aria-label={rotulo} aria-haspopup="dialog" aria-expanded={aberto} onClick={() => setAberto(!aberto)} className={className}>{children}</button>
      <Flutuante ancora={ref} aberto={aberto} fechar={() => setAberto(false)} label="Cliente">
        <Painel titulo="clientes" opcoes={CLIENTS.map((c) => ({ id: c.id, nome: c.name, cor: c.color }))} marcadas={task.client ? [task.client] : []}
          marcar={(id, sim) => { escolher(sim ? id : ""); if (sim) setAberto(false); }} editar={mudarCliente} />
      </Flutuante>
    </>
  );
}

/** Etiquetas da tarefa: várias, e dá para criar novas digitando. */
export function SeletorEtiquetas({ task, sempreVisivel }: { task: Task; sempreVisivel?: boolean }) {
  useVersion();
  const app = useApp();
  const ref = useRef<HTMLSpanElement>(null);
  const [aberto, setAberto] = useState(false);
  const nomes = [...new Set([...etiquetasDaLista(task.list), ...task.tags, ...app.allTasks.filter((t) => t.list === task.list).flatMap((t) => t.tags)])].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const marcar = (nome: string, sim: boolean) => app.patchTask(task.id, { tags: sim ? [...new Set([...task.tags, nome])] : task.tags.filter((t) => t !== nome) }, `${sim ? "adicionou" : "removeu"} a etiqueta ${nome}`);
  const pode = aceitaEtiqueta(task.list);
  return (
    <>
      <span ref={ref} className="inline-flex">
        <IconButton icon={Tag} label={`Etiquetas de ${task.title}`} size={14} aria-haspopup="dialog" aria-expanded={aberto} onClick={() => setAberto(!aberto)} className={cn("size-6", !sempreVisivel && !aberto && "md:opacity-0 md:focus-visible:opacity-100 md:group-hover:opacity-100")} />
      </span>
      <Flutuante ancora={ref} aberto={aberto} fechar={() => setAberto(false)} label="Etiquetas">
        <Painel titulo="etiquetas" opcoes={nomes.map((n) => ({ id: n, nome: n, cor: corDaEtiqueta(task.list, n) }))} marcadas={task.tags} marcar={marcar}
          criar={pode ? (nome) => { registrarEtiqueta(task.list, nome); marcar(nome, true); } : undefined}
          aviso={pode ? undefined : "Esta lista não está em um espaço, por isso não aceita etiqueta."}
          editar={(atual, nome, cor) => { mudarEtiqueta(task.list, atual, nome, cor); if (nome !== atual) app.renameTag(task.list, atual, nome); }} />
      </Flutuante>
    </>
  );
}

export const PilulasDaTarefa = ({ task }: { task: Task }) => <>{task.tags.map((t) => <Pilula key={t} cor={corDaEtiqueta(task.list, t)}>{t}</Pilula>)}</>;
