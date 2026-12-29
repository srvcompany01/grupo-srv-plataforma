"use client";

/** Fica ligado em todas as telas: mostra o lembrete na hora e o coloca no sino. */
import { AlarmClock, Paperclip } from "lucide-react";
import { useEffect, useState } from "react";
import { urlArquivoAcao } from "@/acoes/atalhos";
import { venceu, type Lembrete } from "@/dominio/atalhos";
import { alterarLembrete, carregarLembretes, disparar, lembretes, meuId, nomeDaPessoa } from "@/lib/atalhos";
import { quando } from "@/lib/dados-reais";
import { load, save } from "@/lib/storage";
import { useVersion } from "@/lib/store";
import { Button } from "@/components/ui/button";

function notificarNoNavegador(l: Lembrete) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  const marca = `${l.id}@${l.quando}@${l.antes}`, feitas = load<string[]>("lembretes-notificados", []);
  if (feitas.includes(marca)) return;
  save("lembretes-notificados", [...feitas.slice(-200), marca]);
  try { new Notification("Lembrete", { body: l.titulo, tag: marca }); } catch { /* celular só notifica por service worker */ }
}

export function AnexosDoLembrete({ l }: { l: Lembrete }) {
  if (!l.anexos.length) return null;
  return (
    <span className="flex flex-wrap gap-2">
      {l.anexos.map((a) => <button key={a.chave} type="button" className="inline-flex items-center gap-1 text-xs text-link" onClick={() => void urlArquivoAcao(a.chave, a.nome).then((r) => { if (r.url) window.location.assign(r.url); })}><Paperclip size={12} aria-hidden />{a.nome}</button>)}
    </span>
  );
}

export function AvisadorDeLembretes() {
  useVersion();
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    let n = 0;
    void carregarLembretes().then(disparar);
    const passo = () => {
      setAgora(Date.now());
      if (++n % 4 === 0) void carregarLembretes().then(disparar); else void disparar();
      lembretes().filter((l) => l.para === meuId() && !l.vistoEm && venceu(l, Date.now())).forEach(notificarNoNavegador);
    };
    const i = window.setInterval(passo, 15_000);
    const voltou = () => { if (document.visibilityState === "visible") void carregarLembretes().then(passo); };
    document.addEventListener("visibilitychange", voltou);
    return () => { window.clearInterval(i); document.removeEventListener("visibilitychange", voltou); };
  }, []);
  const naHora = lembretes().filter((l) => l.para === meuId() && !l.vistoEm && venceu(l, agora));
  if (!naHora.length) return null;
  return (
    <div role="alert" aria-label="Lembretes na hora" className="no-print fixed bottom-20 right-4 z-50 flex max-h-[60vh] w-[min(22rem,calc(100vw-2rem))] flex-col gap-2 overflow-y-auto">
      {naHora.map((l) => (
        <div key={l.id} className="rounded-xl border border-line-strong bg-raised p-3 shadow-pop">
          <p className="flex items-center gap-2 font-semibold"><AlarmClock size={16} aria-hidden className="shrink-0 text-warn" /><span className="min-w-0">{l.titulo}</span></p>
          <p className="text-xs text-muted">{quando(l.quando)}{l.de !== l.para ? ` · de ${nomeDaPessoa(l.de)}` : ""}</p>
          {l.descricao ? <p className="mt-1 whitespace-pre-wrap text-sm">{l.descricao}</p> : null}
          <AnexosDoLembrete l={l} />
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" variant="primary" onClick={() => alterarLembrete(l.id, { feitoEm: new Date().toISOString() })}>Concluir</Button>
            <Button size="sm" onClick={() => alterarLembrete(l.id, { quando: new Date(Date.now() + 10 * 60_000).toISOString(), antes: 0 })}>Adiar 10 min</Button>
            <Button size="sm" variant="ghost" onClick={() => alterarLembrete(l.id, { vistoEm: new Date().toISOString() })}>Fechar</Button>
          </div>
        </div>
      ))}
    </div>
  );
}
