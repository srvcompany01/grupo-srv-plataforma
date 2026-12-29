"use client";

import { Maximize, Minus, Plus, Redo2, Trash2, Undo2, Wand2 } from "lucide-react";
import { useRef, useState, type PointerEvent } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { calcularFunil, INFO_NO, NO_ALTURA, NO_LARGURA, NOVO_NO_PADRAO, organizarFunil, TIPOS_NO, type DadosFunil, type TipoNo } from "@/dominio/funil";
import { cn } from "@/lib/cn";
import { brl, nf } from "@/lib/example";
import { useStored } from "@/lib/store";

type Hist = { passado: DadosFunil[]; atual: DadosFunil; futuro: DadosFunil[] };

/** Funil em mapa: etapas livres, ligadas por setas com taxa de conversão. */
export function FunilMapa({ id, inicial }: { id: string; inicial: DadosFunil }) {
  const [h, setH] = useStored<Hist>(`funil-mapa:${id}`, () => ({ passado: [], atual: organizarFunil(inicial), futuro: [] }));
  const [sel, setSel] = useState<{ tipo: "no" | "ligacao"; id: string } | null>(null);
  const [zoom, setZoom] = useState(0.8);
  const arraste = useRef<{ id: string; x: number; y: number } | null>(null);
  const d = h.atual;
  const calc = calcularFunil(d), t = calc.totais;
  const no = (i: string) => d.nos.find((n) => n.id === i);
  const salvar = (novo: DadosFunil) => setH({ passado: [...h.passado.slice(-49), h.atual], atual: novo, futuro: [] });
  const editar = (i: string, p: Partial<DadosFunil["nos"][number]>) => salvar({ ...d, nos: d.nos.map((n) => (n.id === i ? { ...n, ...p } : n)) });
  const adicionar = (tipo: TipoNo) => { const novo = { ...NOVO_NO_PADRAO, id: `n${Date.now()}`, tipo, nome: INFO_NO[tipo].rotulo, x: 0, y: Math.max(0, ...d.nos.map((n) => n.y)) + 100, valor: tipo === "venda" ? 1000 : 0, visitantes: tipo === "trafego" ? 1000 : 0 }; salvar({ ...d, nos: [...d.nos, novo] }); setSel({ tipo: "no", id: novo.id }); };
  const apagar = () => { if (!sel) return; salvar(sel.tipo === "no" ? { nos: d.nos.filter((n) => n.id !== sel.id), ligacoes: d.ligacoes.filter((l) => l.de !== sel.id && l.para !== sel.id) } : { ...d, ligacoes: d.ligacoes.filter((l) => l.id !== sel.id) }); setSel(null); };
  const ligar = (de: string, para: string) => { if (!para || de === para || d.ligacoes.some((l) => l.de === de && l.para === para)) return; salvar({ ...d, ligacoes: [...d.ligacoes, { id: `l${Date.now()}`, de, para, taxa: d.ligacoes.some((l) => l.de === de) ? 20 : 100 }] }); };
  const mover = (e: PointerEvent) => { const a = arraste.current; if (!a) return; const nos = d.nos.map((n) => (n.id === a.id ? { ...n, x: n.x + (e.clientX - a.x) / zoom, y: n.y + (e.clientY - a.y) / zoom } : n)); arraste.current = { ...a, x: e.clientX, y: e.clientY }; setH({ ...h, atual: { ...d, nos } }); };
  const s = sel?.tipo === "no" ? no(sel.id) : undefined, lig = sel?.tipo === "ligacao" ? d.ligacoes.find((l) => l.id === sel.id) : undefined;
  const largura = Math.max(900, ...d.nos.map((n) => n.x + NO_LARGURA + 40)), altura = Math.max(380, ...d.nos.map((n) => n.y + NO_ALTURA + 40));
  return (
    <div className="flex flex-col gap-3">
      <div role="toolbar" aria-label="Adicionar etapa" className="flex flex-wrap items-center gap-1 rounded-xl border border-line bg-surface p-1">
        {TIPOS_NO.map((tp) => <Button key={tp} size="sm" variant="ghost" onClick={() => adicionar(tp)}><span aria-hidden className="size-2.5 rounded-full" style={{ background: INFO_NO[tp].cor }} />{INFO_NO[tp].rotulo}</Button>)}
        <span className="ml-auto flex items-center gap-0.5">
          <Button size="sm" icon={Wand2} onClick={() => salvar(organizarFunil(d))}>Organizar</Button>
          <IconButton icon={Undo2} label="Desfazer" disabled={!h.passado.length} onClick={() => setH({ passado: h.passado.slice(0, -1), atual: h.passado[h.passado.length - 1], futuro: [d, ...h.futuro] })} />
          <IconButton icon={Redo2} label="Refazer" disabled={!h.futuro.length} onClick={() => setH({ passado: [...h.passado, d], atual: h.futuro[0], futuro: h.futuro.slice(1) })} />
          <IconButton icon={Minus} label="Diminuir zoom" onClick={() => setZoom(Math.max(0.3, zoom / 1.25))} /><span className="w-10 text-center text-xs tabular-nums">{Math.round(zoom * 100)}%</span><IconButton icon={Plus} label="Aumentar zoom" onClick={() => setZoom(Math.min(2, zoom * 1.25))} />
          <IconButton icon={Maximize} label="Enquadrar tudo" onClick={() => setZoom(Math.min(1, 900 / largura))} />
        </span>
      </div>
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="overflow-auto rounded-xl border border-line bg-surface" style={{ height: 420 }} tabIndex={0} aria-label="Mapa do funil" onKeyDown={(e) => { if ((e.key === "Delete" || e.key === "Backspace") && !(e.target as Element).closest("input, select")) apagar(); }}>
          <div className="relative touch-none select-none" style={{ width: largura * zoom, height: altura * zoom }} onPointerMove={mover} onPointerUp={() => { arraste.current = null; }}>
            <div className="absolute left-0 top-0 origin-top-left" style={{ width: largura, height: altura, transform: `scale(${zoom})` }}>
              <svg aria-hidden className="absolute inset-0 overflow-visible" width={largura} height={altura}>
                {d.ligacoes.map((l) => { const a = no(l.de), b = no(l.para); if (!a || !b) return null; const x1 = a.x + NO_LARGURA, y1 = a.y + NO_ALTURA / 2, y2 = b.y + NO_ALTURA / 2; return <path key={l.id} d={`M${x1},${y1} C${x1 + 60},${y1} ${b.x - 60},${y2} ${b.x},${y2}`} fill="none" stroke={sel?.id === l.id ? "var(--action)" : "var(--muted)"} strokeWidth={2.5} />; })}
              </svg>
              {d.ligacoes.map((l) => { const a = no(l.de), b = no(l.para); if (!a || !b) return null; return <button key={l.id} type="button" onClick={() => setSel({ tipo: "ligacao", id: l.id })} className={cn("absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-md border bg-raised px-1.5 text-xs", sel?.id === l.id ? "border-action" : "border-line")} style={{ left: (a.x + NO_LARGURA + b.x) / 2, top: (a.y + b.y + NO_ALTURA) / 2 }}>{nf(l.taxa)}% · {nf(calc.fluxo[l.id] ?? 0)}</button>; })}
              {d.nos.map((n) => (
                <div key={n.id} role="button" tabIndex={0} onFocus={() => setSel({ tipo: "no", id: n.id })} onPointerDown={(e) => { setSel({ tipo: "no", id: n.id }); arraste.current = { id: n.id, x: e.clientX, y: e.clientY }; setH({ ...h, passado: [...h.passado.slice(-49), d], futuro: [] }); }}
                  className={cn("absolute flex cursor-grab overflow-hidden rounded-lg border bg-raised", sel?.id === n.id ? "border-action" : "border-line-strong")} style={{ left: n.x, top: n.y, width: NO_LARGURA, height: NO_ALTURA }}>
                  <span aria-hidden className="w-2 shrink-0" style={{ background: INFO_NO[n.tipo].cor }} />
                  <span className="min-w-0 px-2 py-1.5"><span className="block truncate font-semibold">{n.nome}</span><span className="block truncate text-xs text-muted">{nf(calc.nos[n.id]?.visitantes ?? 0)} pessoas{n.tipo === "venda" ? ` · ${brl(calc.nos[n.id]?.receita ?? 0)}` : ""}</span>{calc.nos[n.id]?.excesso ? <span className="block text-[10px] text-bad">Saídas somam mais de 100%</span> : null}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <aside aria-label="Detalhes" className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3">
          {s ? (<>
            <Field label="Nome">{(p) => <Input {...p} value={s.nome} onChange={(e) => editar(s.id, { nome: e.target.value })} />}</Field>
            <Field label="Tipo">{(p) => <Select {...p} value={s.tipo} onChange={(e) => editar(s.id, { tipo: e.target.value as TipoNo })}>{TIPOS_NO.map((tp) => <option key={tp} value={tp}>{INFO_NO[tp].rotulo}</option>)}</Select>}</Field>
            {d.ligacoes.some((l) => l.para === s.id) ? <p className="text-xs text-muted">Recebe {nf(calc.nos[s.id]?.visitantes ?? 0)} pessoas das etapas anteriores.</p> : <Field label="Visitantes que entram aqui">{(p) => <Input {...p} type="number" min={0} value={s.visitantes} onChange={(e) => editar(s.id, { visitantes: Number(e.target.value) })} />}</Field>}
            <Field label="Investimento nesta etapa (R$)">{(p) => <Input {...p} type="number" min={0} value={s.custo} onChange={(e) => editar(s.id, { custo: Number(e.target.value) })} />}</Field>
            {s.tipo === "venda" ? <Field label="Valor de cada venda (R$)">{(p) => <Input {...p} type="number" min={0} value={s.valor} onChange={(e) => editar(s.id, { valor: Number(e.target.value) })} />}</Field> : null}
            <Field label="Ligar a outra etapa">{(p) => <Select {...p} value="" onChange={(e) => ligar(s.id, e.target.value)}><option value="">Escolha…</option>{d.nos.filter((n) => n.id !== s.id).map((n) => <option key={n.id} value={n.id}>{n.nome}</option>)}</Select>}</Field>
            <Button variant="danger" icon={Trash2} onClick={apagar}>Excluir etapa</Button>
          </>) : lig ? (<>
            <p className="font-semibold">{no(lig.de)?.nome} → {no(lig.para)?.nome}</p>
            <Field label="Taxa de conversão (%)">{(p) => <Input {...p} type="number" min={0} max={100} value={lig.taxa} onChange={(e) => salvar({ ...d, ligacoes: d.ligacoes.map((l) => (l.id === lig.id ? { ...l, taxa: Math.min(100, Math.max(0, Number(e.target.value))) } : l)) })} />}</Field>
            <Button variant="danger" icon={Trash2} onClick={apagar}>Excluir ligação</Button>
          </>) : <p className="text-xs text-muted">Adicione etapas pela barra, arraste para posicionar, escolha a etapa para ligá-la a outra e clique no número da ligação para definir quantos % avançam.</p>}
        </aside>
      </div>
      <dl className="flex flex-wrap gap-x-5 gap-y-1 rounded-xl border border-line bg-surface px-3 py-2">
        {[["Entradas", nf(t.entrada)], ["Leads", nf(t.leads)], ["Vendas", nf(t.vendas)], ["Conversão", t.conversao === null ? "—" : `${(t.conversao * 100).toFixed(2).replace(".", ",")}%`], ["Investimento", brl(t.custo)], ["Receita", brl(t.receita)], ["Lucro", brl(t.lucro)], ["Custo/lead", t.cpl === null ? "—" : brl(t.cpl)], ["Custo/venda", t.cac === null ? "—" : brl(t.cac)], ["ROAS", t.roas === null ? "—" : `${t.roas.toFixed(1).replace(".", ",")}x`]].map(([k, v]) => <div key={k}><dt className="text-[10px] uppercase text-faint">{k}</dt><dd className="font-semibold tabular-nums">{v}</dd></div>)}
      </dl>
    </div>
  );
}
