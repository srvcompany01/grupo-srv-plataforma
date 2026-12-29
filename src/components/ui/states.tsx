import { CircleAlert, Inbox, Lock, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Button } from "./button";

export function Card({ title, action, children, className }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("min-w-0 rounded-xl border border-line bg-surface", className)}>
      {title ? (
        <header className="flex min-h-10 items-center gap-2 border-b border-line px-3">
          <h3 className="min-w-0 flex-1 truncate font-semibold">{title}</h3>{action}
        </header>
      ) : null}
      <div className="p-3">{children}</div>
    </section>
  );
}

export function Stat({ label, value, delta, good }: { label: string; value: string; delta?: string; good?: boolean }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-3">
      <div className="text-xs text-muted">{label}</div>
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
      {delta ? <div className={cn("text-xs font-medium", good ? "text-ok" : "text-bad")}>{delta}</div> : null}
    </div>
  );
}

function State({ icon: Icon, title, text, action, tone }: { icon: LucideIcon; title: string; text: string; action?: ReactNode; tone?: "bad" }) {
  return (
    <div role={tone === "bad" ? "alert" : undefined} className="flex flex-col items-center gap-1.5 px-4 py-8 text-center">
      <span className={cn("mb-1 flex size-10 items-center justify-center rounded-full", tone === "bad" ? "bg-bad-bg text-bad" : "bg-subtle text-muted")}><Icon size={18} aria-hidden /></span>
      <p className="text-base font-semibold">{title}</p>
      <p className="max-w-sm text-muted">{text}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function EmptyState({ title, text, action, icon = Inbox }: { title: string; text: string; action?: ReactNode; icon?: LucideIcon }) {
  return <State icon={icon} title={title} text={text} action={action} />;
}
export function ErrorState({ title = "Não foi possível carregar", text = "Confira sua conexão e tente de novo.", onRetry }: { title?: string; text?: string; onRetry: () => void }) {
  return <State tone="bad" icon={CircleAlert} title={title} text={text} action={<Button onClick={onRetry}>Tentar de novo</Button>} />;
}
export function NoPermission({ text = "Peça acesso a um administrador.", action }: { text?: string; action?: ReactNode }) {
  return <State icon={Lock} title="Você não tem permissão para ver isto" text={text} action={action} />;
}
export function LoadingRows({ rows = 4 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Carregando" className="flex flex-col gap-3 p-3">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <span className="skeleton size-4" /><span className="skeleton h-3 flex-1" style={{ maxWidth: `${70 - (i % 3) * 14}%` }} /><span className="skeleton h-3 w-16" />
        </div>
      ))}
    </div>
  );
}
