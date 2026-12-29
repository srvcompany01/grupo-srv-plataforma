"use client";

/** A conversa em si, com os cartões de confirmação. */
import { Brain, Check, ChevronRight, ExternalLink } from "lucide-react";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";
import { useApp } from "@/components/shell/app-context";
import { Button } from "@/components/ui/button";
import { ACTION_NAME, describe } from "./brain";
import type { Message } from "./chat";

export function Messages({ messages, decide, className }: { messages: Message[]; decide: (index: number, actionId: string, yes: boolean) => void; className?: string }) {
  const app = useApp();
  const end = useRef<HTMLDivElement>(null);
  const size = messages.reduce((n, m) => n + m.text.length + (m.actions?.length ?? 0), 0);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [messages.length, size]);
  return (
    <div role="log" aria-label="Conversa" className={cn("flex flex-col gap-2", className)}>
      {messages.map((m, i) => (
        <div key={i} className={cn("flex max-w-[85%] flex-col gap-1.5 break-words rounded-xl px-3 py-2", m.from === "eu" ? "self-end bg-action text-white" : "self-start bg-subtle")}>
          {m.thinking ? <details className="text-xs text-muted"><summary className="flex cursor-pointer items-center gap-1"><Brain size={12} aria-hidden />Como pensei<ChevronRight size={12} aria-hidden /></summary><ol className="mt-1 list-decimal pl-4">{m.thinking.map((t) => <li key={t}>{t}</li>)}</ol></details> : null}
          {m.busy && !m.text ? <p role="status" className="text-muted">Emma está pensando…</p> : <p className="whitespace-pre-wrap">{m.text}</p>}
          {m.sources?.length ? <ul className="flex flex-col gap-0.5 text-xs">{m.sources.slice(0, 5).map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer" className="text-link hover:underline">{s.title || s.url}</a></li>)}</ul> : null}
          {m.actions?.map((a) => (
            <div key={a.id} role="group" aria-label={`Confirmação: ${ACTION_NAME[a.kind]}`} className="rounded-lg border border-line bg-surface p-2 text-ink">
              <p><strong>{ACTION_NAME[a.kind]}:</strong> {describe(a)}</p>
              {a.state === "gravando" ? <p role="status" className="mt-1 text-xs text-muted">Gravando…</p>
              : a.state === "erro" ? <p role="alert" className="mt-1 text-xs text-bad">{a.result}</p>
              : a.state === "feito" && a.kind === "servidor" ? (
                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ok"><span className="flex items-center gap-1"><Check size={13} aria-hidden />{a.result}</span>
                  <button type="button" onClick={() => window.location.reload()} className="text-link hover:underline">Atualizar a tela</button></p>
              ) : a.state === "feito" ? (
                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ok"><span className="flex items-center gap-1"><Check size={13} aria-hidden />Feito</span>
                  {a.open && a.kind !== "excluir" ? <button type="button" onClick={() => (a.open![0] === "tarefa" ? app.openTask(a.open![1]!) : app.navigate(a.open![0], a.open![1]))} className="flex items-center gap-1 text-link hover:underline">Abrir<ExternalLink size={12} aria-hidden /></button> : null}</p>
              ) : a.state === "cancelado" ? <p className="mt-1 text-xs text-muted">Cancelado, nada mudou.</p>
                : <div className="mt-2 flex gap-2"><Button size="sm" variant={a.kind === "excluir" ? "danger" : "primary"} onClick={() => decide(i, a.id, true)}>Confirmar</Button><Button size="sm" onClick={() => decide(i, a.id, false)}>Cancelar</Button></div>}
            </div>
          ))}
          {m.note ? <p className="text-xs text-muted">{m.note}</p> : null}
        </div>
      ))}
      <div ref={end} />
    </div>
  );
}
