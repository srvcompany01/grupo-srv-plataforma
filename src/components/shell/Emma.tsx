"use client";

import { ArrowUp, Brain, Check, ChevronRight, Maximize2, Mic, Minimize2, Sparkles, Square, Volume2, VolumeX, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { addDays, dm, TODAY } from "@/lib/example";
import { Badge } from "../ui/badge";
import { Button, IconButton } from "../ui/button";
import { useApp } from "./app-context";

/** Ação que a Emma só faz depois que a pessoa confirma. */
interface Pending { kind: "criar" | "concluir" | "excluir"; title: string; task?: string; state: "" | "feito" | "cancelado" }
interface Message { from: "emma" | "eu"; text: string; thinking?: string[]; pending?: Pending }
const SUGGESTIONS = ["O que vence hoje?", "Crie uma tarefa para revisar o carrossel", "Escreva uma legenda"];

/** Conversa de demonstração: não há serviço de IA ligado. */
export function Emma({ messages, setMessages, onClose }: { messages: Message[]; setMessages: (fn: (m: Message[]) => Message[]) => void; onClose: () => void }) {
  const app = useApp();
  const [text, setText] = useState("");
  const [typing, setTyping] = useState(false);
  const [think, setThink] = useState(false);
  const [wide, setWide] = useState(false);
  const [recording, setRecording] = useState(false);
  const [speak, setSpeak] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const timer = useRef(0);
  useEffect(() => { input.current?.focus(); return () => { window.clearTimeout(timer.current); window.speechSynthesis?.cancel(); }; }, []);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [messages, typing]);

  /** Respostas simples sobre os dados de exemplo. Criar, concluir e excluir pedem confirmação. */
  const answer = (q: string): Omit<Message, "from"> => {
    const open = app.tasks.filter((t) => t.status !== "publicado");
    const named = (verb: RegExp) => q.replace(verb, "").replace(/^(a |uma |o )?tarefa( para| de)?\s*/i, "").trim();
    if (/^(crie|criar|adicione)/i.test(q)) { const title = named(/^(crie|criar|adicione)\s*/i) || "Nova tarefa"; return { text: "Posso criar. Confirme antes de eu fazer:", pending: { kind: "criar", title: title[0].toUpperCase() + title.slice(1), state: "" } }; }
    const verb = /^(conclua|concluir|exclua|excluir|apague)/i.exec(q);
    if (verb) {
      const term = named(/^(conclua|concluir|exclua|excluir|apague)\s*/i).toLowerCase();
      const t = open.find((x) => term && x.title.toLowerCase().includes(term));
      if (!t) return { text: "Não achei essa tarefa. Escreva parte do título." };
      const kind = /^concl/i.test(verb[1]) ? "concluir" : "excluir";
      return { text: `Antes de ${kind === "concluir" ? "concluir" : "excluir"}, preciso da sua confirmação:`, pending: { kind, title: t.title, task: t.id, state: "" } };
    }
    if (/vence|hoje|atrasad/i.test(q)) { const due = open.filter((t) => t.due && t.due <= TODAY); return { text: due.length ? `Vencem hoje ou estão atrasadas:\n${due.map((t) => `• ${t.title} (${dm(t.due)})`).join("\n")}` : "Nada vence hoje." }; }
    if (/legenda/i.test(q)) return { text: "Uma opção (exemplo):\nSeu fim de semana começa com pão quentinho. Passa aqui e leva o seu. 🥖" };
    return { text: "Esta é uma resposta de exemplo. A Emma ainda não está ligada a nenhum serviço de IA." };
  };

  const send = (value: string) => {
    if (!value.trim() || typing) return;
    setMessages((m) => [...m, { from: "eu", text: value.trim() }]);
    setText("");
    setTyping(true);
    const reply = answer(value.trim());
    timer.current = window.setTimeout(() => {
      setTyping(false);
      setMessages((m) => [...m, { from: "emma", ...reply, thinking: think ? ["Entendi o pedido", "Conferi as tarefas e os clientes de exemplo", "Montei a resposta e vi se alguma ação precisa de confirmação"] : undefined }]);
      if (speak && window.speechSynthesis) { const u = new SpeechSynthesisUtterance(reply.text); u.lang = "pt-BR"; window.speechSynthesis.speak(u); }
    }, think ? 1800 : 900);
  };
  const decide = (index: number, yes: boolean) => {
    const p = messages[index].pending!;
    if (yes) {
      if (p.kind === "criar") app.addTask({ title: p.title, due: addDays(TODAY, 1), client: app.client === "all" ? "" : app.client });
      else if (p.kind === "concluir") app.patchTask(p.task!, { status: "publicado" }, "concluiu pela Emma");
      else app.removeTasks([p.task!]);
    }
    setMessages((m) => m.map((x, i) => (i === index ? { ...x, pending: { ...p, state: yes ? "feito" : "cancelado" } } : x)));
  };
  const stopRecording = () => { setRecording(false); setText("O que vence hoje?"); input.current?.focus(); };

  return (
    <aside aria-label="Emma, assistente de IA" onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}
      className={cn("flex min-h-0 shrink-0 flex-col border-l border-line bg-surface max-lg:fixed max-lg:inset-y-0 max-lg:right-0 max-lg:z-30 max-lg:shadow-pop max-md:w-full", wide ? "fixed inset-y-0 right-0 z-30 w-[min(48rem,70vw)] shadow-pop max-md:w-full" : "w-[21rem]")}>
      <header className="flex h-12 shrink-0 items-center gap-1 border-b border-line pl-3 pr-2">
        <span aria-hidden className="rail-gradient flex size-7 items-center justify-center rounded-lg text-white"><Sparkles size={15} /></span>
        <h2 className="ml-1 font-semibold">Emma</h2><Badge>demonstração</Badge>
        <IconButton icon={speak ? Volume2 : VolumeX} label={speak ? "Desligar a voz das respostas" : "Ouvir as respostas em voz"} aria-pressed={speak} active={speak} onClick={() => { if (speak) window.speechSynthesis?.cancel(); setSpeak(!speak); }} className="ml-auto" />
        <IconButton icon={wide ? Minimize2 : Maximize2} label={wide ? "Reduzir a Emma" : "Ampliar a Emma"} aria-pressed={wide} onClick={() => setWide(!wide)} className="max-md:hidden" />
        <IconButton icon={X} label="Fechar a Emma" onClick={onClose} />
      </header>
      <div role="log" aria-label="Conversa" className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3">
        {messages.map((m, i) => (
          <div key={i} className={cn("flex max-w-[85%] flex-col gap-1.5 break-words rounded-xl px-3 py-2", m.from === "eu" ? "self-end bg-action text-white" : "self-start bg-subtle")}>
            {m.thinking ? <details className="text-xs text-muted"><summary className="flex cursor-pointer items-center gap-1"><Brain size={12} aria-hidden />Como pensei<ChevronRight size={12} aria-hidden /></summary><ol className="mt-1 list-decimal pl-4">{m.thinking.map((t) => <li key={t}>{t}</li>)}</ol></details> : null}
            <p className="whitespace-pre-wrap">{m.text}</p>
            {m.pending ? (
              <div role="group" aria-label="Confirmação" className="rounded-lg border border-line bg-surface p-2">
                <p><strong>{m.pending.kind === "criar" ? "Criar tarefa" : m.pending.kind === "concluir" ? "Concluir tarefa" : "Excluir tarefa"}:</strong> {m.pending.title}</p>
                {m.pending.state ? <p className={cn("mt-1 flex items-center gap-1 text-xs", m.pending.state === "feito" ? "text-ok" : "text-muted")}>{m.pending.state === "feito" ? <><Check size={13} aria-hidden />Feito</> : "Cancelado, nada mudou."}</p>
                  : <div className="mt-2 flex gap-2"><Button size="sm" variant={m.pending.kind === "excluir" ? "danger" : "primary"} onClick={() => decide(i, true)}>Confirmar</Button><Button size="sm" onClick={() => decide(i, false)}>Cancelar</Button></div>}
              </div>
            ) : null}
          </div>
        ))}
        {typing ? <p role="status" className="self-start rounded-xl bg-subtle px-3 py-2 text-muted">{think ? "Emma está pensando com calma…" : "Emma está escrevendo…"}</p> : null}
        <div ref={end} />
      </div>
      <div className="flex flex-wrap gap-1.5 px-3 pb-2">
        <button type="button" aria-pressed={think} onClick={() => setThink(!think)} className={cn("flex min-h-7 items-center gap-1 rounded-full border px-2.5 text-xs", think ? "border-action bg-tint font-semibold text-tint-ink" : "border-line text-muted hover:bg-hover")}><Brain size={13} aria-hidden />Pensar</button>
        {SUGGESTIONS.map((s) => <button key={s} type="button" onClick={() => send(s)} className="min-h-7 rounded-full border border-line px-2.5 text-xs text-muted hover:bg-hover hover:text-ink">{s}</button>)}
      </div>
      {recording ? (
        <div role="status" className="m-3 mt-0 flex items-center gap-2 rounded-xl border border-action p-2"><span aria-hidden className="size-3 animate-pulse rounded-full bg-bad" /><span className="flex-1">Ouvindo… (demonstração, o microfone não é usado)</span><Button size="sm" variant="primary" icon={Square} onClick={stopRecording}>Parar</Button></div>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="m-3 mt-0 flex items-end gap-1 rounded-xl border border-line-strong p-1 focus-within:border-action">
          <textarea ref={input} rows={2} aria-label="Mensagem para a Emma" placeholder="Peça algo à Emma" value={text} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(text); } }}
            className="min-w-0 flex-1 resize-none bg-transparent px-2 py-1 outline-none placeholder:text-faint focus-visible:outline-none max-md:text-[16px]" />
          <IconButton icon={Mic} label="Falar com a Emma" onClick={() => setRecording(true)} />
          <button type="submit" aria-label="Enviar" disabled={!text.trim() || typing} className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-action text-white disabled:opacity-45"><ArrowUp size={16} aria-hidden /></button>
        </form>
      )}
    </aside>
  );
}
export type { Message };
