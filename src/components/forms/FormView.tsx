"use client";

/** Desenha um formulário. O construtor usa como prévia e o link público usa para responder. */
import { ChevronLeft, ChevronRight, ImageIcon, MessageCircle, Play, Star } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { resultFor, uid, type Block, type FormDoc, type Item, type Origin, type Submission } from "@/lib/forms";
import { TODAY } from "@/lib/example";

const RADIUS = { reto: "4px", medio: "12px", redondo: "999px" };
export function themeStyle(f: FormDoc): CSSProperties {
  const { color, background, radius, font } = f.theme;
  const dark = background === "escuro";
  return {
    "--f-color": color, "--f-bg": dark ? "#15161a" : background === "suave" ? `color-mix(in srgb, ${color} 7%, #ffffff)` : "#ffffff",
    "--f-card": dark ? "#202228" : "#ffffff", "--f-ink": dark ? "#f5f5f7" : "#1c1d22", "--f-muted": dark ? "#b4b6bf" : "#5b5d66", "--f-line": dark ? "#3a3d46" : "#d9dae0",
    "--f-radius": RADIUS[radius], "--f-box": radius === "reto" ? "4px" : "14px", background: "var(--f-bg)", color: "var(--f-ink)", fontFamily: font === "serifa" ? 'Pridi, Georgia, serif' : undefined, colorScheme: dark ? "dark" : "light",
  } as CSSProperties;
}

const field = "w-full min-h-11 rounded-[var(--f-box)] border border-[var(--f-line)] bg-[var(--f-card)] px-3 text-[16px] text-[var(--f-ink)] placeholder:text-[var(--f-muted)] aria-invalid:border-[#d92d20]";
const card = "rounded-[var(--f-box)] border border-[var(--f-line)] bg-[var(--f-card)]";

function Carousel({ items }: { items: Item[] }) {
  const [at, setAt] = useState(0);
  const [hover, setHover] = useState(false);
  const n = items.length;
  useEffect(() => {
    if (n < 2 || hover || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const i = window.setInterval(() => setAt((v) => (v + 1) % n), 3500);
    return () => window.clearInterval(i);
  }, [n, hover]);
  if (!n) return null;
  const x = items[at % n];
  const arrow = "absolute top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white";
  return (
    <div role="group" aria-roledescription="carrossel" aria-label="Carrossel" onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)}>
      <div className="relative overflow-hidden rounded-[var(--f-box)]">
        <div key={x.id} className="anim-surgir flex aspect-[16/10] items-end bg-cover bg-center p-4 text-white" style={{ backgroundImage: x.image ? `url(${x.image})` : `linear-gradient(${130 + at * 40}deg, var(--f-color), #1c1d22 140%)` }}><strong className="rounded bg-black/45 px-2 py-1">{x.title}</strong></div>
        {n > 1 ? <><button type="button" aria-label="Slide anterior" className={cn(arrow, "left-2")} onClick={() => setAt((at - 1 + n) % n)}><ChevronLeft size={18} aria-hidden /></button><button type="button" aria-label="Próximo slide" className={cn(arrow, "right-2")} onClick={() => setAt((at + 1) % n)}><ChevronRight size={18} aria-hidden /></button></> : null}
      </div>
      <div className="mt-2 flex justify-center gap-1.5">{items.map((s, i) => <button key={s.id} type="button" aria-label={`Ir para o slide ${i + 1}`} aria-current={i === at % n} onClick={() => setAt(i)} className="size-2 rounded-full" style={{ background: i === at % n ? "var(--f-color)" : "var(--f-line)" }} />)}</div>
    </div>
  );
}

function Countdown({ seconds }: { seconds: number }) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => { setLeft(seconds); const i = window.setInterval(() => setLeft((v) => Math.max(0, v - 1)), 1000); return () => window.clearInterval(i); }, [seconds]);
  const parts = [["horas", Math.floor(left / 3600)], ["min", Math.floor(left / 60) % 60], ["seg", left % 60]] as const;
  return <div role="timer" className="flex justify-center gap-2">{parts.map(([n, v]) => <span key={n} className="flex w-16 flex-col items-center rounded-[var(--f-box)] py-2 text-white" style={{ background: "var(--f-color)" }}><strong className="text-2xl tabular-nums">{String(v).padStart(2, "0")}</strong><span className="text-xs">{n}</span></span>)}</div>;
}

