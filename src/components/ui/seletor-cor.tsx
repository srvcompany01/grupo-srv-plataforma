"use client";

/** O seletor de cor de toda a plataforma: paleta, código Hex e efeito (sólido, vidro ou degradê). */
import { Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { EFEITOS, estiloPreenchido, PALETA, type Aparencia, type Efeito } from "@/dominio/aparencia";
import { normalizarHex } from "@/dominio/campos-gestao";
import { cn } from "@/lib/cn";
import { Flutuante } from "./flutuante";

type Props = { cor: string; aparencia?: Aparencia | null; aoMudar: (cor: string, aparencia: Aparencia | null) => void; semEfeito?: boolean };

function Cor({ cor, mudar, nome }: { cor: string; mudar: (c: string) => void; nome: string }) {
  const [texto, setTexto] = useState(cor);
  useEffect(() => { setTexto((t) => (normalizarHex(t) === normalizarHex(cor) ? t : cor)); }, [cor]);
  const atual = normalizarHex(cor);
  const completo = (v: string) => /^#?[0-9a-f]{6}$/i.test(v.trim());
  return (
    <div className="flex flex-col gap-1.5">
      <div role="group" aria-label={nome} className="grid grid-cols-9 gap-1">
        {PALETA.map((c) => (
          <button key={c} type="button" aria-label={`${nome} ${c}`} title={c} aria-pressed={c === atual} onClick={() => mudar(c)} className="flex size-5 items-center justify-center rounded-full ring-1 ring-line-strong max-md:size-6" style={{ background: c }}>
            {c === atual ? <Check size={12} strokeWidth={3} aria-hidden style={{ color: estiloPreenchido(c, null, false).color }} /> : null}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1.5">
        <input type="color" aria-label={`${nome}: escolher no quadro`} value={atual ?? "#000000"} onChange={(e) => mudar(e.target.value)} className="h-8 w-9 shrink-0 cursor-pointer rounded-md border border-line-strong bg-surface p-0.5" />
        <input aria-label={`${nome} em Hex`} value={texto} maxLength={7} placeholder="#D9246D" spellCheck={false} aria-invalid={!normalizarHex(texto)}
          onChange={(e) => { setTexto(e.target.value); if (completo(e.target.value)) mudar(normalizarHex(e.target.value)!); }}
          onBlur={() => { const hex = normalizarHex(texto); if (hex) { if (hex !== atual) mudar(hex); } else setTexto(cor); }}
          onKeyDown={(e) => { if (e.key === "Enter") { const hex = normalizarHex(texto); if (hex && hex !== atual) { e.preventDefault(); mudar(hex); } } }}
          className="h-8 w-28 rounded-md border border-line-strong bg-surface px-2 font-mono text-sm uppercase text-ink aria-invalid:border-bad" />
      </div>
    </div>
  );
}

export function SeletorDeCor({ cor, aparencia, aoMudar, semEfeito }: Props) {
  const efeito: Efeito = aparencia?.efeito ?? "solido";
  const cor2 = aparencia?.cor2 ?? "#6e56cf";
  const trocar = (e: Efeito) => aoMudar(cor, e === "solido" ? null : e === "vidro" ? { efeito: "vidro" } : { efeito: "degrade", cor2 });
  return (
    <div className="flex w-60 max-w-full flex-col gap-2 p-1 text-sm font-normal normal-case">
      <Cor cor={cor} nome="Cor" mudar={(c) => aoMudar(c, aparencia ?? null)} />
      {semEfeito ? null : (
        <>
          <div role="radiogroup" aria-label="Efeito" className="grid grid-cols-3 gap-0.5 rounded-lg bg-subtle p-0.5">
            {EFEITOS.map(([id, nome]) => <button key={id} type="button" role="radio" aria-checked={efeito === id} onClick={() => trocar(id)} className={cn("h-7 rounded-md text-xs font-medium max-md:h-9", efeito === id ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink")}>{nome}</button>)}
          </div>
          {efeito === "degrade" ? <><p className="text-xs font-medium text-muted">Segunda cor</p><Cor cor={cor2} nome="Segunda cor" mudar={(c) => aoMudar(cor, { efeito: "degrade", cor2: c })} /></> : null}
          <span aria-hidden className="inline-flex h-6 items-center self-start rounded-full px-3 text-xs font-medium" style={estiloPreenchido(cor, aparencia)}>Exemplo</span>
        </>
      )}
    </div>
  );
}

/**
 * Amostra que abre o seletor. `aoMudar` vale a cada escolha; `aoConcluir` só quando a caixa fecha
 * (para quem grava no banco não enviar cada passo do quadro de cores).
 */
export function BotaoCor({ cor, aparencia, aoMudar, aoConcluir, semEfeito, rotulo, className }: Omit<Props, "aoMudar"> & { aoMudar?: Props["aoMudar"]; aoConcluir?: Props["aoMudar"]; rotulo: string; className?: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [aberto, setAberto] = useState(false);
  const [escolha, setEscolha] = useState<{ cor: string; aparencia: Aparencia | null }>({ cor, aparencia: aparencia ?? null });
  const atual = aberto ? escolha : { cor, aparencia: aparencia ?? null };
  const fechar = () => {
    setAberto(false);
    if (escolha.cor !== cor || JSON.stringify(escolha.aparencia) !== JSON.stringify(aparencia ?? null)) aoConcluir?.(escolha.cor, escolha.aparencia);
  };
  return (
    <>
      <button ref={ref} type="button" aria-label={rotulo} title={rotulo} aria-haspopup="dialog" aria-expanded={aberto}
        onClick={() => { if (aberto) return fechar(); setEscolha({ cor, aparencia: aparencia ?? null }); setAberto(true); }}
        className={cn("size-8 shrink-0 rounded-lg ring-1 ring-line-strong", className)} style={{ background: estiloPreenchido(atual.cor, atual.aparencia, false).background }} />
      <Flutuante ancora={ref} aberto={aberto} fechar={fechar} label={rotulo} className="!max-h-[85vh]">
        {aberto ? <SeletorDeCor cor={escolha.cor} aparencia={escolha.aparencia} semEfeito={semEfeito} aoMudar={(c, a) => { setEscolha({ cor: c, aparencia: a }); aoMudar?.(c, a); }} /> : null}
      </Flutuante>
    </>
  );
}
