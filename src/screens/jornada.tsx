"use client";

import { DeleteAction } from "@/components/blocks";
import { ArrowDown, ArrowUp, Check, Ellipsis, Highlighter, ImagePlus, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { DEFAULT_RATES, journeyTemplate, type CheckItem, type Journey, type JourneyRow, type JourneyStage, type RowKind } from "@/lib/journey";
import { Button, IconButton } from "@/components/ui/button";
import { Switch } from "@/components/ui/field";
import { ICONS, IconGrid } from "@/components/ui/icon-choice";
import { MenuItem, Popover } from "@/components/ui/menu";
import { Dialog } from "@/components/ui/dialog";
import { Confirm } from "@/components/blocks";
import { BotaoCor } from "@/components/ui/seletor-cor";

const SLAB = 'font-[family-name:Pridi] font-medium';
const KINDS: [RowKind, string][] = [["texto", "Texto"], ["topicos", "Tópicos"], ["checklist", "Checklist"], ["circulo", "Círculos"]];

/** Texto com destaque: o que estiver entre ** sai em vermelho. */
const rich = (s: string) => s.split(/\*\*([\s\S]+?)\*\*/g).map((part, i) => (i % 2 ? <strong key={i} className="font-bold text-bad">{part}</strong> : part));

function Editable({ value, onChange, label, list }: { value: string; onChange: (v: string) => void; label: string; list?: boolean }) {
  const [editing, setEditing] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const highlight = () => {
    const el = area.current!;
    const a = el.selectionStart, b = el.selectionEnd;
    if (a === b) return;
    const sel = value.slice(a, b);
    onChange(sel.startsWith("**") && sel.endsWith("**") ? value.slice(0, a) + sel.slice(2, -2) + value.slice(b) : `${value.slice(0, a)}**${sel}**${value.slice(b)}`);
    el.focus();
  };
  if (!editing) {
    return (
      <button type="button" onClick={() => setEditing(true)} title="Clique para editar" className="block min-h-10 w-full cursor-text rounded-md p-1 text-left hover:bg-hover">
        <span className="sr-only">Editar {label}: </span>
        {!value.trim() ? <span className="text-faint">Escreva aqui</span> : list ? value.split("\n").filter((l) => l.trim()).map((l, i) => <span key={i} className="mb-1 flex gap-1">{l.trim() === "..." ? null : <span aria-hidden>•</span>}<span className="min-w-0 [overflow-wrap:anywhere]">{rich(l)}</span></span>) : <span className="whitespace-pre-line [overflow-wrap:anywhere]">{rich(value)}</span>}
      </button>
    );
  }
  return (
    <div onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setEditing(false); }} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setEditing(false); } }}>
      <textarea ref={area} autoFocus aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} rows={4} className="field-sizing-content w-full resize-none rounded-md border border-line-strong bg-surface p-1 max-md:text-[16px]" />
      <div className="flex flex-wrap items-center gap-1">
        <Button size="sm" icon={Highlighter} onMouseDown={(e) => e.preventDefault()} onClick={highlight}>Destacar</Button>
        <Button size="sm" variant="primary" onClick={() => setEditing(false)}>Pronto</Button>
      </div>
      {list ? <p className="text-xs text-faint">Um tópico por linha.</p> : null}
    </div>
  );
}

/** Campo que parece texto e cresce com o conteúdo. */
const Plain = ({ value, onChange, label, className }: { value: string; onChange: (v: string) => void; label: string; className?: string }) => (
  <textarea aria-label={label} rows={1} value={value} onChange={(e) => onChange(e.target.value)} className={cn("field-sizing-content w-full resize-none rounded-md border border-transparent bg-transparent px-1 hover:border-line-strong focus:border-line-strong max-md:text-[16px]", className)} />
);

const Glyph = ({ icon, size = 20 }: { icon: string; size?: number }) => { const I = ICONS[icon]?.[0]; return I ? <I size={size} aria-hidden /> : null; };