function Loading({ b, onDone }: { b: Block; onDone?: () => void }) {
  const [ms, setMs] = useState(0);
  const total = Math.max(1, b.seconds) * 1000;
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const start = Date.now();
    const i = window.setInterval(() => { const t = Date.now() - start; setMs(t); if (t >= total) { window.clearInterval(i); if (done.current) done.current(); } }, 100);
    return () => window.clearInterval(i);
  }, [total]);
  const pct = Math.min(100, Math.round((ms / total) * 100));
  const at = Math.min(b.items.length - 1, Math.floor((pct / 100) * b.items.length));
  return (
    <div role="status" className="flex flex-col items-center gap-3 py-4 text-center">
      <span aria-hidden className="size-14 rounded-full border-4 border-[var(--f-line)] border-t-[var(--f-color)] motion-safe:animate-spin" />
      <p className="text-lg font-semibold">{b.text}</p>
      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--f-line)]"><div className="h-full" style={{ width: `${pct}%`, background: "var(--f-color)" }} /></div>
      <p className="text-[var(--f-muted)]">{b.items[at]?.title} {pct}%</p>
    </div>
  );
}

type ViewProps = {
  form: FormDoc; index: number; answers: Record<string, string>; errors?: string[]; score: number;
  onAnswer: (b: Block, value: string, option?: Item) => void; onButton: (b: Block) => void; onLoaded?: () => void; onBack?: () => void;
  /** No construtor: bloco escolhido e como escolher outro. */
  selected?: string; onSelect?: (id: string) => void;
};

