"use client";

import { ArrowUp, Brain, Maximize2, Mic, Minimize2, Sparkles, Square, SquarePen, Volume2, VolumeX, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { useDictation, useEmma } from "../emma/chat";
import { Messages } from "../emma/messages";
import { IconButton } from "../ui/button";
import { useToast } from "../ui/toast";

const SUGGESTIONS = ["O que vence hoje?", "Crie uma tarefa para revisar o carrossel", "Escreva uma legenda"];
const HELLO = [{ from: "emma" as const, text: "Oi! Sou a Emma. Posso resumir tarefas, clientes e resultados, e preparar o que você pedir." }];

/** Painel lateral: a mesma conversa da tela de entrada. */
export function Emma({ onClose }: { onClose: () => void }) {
  const toast = useToast();
  const { chat, busy, send, stop, decide, fresh } = useEmma();
  const [text, setText] = useState("");
  const [think, setThink] = useState(false);
  const [wide, setWide] = useState(false);
  const [speak, setSpeak] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const spoken = useRef("");
  const mic = useDictation((t) => setText((v) => `${v} ${t}`.trim()), () => toast("O microfone não está disponível aqui. Digite o pedido."));
  useEffect(() => { input.current?.focus(); return () => window.speechSynthesis?.cancel(); }, []);
  const last = chat?.messages[chat.messages.length - 1];
  useEffect(() => {
    if (!speak || !last || last.from !== "emma" || last.busy || spoken.current === last.text || !window.speechSynthesis) return;
    spoken.current = last.text;
    const u = new SpeechSynthesisUtterance(last.text); u.lang = "pt-BR"; window.speechSynthesis.speak(u);
  }, [speak, last]);

  const submit = (value: string) => { if (!value.trim() || busy) return; setText(""); void send(value, { deep: think }); };

  return (
    <aside aria-label="Emma, assistente de IA" onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}
      className={cn("flex min-h-0 shrink-0 flex-col border-l border-line bg-surface max-lg:fixed max-lg:inset-y-0 max-lg:right-0 max-lg:z-30 max-lg:shadow-pop max-md:w-full", wide ? "fixed inset-y-0 right-0 z-30 w-[min(48rem,70vw)] shadow-pop max-md:w-full" : "w-[21rem]")}>
      <header className="flex h-12 shrink-0 items-center gap-1 border-b border-line pl-3 pr-2">
        <span aria-hidden className="rail-gradient flex size-7 items-center justify-center rounded-lg text-white"><Sparkles size={15} /></span>
        <h2 className="ml-1 font-semibold">Emma</h2>
        <IconButton icon={SquarePen} label="Nova conversa" onClick={fresh} className="ml-auto" />
        <IconButton icon={speak ? Volume2 : VolumeX} label={speak ? "Desligar a voz das respostas" : "Ouvir as respostas em voz"} aria-pressed={speak} active={speak} onClick={() => { if (speak) window.speechSynthesis?.cancel(); else spoken.current = last?.text ?? ""; setSpeak(!speak); }} />
        <IconButton icon={wide ? Minimize2 : Maximize2} label={wide ? "Reduzir a Emma" : "Ampliar a Emma"} aria-pressed={wide} onClick={() => setWide(!wide)} className="max-md:hidden" />
        <IconButton icon={X} label="Fechar a Emma" onClick={onClose} />
      </header>
      <Messages messages={chat?.messages ?? HELLO} decide={decide} className="min-h-0 flex-1 overflow-y-auto p-3" />
      <div className="flex flex-wrap gap-1.5 px-3 pb-2 pt-1">
        <button type="button" aria-pressed={think} onClick={() => setThink(!think)} className={cn("flex min-h-7 items-center gap-1 rounded-full border px-2.5 text-xs", think ? "border-action bg-tint font-semibold text-tint-ink" : "border-line text-muted hover:bg-hover")}><Brain size={13} aria-hidden />Pensar</button>
        {SUGGESTIONS.map((s) => <button key={s} type="button" disabled={busy} onClick={() => submit(s)} className="min-h-7 rounded-full border border-line px-2.5 text-xs text-muted hover:bg-hover hover:text-ink">{s}</button>)}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); submit(text); }} className={cn("m-3 mt-0 flex items-end gap-1 rounded-xl border border-line-strong p-1 focus-within:border-action", mic.listening && "border-action")}>
        <textarea ref={input} rows={2} aria-label="Mensagem para a Emma" placeholder={mic.listening ? "Ouvindo…" : "Peça algo à Emma"} value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(text); } }}
          className="min-w-0 flex-1 resize-none bg-transparent px-2 py-1 outline-none placeholder:text-faint focus-visible:outline-none max-md:text-[16px]" />
        <IconButton icon={Mic} label={mic.listening ? "Parar de ouvir" : "Falar com a Emma"} active={mic.listening} aria-pressed={mic.listening} onClick={mic.toggle} />
        {busy
          ? <button type="button" aria-label="Parar resposta" onClick={stop} className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-action text-white"><Square size={14} aria-hidden /></button>
          : <button type="submit" aria-label="Enviar" disabled={!text.trim()} className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-action text-white disabled:opacity-45"><ArrowUp size={16} aria-hidden /></button>}
      </form>
    </aside>
  );
}
