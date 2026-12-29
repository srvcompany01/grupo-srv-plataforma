"use client";

/** Partes da tela de tarefa que falam direto com o banco: etiquetas, cronômetro, registros de tempo, mover e comentários. */
import { ArrowRightLeft, Pencil, Play, Plus, Square, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { etiquetasDaTarefaAcao, meusComentariosAcao, temposDaTarefaAcao } from "@/acoes/tarefa-interface";
import { apagarComentarioAcao, apagarTempoAcao, editarComentarioAcao, editarTempoAcao, iniciarCronometroAcao, moverParaListaAcao, pararCronometroAcao } from "@/acoes/tarefas";
import { mencoesDaEdicao, mencoesParaEdicao } from "@/dominio/mencoes";
import { DeleteButton } from "@/components/blocks";
import { useApp } from "@/components/shell/app-context";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/field";
import { MenuItem, Popover } from "@/components/ui/menu";
import { useToast } from "@/components/ui/toast";
import { acertarTempo, aposGravar, comentarioApagado, idDaLista, pessoasParaMencao, refDaTarefa } from "@/lib/dados-reais";
import { hm, type Entry, type Task } from "@/lib/example";

/** Identificador da tarefa no banco, esperando a criação terminar quando ela é nova. */
async function noBanco(id: string): Promise<string> {
  await aposGravar();
  const banco = refDaTarefa(id)?.id;
  if (!banco) throw new Error("A tarefa ainda não está gravada.");
  return banco;
}

export function EtiquetasReais({ task }: { task: Task }) {
  const app = useApp();
  const [todas, setTodas] = useState<string[]>([]);
  const [nova, setNova] = useState("");
  const opcoes = [...new Set([...todas, ...task.tags])].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const carregar = () => void noBanco(task.id).then(etiquetasDaTarefaAcao).then(setTodas).catch(() => {});
  const marcar = (nome: string, sim: boolean) => app.patchTask(task.id, { tags: sim ? [...task.tags, nome] : task.tags.filter((t) => t !== nome) }, `${sim ? "adicionou" : "removeu"} a etiqueta ${nome}`);
  return (
    <>
      {task.tags.map((t) => <Badge key={t}>{t}</Badge>)}
      <Popover label="Etiquetas" trigger={(p) => <IconButton {...p} icon={Plus} label="Editar etiquetas" size={14} className="md:!size-7" onClick={() => { carregar(); p.onClick(); }} />}>
        {() => (
          <div className="flex w-56 flex-col gap-1 p-1">
            {opcoes.map((t) => <label key={t} className="flex min-h-8 items-center gap-2 rounded-md px-1.5 hover:bg-hover"><input type="checkbox" checked={task.tags.includes(t)} onChange={(e) => marcar(t, e.target.checked)} />{t}</label>)}
            {!opcoes.length ? <p className="px-1.5 py-1 text-muted">Nenhuma etiqueta neste espaço.</p> : null}
            <form className="flex gap-1 border-t border-line pt-1" onSubmit={(e) => { e.preventDefault(); const nome = nova.trim(); if (!nome || task.tags.includes(nome)) return; marcar(nome, true); setNova(""); }}>
              <Input aria-label="Nova etiqueta" placeholder="Nova etiqueta" value={nova} maxLength={40} onChange={(e) => setNova(e.target.value)} />
              <Button type="submit" size="sm">Criar</Button>
            </form>
          </div>
        )}
      </Popover>
    </>
  );
}

type Tempos = NonNullable<Awaited<ReturnType<typeof temposDaTarefaAcao>>>;
const dia = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Belem", day: "2-digit", month: "2-digit" });

/** O cronômetro fica no banco: continua contando se a janela for fechada. */
export function TempoReal({ task }: { task: Task }) {
  const app = useApp();
  const toast = useToast();
  const [tempos, setTempos] = useState<Tempos | null>(null);
  const [agora, setAgora] = useState(0);
  const [aberto, setAberto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const rodando = tempos?.registros.find((r) => !r.fim && r.usuarioId === tempos.eu);
  const passou = rodando ? Math.max(0, Math.floor((agora - Date.parse(rodando.inicio)) / 1000)) : 0;

  const ler = useCallback(async () => {
    const t = await temposDaTarefaAcao(await noBanco(task.id));
    setTempos(t);
    setAgora(Date.now());
    return t;
  }, [task.id]);
  useEffect(() => { void ler().catch(() => {}); }, [ler]);
  useEffect(() => { if (!rodando) return; const i = window.setInterval(() => setAgora(Date.now()), 500); return () => window.clearInterval(i); }, [rodando]);

  const fazer = async (acao: (banco: string) => Promise<{ erro?: string; ok?: string } | null>) => {
    setOcupado(true);
    try {
      const r = await acao(await noBanco(task.id));
      if (r?.erro) { toast(r.erro); return; }
      if (r?.ok) toast(r.ok);
      const t = await ler();
      const total = (t?.registros ?? []).reduce((soma, x) => soma + (x.segundos ?? 0), 0);
      acertarTempo(task.id, total);
      app.patchTask(task.id, { seconds: total });
    } catch (e) { toast((e as Error).message); } finally { setOcupado(false); }
  };

  return (
    <>
      <button type="button" disabled={ocupado || !tempos} onClick={() => void fazer((banco) => (rodando ? pararCronometroAcao() : iniciarCronometroAcao(banco)))} className="flex min-h-7 items-center gap-2 rounded-md px-1.5 hover:bg-hover disabled:opacity-50 max-md:min-h-10">
        <span aria-hidden className={`flex size-5 items-center justify-center rounded-full text-white ${rodando ? "bg-action" : "bg-[var(--tile-gray)]"}`}>{rodando ? <Square size={9} className="fill-current" /> : <Play size={10} className="fill-current" />}</span>
        {rodando ? `Parar (${hm(passou)})` : "Iniciar"}
      </button>
      {task.seconds >= 60 ? <button type="button" onClick={() => setAberto(true)} className="text-xs text-faint underline">Total: {hm(task.seconds + passou)}</button> : null}
      <Dialog open={aberto} onClose={() => setAberto(false)} title="Registros de tempo" footer={<Button onClick={() => setAberto(false)}>Fechar</Button>}>
        <ul className="divide-y divide-line">
          {(tempos?.registros ?? []).filter((r) => r.fim).map((r) => {
            const meu = r.usuarioId === tempos?.eu || tempos?.admin;
            return (
              <li key={r.id} className="flex items-center gap-2 py-2">
                <span className="w-12 shrink-0 text-xs text-faint">{dia.format(new Date(r.inicio))}</span>
                <span className="min-w-0 flex-1 truncate">{r.usuarioNome}{r.nota ? `: ${r.nota}` : ""}</span>
                {meu ? (
                  <label className="flex items-center gap-1 text-xs text-muted"><input type="number" min={1} max={1440} defaultValue={Math.max(1, Math.round((r.segundos ?? 0) / 60))} aria-label={`Minutos de ${r.usuarioNome}`} className="h-8 w-20 rounded-md border border-line-strong bg-surface px-1.5"
                    onBlur={(e) => { const m = Math.round(Number(e.target.value)); if (m && m !== Math.max(1, Math.round((r.segundos ?? 0) / 60))) void fazer(() => editarTempoAcao(r.id, m, r.nota ?? "")); }} />min</label>
                ) : <span className="text-xs">{hm(r.segundos ?? 0)}</span>}
                {meu ? <DeleteButton label="Apagar registro" size={14} onConfirm={() => void fazer(() => apagarTempoAcao(r.id))} /> : null}
              </li>
            );
          })}
        </ul>
      </Dialog>
    </>
  );
}

/** Leva a tarefa (como principal) para outra lista e recarrega para mostrar onde ficou. */
export function MoverTarefa({ task }: { task: Task }) {
  const app = useApp();
  const toast = useToast();
  const listas = app.spaces.flatMap((s) => s.folders.flatMap((f) => f.lists)).filter((l) => l !== task.list);
  const mover = async (lista: string) => {
    try {
      const destino = idDaLista(lista);
      if (!destino) throw new Error("Esta lista não está gravada.");
      const r = await moverParaListaAcao(await noBanco(task.id), destino);
      if (r?.erro) { toast(r.erro); return; }
      window.location.reload();
    } catch (e) { toast((e as Error).message); }
  };
  return (
    <Popover label="Mover para outra lista" role="menu" align="end" trigger={(p) => <IconButton {...p} icon={ArrowRightLeft} label="Mover para outra lista" />}>
      {(close) => <div className="max-h-72 overflow-y-auto">{listas.map((l) => <MenuItem key={l} onSelect={() => { close(); void mover(l); }}>{l}</MenuItem>)}</div>}
    </Popover>
  );
}

/** Editar e apagar o próprio comentário. */
export function AcoesDoComentario({ task, comentario }: { task: Task; comentario: Entry }) {
  const app = useApp();
  const toast = useToast();
  const [editando, setEditando] = useState<string | null>(null);
  const posicao = () => task.comments.findIndex((c) => c === comentario || (!!comentario.cid && c.cid === comentario.cid));
  /** O que acabou de ser enviado ainda não tem identificador: procura pelo texto entre os meus. */
  const identificar = async () => {
    if (comentario.cid) return comentario.cid;
    const meus = await meusComentariosAcao(await noBanco(task.id));
    return meus.reverse().find((c) => mencoesParaEdicao(c.texto) === comentario.text)?.id;
  };
  const gravar = async (texto: string | null) => {
    try {
      const id = await identificar();
      if (!id) { toast("Recarregue a página para mudar este comentário."); return; }
      const r = texto === null ? await apagarComentarioAcao(id) : await editarComentarioAcao(id, mencoesDaEdicao(texto, pessoasParaMencao()));
      if (r?.erro) { toast(r.erro); return; }
      const i = posicao();
      if (texto === null) { comentarioApagado(task.id); app.patchTask(task.id, { comments: task.comments.filter((_, j) => j !== i) }); }
      else app.patchTask(task.id, { comments: task.comments.map((c, j) => (j === i ? { ...c, text: texto, cid: id } : c)) });
      setEditando(null);
    } catch (e) { toast((e as Error).message); }
  };
  return (
    <>
      <div className="mt-1 flex justify-end gap-0.5">
        <IconButton icon={Pencil} label="Editar comentário" size={13} className="md:!size-6" onClick={() => setEditando(comentario.text)} />
        <DeleteButton label="Apagar comentário" size={13} onConfirm={() => void gravar(null)} />
      </div>
      <Dialog open={editando !== null} onClose={() => setEditando(null)} title="Editar comentário" footer={<><Button onClick={() => setEditando(null)}>Cancelar</Button><Button variant="primary" disabled={!editando?.trim()} onClick={() => void gravar(editando!.trim())}>Salvar</Button></>}>
        <textarea aria-label="Texto do comentário" rows={4} value={editando ?? ""} onChange={(e) => setEditando(e.target.value)} className="w-full resize-none rounded-lg border border-line-strong bg-surface px-3 py-2" />
      </Dialog>
    </>
  );
}