export function FormView({ form, index, answers, errors = [], score, onAnswer, onButton, onLoaded, onBack, selected, onSelect }: ViewProps) {
  const s = form.steps[Math.min(index, form.steps.length - 1)];
  const { progress, animation, logo } = form.theme;
  const pct = Math.round(((index + 1) / form.steps.length) * 100);
  const render = (b: Block): ReactNode => {
    const value = answers[b.id] ?? "";
    const bad = errors.includes(b.id);
    const warn = bad ? <p role="alert" className="mt-1 text-sm text-[#d92d20]">{b.type === "campo" && value ? "Confira este campo." : "Responda para continuar."}</p> : null;
    const primary = "flex min-h-12 w-full items-center justify-center gap-2 rounded-[var(--f-radius)] px-4 text-base font-semibold text-white";
    switch (b.type) {
      case "titulo": return <h2 className="text-center text-2xl font-semibold leading-tight">{b.text}</h2>;
      case "texto": return <p className="whitespace-pre-line text-center text-[var(--f-muted)]">{b.text}</p>;
      case "imagem": return b.image ? <img src={b.image} alt={b.text} className="w-full rounded-[var(--f-box)]" /> : <div className={cn(card, "flex aspect-video flex-col items-center justify-center gap-1 text-[var(--f-muted)]")}><ImageIcon size={28} aria-hidden /><span>{b.text || "Imagem"}</span></div>;
      case "video": return <div className="flex aspect-video flex-col items-center justify-center gap-2 rounded-[var(--f-box)] bg-[#1c1d22] px-3 text-center text-white"><span className="flex size-12 items-center justify-center rounded-full bg-white/20"><Play size={22} aria-hidden /></span><span className="break-all text-sm">{b.url || "Cole o endereço do vídeo"}</span></div>;
      case "botao": return <button type="button" onClick={() => onButton(b)} className={primary} style={{ background: "var(--f-color)" }}>{b.action === "whatsapp" ? <MessageCircle size={18} aria-hidden /> : null}{b.text}</button>;
      case "escolha": case "multipla": {
        const chosen = value ? value.split(" | ") : [];
        return (
          <fieldset><legend className="mb-2 w-full text-center text-lg font-semibold">{b.text}</legend>
            <div className={b.layout === "cartoes" ? "grid grid-cols-2 gap-2" : "flex flex-col gap-2"}>
              {b.items.map((o) => {
                const on = chosen.includes(o.title);
                return <button key={o.id} type="button" aria-pressed={on} onClick={() => onAnswer(b, b.type === "escolha" ? o.title : (on ? chosen.filter((x) => x !== o.title) : [...chosen, o.title]).join(" | "), o)}
                  className={cn(card, "flex min-h-12 items-center gap-2 px-3 py-2 text-left font-medium transition-colors hover:border-[var(--f-color)]", b.layout === "cartoes" && "flex-col justify-center py-4 text-center", on && "!border-[var(--f-color)] ring-2 ring-[var(--f-color)]")}>
                  {o.emoji ? <span aria-hidden className={b.layout === "cartoes" ? "text-3xl" : "text-lg"}>{o.emoji}</span> : null}<span className="min-w-0 break-words">{o.title}</span>
                </button>;
              })}
            </div>{warn}
          </fieldset>
        );
      }
      case "campo": return (
        <label className="flex flex-col gap-1"><span className="font-medium">{b.text}{b.required ? " *" : ""}</span>
          {b.field === "longo" ? <textarea rows={3} className={cn(field, "py-2")} aria-invalid={bad || undefined} placeholder={b.placeholder} value={value} onChange={(e) => onAnswer(b, e.target.value)} />
            : <input className={field} aria-invalid={bad || undefined} type={b.field === "email" ? "email" : b.field === "telefone" ? "tel" : b.field === "numero" ? "number" : b.field === "data" ? "date" : "text"} placeholder={b.placeholder} value={value} onChange={(e) => onAnswer(b, e.target.value)} />}
          {warn}
        </label>
      );
      case "nota": return (
        <fieldset><legend className="mb-2 w-full text-center font-semibold">{b.text}</legend><div className="grid grid-cols-6 gap-1.5 sm:grid-cols-11">{Array.from({ length: 11 }, (_, n) => <button key={n} type="button" aria-pressed={value === String(n)} onClick={() => onAnswer(b, String(n))} className={cn(card, "min-h-10 font-semibold", value === String(n) && "!border-[var(--f-color)] ring-2 ring-[var(--f-color)]")}>{n}</button>)}</div>{warn}</fieldset>
      );
      case "depoimentos": return (
        <section><h3 className="mb-2 text-center font-semibold">{b.text}</h3><ul className="flex flex-col gap-2">{b.items.map((d) => <li key={d.id} className={cn(card, "p-3")}><div aria-label={`${d.points} de 5 estrelas`} className="flex text-[#f5a623]">{Array.from({ length: 5 }, (_, i) => <Star key={i} size={14} aria-hidden fill={i < d.points ? "currentColor" : "none"} />)}</div><p>“{d.text}”</p><p className="mt-1 text-sm font-semibold">{d.title}</p></li>)}</ul></section>
      );
      case "carrossel": return <Carousel items={b.items} />;
      case "faixa": return (
        <div className="faixa -mx-4 overflow-hidden py-2 text-white" style={{ background: "var(--f-color)" }}>
          <div className="faixa-trilho flex w-max">{[0, 1].map((copy) => <ul key={copy} aria-hidden={copy === 1} className="flex shrink-0">{[...b.items, ...b.items].map((x, i) => <li key={x.id + i} className="whitespace-nowrap px-4 text-sm font-semibold">★ {x.title}</li>)}</ul>)}</div>
        </div>
      );
      case "beneficios": return <ul className="flex flex-col gap-2">{b.items.map((x) => <li key={x.id} className="flex items-center gap-2"><span aria-hidden className="text-xl">{x.emoji}</span><span>{x.title}</span></li>)}</ul>;
      case "contador": return <div className="flex flex-col gap-2 text-center"><p className="font-semibold">{b.text}</p><Countdown seconds={b.seconds} /></div>;
      case "faq": return <section><h3 className="mb-2 text-center font-semibold">{b.text}</h3>{b.items.map((x) => <details key={x.id} className={cn(card, "mb-1.5 px-3")}><summary className="min-h-11 cursor-pointer py-2.5 font-medium">{x.title}</summary><p className="pb-3 text-[var(--f-muted)]">{x.text}</p></details>)}</section>;
      case "carregando": return <Loading b={b} onDone={onLoaded} />;
      case "resultado": {
        const title = resultFor({ ...form, steps: [{ ...s, blocks: [b] }] }, score);
        const r = b.items.find((x) => x.title === title) ?? b.items[0];
        return <div className={cn(card, "border-2 !border-[var(--f-color)] p-4 text-center")}><p className="text-sm text-[var(--f-muted)]">Seu resultado, {score} pontos</p><h2 className="text-2xl font-semibold" style={{ color: form.theme.background === "escuro" ? "var(--f-ink)" : "var(--f-color)" }}>{r?.title}</h2><p>{r?.text}</p></div>;
      }
    }
  };
  return (
    <div className="flex flex-col gap-4 p-4" style={themeStyle(form)}>
      <div className="flex items-center gap-2">
        {onBack && index > 0 ? <button type="button" onClick={onBack} aria-label="Voltar" className="flex size-8 shrink-0 items-center justify-center rounded-full hover:bg-[var(--f-card)]"><ChevronLeft size={18} aria-hidden /></button> : null}
        {logo ? <img src={logo} alt="Logo" className="h-8 max-w-28 object-contain" /> : null}
        {progress === "barra" ? <div role="progressbar" aria-label="Progresso" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--f-line)]"><div className="h-full transition-[width] duration-500" style={{ width: `${pct}%`, background: "var(--f-color)" }} /></div>
          : progress === "etapas" ? <ol aria-label={`Etapa ${index + 1} de ${form.steps.length}`} className="flex flex-1 gap-1">{form.steps.map((x, i) => <li key={x.id} className="h-1.5 flex-1 rounded-full" style={{ background: i <= index ? "var(--f-color)" : "var(--f-line)" }} />)}</ol> : null}
      </div>
      <div key={s?.id} className={cn("flex flex-col gap-4", animation !== "nenhuma" && `anim-${animation}`)}>
        {s?.blocks.map((b) => (onSelect ? (
          <div key={b.id} data-block={b.type} onClickCapture={(e) => { e.preventDefault(); e.stopPropagation(); onSelect(b.id); }} className={cn("relative min-w-0 cursor-pointer rounded-lg outline-offset-4", selected === b.id ? "outline-2 outline-[#d9246d]" : "hover:outline-2 hover:outline-dashed hover:outline-[#d9246d]")}>
            <button type="button" className="sr-only focus:not-sr-only" onClick={() => onSelect(b.id)}>Editar bloco {b.type}</button>
            <div inert>{render(b)}</div>
          </div>
        ) : <div key={b.id} className="min-w-0">{render(b)}</div>))}
      </div>
    </div>
  );
}