/** Janela de opções: nunca fica cortada pelas bordas do mapa. */
function Options({ label, className, children }: { label: string; className?: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-label={label} aria-haspopup="dialog" title={label} onClick={() => setOpen(true)} className={cn("flex size-6 shrink-0 items-center justify-center rounded-md max-md:size-9", className)}><Ellipsis size={15} aria-hidden /></button>
      <Dialog open={open} onClose={() => setOpen(false)} title={label}>{children(() => setOpen(false))}</Dialog>
    </>
  );
}

export function JourneyMapView({ map, onChange, study }: { map: Journey; onChange: (next: Journey) => void; study: (stageId: string) => ReactNode }) {
  const [reset, setReset] = useState(false);
  const { stages, rows } = map;
  const patch = (p: Partial<Journey>) => onChange({ ...map, ...p });
  const setStage = (id: string, p: Partial<JourneyStage>) => patch({ stages: stages.map((s) => (s.id === id ? { ...s, ...p } : s)) });
  const setRow = (id: string, p: Partial<JourneyRow>) => patch({ rows: rows.map((r) => (r.id === id ? { ...r, ...p } : r)) });
  const moveRow = (i: number, d: number) => { const l = [...rows]; [l[i], l[i + d]] = [l[i + d], l[i]]; patch({ rows: l }); };
  const checks = rows.filter((r) => r.kind === "checklist").flatMap((r) => stages.flatMap((s) => r.checks[s.id] ?? []));
  const arrowsOn = rows.find((r) => r.kind === "circulo")?.id;
  const columns = { gridTemplateColumns: `minmax(7rem, 8.5rem) repeat(${stages.length}, minmax(11rem, 1fr))` };
  const labelCell = "sticky left-0 z-20 flex flex-col items-center justify-center gap-1 bg-surface px-1 py-3 text-center max-md:static";
  const readImage = (file?: File) => { if (!file) return; const r = new FileReader(); r.onload = () => patch({ background: String(r.result) }); r.readAsDataURL(file); };

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-muted">Checklist: <strong className="text-ink">{checks.filter((c) => c.done).length} de {checks.length}</strong> feitos</span>
        <span className="ml-auto" />
        <Switch label="Mostrar o estudo de público" checked={map.showStudy} onChange={(showStudy) => patch({ showStudy })} />
        <Button icon={Plus} onClick={() => patch({ stages: [...stages, { id: `etapa-${Date.now()}`, name: "Nova etapa", icon: "", color: "#666666", rate: "" }] })}>Etapa</Button>
        <Popover label="Adicionar linha" role="menu" align="end" trigger={(p) => <Button {...p} icon={Plus}>Linha</Button>}>
          {(close) => <>{KINDS.map(([kind, name]) => <MenuItem key={kind} onSelect={() => { close(); patch({ rows: [...rows, { id: `linha-${Date.now()}`, label: "Nova linha", kind, icon: "", tag: "", text: {}, checks: {} }] }); }}>{name}</MenuItem>)}</>}
        </Popover>
        <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 font-medium hover:bg-hover focus-within:outline-2 focus-within:outline-action max-md:h-10"><ImagePlus size={15} aria-hidden />Imagem de fundo<input type="file" accept="image/*" className="sr-only" onChange={(e) => { readImage(e.target.files?.[0]); e.target.value = ""; }} /></label>
        {map.background ? <Button variant="ghost" onClick={() => patch({ background: "" })}>Tirar imagem</Button> : null}
        <Button variant="ghost" icon={RotateCcw} onClick={() => setReset(true)}>Restaurar modelo</Button>
      </div>

      <section aria-label="Mapa da jornada de compra" className="relative overflow-hidden rounded-xl border border-line bg-surface">
        {map.background ? <div aria-hidden className="pointer-events-none absolute inset-0 bg-contain bg-right bg-no-repeat opacity-10" style={{ backgroundImage: `url(${map.background})` }} /> : null}
        <div className="relative overflow-x-auto p-3">
          <Plain label="Título do mapa" value={map.title} onChange={(title) => patch({ title })} className={cn(SLAB, "mb-3 text-center text-3xl max-md:!text-2xl")} />
          <div style={{ minWidth: `${7 + stages.length * 11}rem` }}>
            <div className="grid" style={columns}>
              <span className="sticky left-0 z-20 bg-surface max-md:static" />
              {stages.map((s, i) => (
                <div key={s.id} className="p-px">
                  <div className="p-[3px] text-white" style={{ background: `color-mix(in srgb, ${s.color}, black 28%)`, clipPath: "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%, 14px 50%)" }}>
                    <div className="flex min-h-11 items-center gap-1 pl-4 pr-2.5" style={{ background: s.color, clipPath: "polygon(0 0, calc(100% - 13px) 0, 100% 50%, calc(100% - 13px) 100%, 0 100%, 13px 50%)" }}>
                      <Glyph icon={s.icon} size={16} />
                      <input aria-label={`Nome da etapa ${i + 1}`} value={s.name} onChange={(e) => setStage(s.id, { name: e.target.value })} className={cn(SLAB, "min-w-0 flex-1 bg-transparent text-center uppercase text-white max-md:text-[16px]")} />
                      <Options label={`Opções da etapa ${s.name}`} className="hover:bg-white/20">
                        {(close) => (
                          <div className="flex flex-col gap-2 text-ink">
                            <IconGrid none icon={s.icon} onChange={(icon) => setStage(s.id, { icon })} />
                            <label className="flex items-center justify-between gap-2">Cor da etapa<BotaoCor semEfeito rotulo={`Cor da etapa ${s.name}`} cor={s.color} aoMudar={(color) => setStage(s.id, { color })} /></label>
                            <DeleteAction disabled={stages.length < 2} onConfirm={() => { close(); patch({ stages: stages.filter((x) => x.id !== s.id) }); }}>Excluir etapa</DeleteAction>
                          </div>
                        )}
                      </Options>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {rows.map((r, ri) => (
              <div key={r.id} className={cn("grid", ri > 0 && "border-t-2 border-line-strong")} style={columns}>
                <div className={labelCell}>
                  {r.tag.startsWith("+") ? <ArrowDown size={18} aria-hidden className="text-muted" /> : null}
                  {r.tag.startsWith("+") ? <input aria-label={`Marcador de ${r.label}`} value={r.tag} onChange={(e) => setRow(r.id, { tag: e.target.value })} className="w-20 bg-transparent text-center font-bold text-ok" /> : null}
                  <Glyph icon={r.icon} size={22} />
                  <Plain label={`Nome da linha ${ri + 1}`} value={r.label} onChange={(label) => setRow(r.id, { label })} className={cn(SLAB, "text-center text-base leading-snug")} />
                  {r.tag && !r.tag.startsWith("+") ? <input aria-label={`Marcador de ${r.label}`} value={r.tag} onChange={(e) => setRow(r.id, { tag: e.target.value })} className="w-20 bg-transparent text-center font-bold text-bad" /> : null}
                  <Options label={`Opções da linha ${r.label}`} className="text-faint hover:bg-hover">
                    {(close) => (
                      <div className="flex flex-col gap-2 text-left">
                        <IconGrid none icon={r.icon} onChange={(icon) => setRow(r.id, { icon })} />
                        <label className="flex items-center justify-between gap-2">Marcador<input value={r.tag} placeholder="Ex.: -R$" onChange={(e) => setRow(r.id, { tag: e.target.value })} className="h-8 w-28 rounded border border-line-strong bg-surface px-2" /></label>
                        <div className="flex gap-1"><Button size="sm" icon={ArrowUp} disabled={ri === 0} onClick={() => { close(); moveRow(ri, -1); }}>Subir</Button><Button size="sm" icon={ArrowDown} disabled={ri === rows.length - 1} onClick={() => { close(); moveRow(ri, 1); }}>Descer</Button></div>
                        <DeleteAction  onConfirm={() => { close(); patch({ rows: rows.filter((x) => x.id !== r.id) }); }}>Excluir linha</DeleteAction>
                      </div>
                    )}
                  </Options>
                </div>
                {stages.map((s, i) => {
                  const text = r.text[s.id] ?? "";
                  const write = (v: string) => setRow(r.id, { text: { ...r.text, [s.id]: v } });
                  const items = r.checks[s.id] ?? [];
                  const setItems = (next: CheckItem[]) => setRow(r.id, { checks: { ...r.checks, [s.id]: next } });
                  return (
                    <div key={s.id} className={cn("relative min-w-0 border-l-2 border-line-strong p-2", r.kind === "circulo" && "flex items-center justify-center py-4")}>
                      {r.kind === "texto" || r.kind === "topicos" ? <Editable list={r.kind === "topicos"} label={`${r.label} em ${s.name}`} value={text} onChange={write} /> : null}
                      {r.kind === "circulo" ? (
                        <>
                          {r.id === arrowsOn && i > 0 ? (
                            <div className="absolute top-1/2 z-10 -translate-y-1/2" style={{ right: "calc(50% + 3.5rem)", width: "calc(100% - 7rem)" }}>
                              <label className="absolute bottom-1 left-1/2 flex -translate-x-1/2 items-center rounded bg-surface px-0.5 font-bold">
                                <ArrowUp size={14} aria-hidden className="text-ok" />
                                <input aria-label={`Percentual de ${stages[i - 1].name} para ${s.name}`} inputMode="decimal" value={s.rate} placeholder={String(DEFAULT_RATES[s.id] ?? 10)} onChange={(e) => setStage(s.id, { rate: e.target.value.replace(/[^\d.,]/g, "").replace(",", ".") })} className="w-6 bg-transparent text-right text-bad placeholder:text-bad" />
                                <span aria-hidden className="text-bad">%</span>
                              </label>
                              <span aria-hidden className="block h-0.5 bg-muted" /><span aria-hidden className="absolute -right-0.5 -top-[3px] size-2 rotate-45 border-r-2 border-t-2 border-muted" />
                            </div>
                          ) : null}
                          <div className="flex size-28 flex-col items-center justify-center rounded-full border-4 p-2 text-white" style={{ background: s.color, borderColor: `color-mix(in srgb, ${s.color}, black 28%)` }}>
                            <Glyph icon={r.icon || s.icon} />
                            <Plain label={`${r.label} em ${s.name}`} value={text} onChange={write} className={cn(SLAB, "text-center leading-tight text-white")} />
                          </div>
                        </>
                      ) : null}
                      {r.kind === "checklist" ? (
                        <ul className="flex flex-col gap-1.5">
                          {items.map((c) => (
                            <li key={c.id} className="group flex items-start gap-1">
                              <button type="button" role="checkbox" aria-checked={c.done} aria-label={`Feito: ${c.text || "item"}`} onClick={() => setItems(items.map((x) => (x.id === c.id ? { ...x, done: !x.done } : x)))}
                                className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border-2", c.done ? "border-[#2f7d43] bg-[#2f7d43] text-white" : "border-[#8a7a55] bg-[#f3e2bd]")}>{c.done ? <Check size={12} strokeWidth={3.5} aria-hidden /> : null}</button>
                              <Plain label={`Item de ${r.label} em ${s.name}`} value={c.text} onChange={(v) => setItems(items.map((x) => (x.id === c.id ? { ...x, text: v } : x)))} />
                              <IconButton icon={Trash2} label={`Excluir item ${c.text}`} size={13} onClick={() => setItems(items.filter((x) => x.id !== c.id))} className="size-5 md:opacity-0 md:focus-visible:opacity-100 md:group-hover:opacity-100" />
                            </li>
                          ))}
                          <li><Button size="sm" variant="ghost" icon={Plus} aria-label={`Adicionar item em ${r.label}, ${s.name}`} onClick={() => setItems([...items, { id: `i${Date.now()}`, text: "Novo item", done: false }])}>Item</Button></li>
                        </ul>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ))}

            {map.showStudy ? (
              <div className="grid border-t-2 border-line-strong" style={columns}>
                <div className={labelCell}><span className={cn(SLAB, "text-base leading-snug")}>Do estudo de público</span></div>
                {stages.map((s) => <div key={s.id} className="min-w-0 border-l-2 border-line-strong bg-subtle/50 p-2">{study(s.id)}</div>)}
              </div>
            ) : null}
          </div>
        </div>
      </section>
      <Confirm open={reset} title="Restaurar modelo" text="Voltar o mapa deste cliente ao modelo original? Os textos e marcações feitos aqui serão perdidos." action="Restaurar" onClose={() => setReset(false)} onConfirm={() => onChange(journeyTemplate())} />
    </div>
  );
}