const valid = (b: Block, v: string) => {
  if (b.required && !v.trim()) return false;
  if (v && b.type === "campo" && b.field === "email") return /\S+@\S+\.\S+/.test(v);
  if (v && b.type === "campo" && b.field === "telefone") return v.replace(/\D/g, "").length >= 10;
  return true;
};

/** Responde um formulário do começo ao fim. Sem os retornos de registro, serve para testar. */
export interface LigacoesReais { aoResponder: (respostas: Record<string, string>) => void; valido: (b: Block, v: string) => boolean; enviar: (respostas: Record<string, string>) => Promise<boolean>; abrir: (b: Block) => void }
export function FormRunner({ form, origin = "Link comum", onView, onReach, onSave, onNotice, reais }:
  { form: FormDoc; origin?: Origin; onView?: () => void; onReach?: (stepId: string) => void; onSave?: (s: Submission, finished: boolean) => void; onNotice: (m: string) => void; reais?: LigacoesReais }) {
  const [index, setIndex] = useState(0);
  const [trail, setTrail] = useState<number[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [points, setPoints] = useState<Record<string, number>>({});
  const [errors, setErrors] = useState<string[]>([]);
  const [sent, setSent] = useState(false);
  const [end, setEnd] = useState(false);
  const session = useRef(uid("r"));
  const seen = useRef(new Set<string>());
  const s = form.steps[index];
  const score = Object.values(points).reduce((a, b) => a + b, 0);

  useEffect(() => { onView?.(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (s && !seen.current.has(s.id)) { seen.current.add(s.id); onReach?.(s.id); } }, [s?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const submission = (data: Record<string, string>, total: number, complete: boolean): Submission => {
    const named: Record<string, string> = {};
    form.steps.flatMap((x) => x.blocks).forEach((b) => { if (data[b.id]) named[b.text] = data[b.id]; });
    return { id: session.current, date: TODAY, origin, answers: named, score: total, result: resultFor(form, total), complete };
  };
  const go = (target: string) => {
    const at = form.steps.findIndex((x) => x.id === target);
    const next = at >= 0 ? at : index + 1;
    setErrors([]);
    if (next >= form.steps.length) { setEnd(true); return; }
    setTrail([...trail, index]);
    setIndex(next);
  };
  const check = () => {
    const bad = s.blocks.filter((b) => ["escolha", "multipla", "campo", "nota"].includes(b.type) && !(reais?.valido ?? valid)(b, answers[b.id] ?? "")).map((b) => b.id);
    setErrors(bad);
    return !bad.length;
  };
  const chosenTarget = (data: Record<string, string>) => s.blocks.filter((b) => b.type === "escolha").map((b) => b.items.find((o) => o.title === data[b.id])?.go).find(Boolean) ?? "";

  const onAnswer = (b: Block, value: string, option?: Item) => {
    const data = { ...answers, [b.id]: value };
    const nextPoints = option ? { ...points, [b.id]: b.type === "escolha" ? option.points : b.items.filter((o) => value.split(" | ").includes(o.title)).reduce((a, o) => a + o.points, 0) } : points;
    setAnswers(data); reais?.aoResponder(data); setPoints(nextPoints); setErrors(errors.filter((e) => e !== b.id));
    // Lead parcial: guarda o que a pessoa já digitou, mesmo que não envie.
    if (b.type === "campo" && value.trim() && !sent) onSave?.(submission(data, score, false), false);
    // Uma pergunta só, sem botão: avança sozinho, como nos quizzes.
    if (b.type === "escolha" && !s.blocks.some((x) => x.type === "botao" || x.type === "campo" || x.type === "multipla" || (x.type === "escolha" && x.id !== b.id))) window.setTimeout(() => go(option?.go ?? ""), 250);
  };
  const onButton = (b: Block) => {
    if (reais && (b.action === "link" || b.action === "whatsapp")) { reais.abrir(b); return; }
    if (b.action === "link") { onNotice(b.url ? `Demonstração: o link ${b.url} não é aberto.` : "Este botão ainda não tem link."); return; }
    if (b.action === "whatsapp") { onNotice("Demonstração: o WhatsApp não é aberto."); return; }
    if (!check()) return;
    if (reais && b.action === "enviar") { if (!sent) { setSent(true); void reais.enviar(answers).then((ok) => (ok ? go("") : setSent(false))); } return; }
    if (b.action === "enviar" && !sent) { setSent(true); onSave?.(submission(answers, score, true), true); }
    go(chosenTarget(answers));
  };

  if (end || !s) {
    return (
      <div role="status" className="flex flex-col items-center gap-3 p-8 text-center" style={themeStyle(form)}>
        <span aria-hidden className="flex size-12 items-center justify-center rounded-full text-2xl text-white" style={{ background: "var(--f-color)" }}>✓</span>
        <p className="text-lg font-semibold">{form.thanks}</p>
        <button type="button" className="rounded underline" onClick={() => { session.current = uid("r"); seen.current = new Set(); setEnd(false); setSent(false); setIndex(0); setTrail([]); setAnswers({}); setPoints({}); }}>Responder de novo</button>
      </div>
    );
  }
  return <FormView form={form} index={index} answers={answers} errors={errors} score={score} onAnswer={onAnswer} onButton={onButton} onLoaded={() => go("")} onBack={trail.length ? () => { setErrors([]); setIndex(trail[trail.length - 1]); setTrail(trail.slice(0, -1)); } : undefined} />;
}
