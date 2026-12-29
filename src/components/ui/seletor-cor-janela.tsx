"use client";

/**
 * O mesmo seletor de cor, para as janelas antigas (Radix): a caixa precisa ser um Popover do Radix,
 * senão o clique fica bloqueado fora da janela.
 */
import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/componentes/ui/popover";
import { estiloPreenchido, type Aparencia } from "@/dominio/aparencia";
import { cn } from "@/lib/cn";
import { SeletorDeCor } from "./seletor-cor";

type Escolha = { cor: string; aparencia: Aparencia | null };

export function BotaoCorEmJanela({ cor, aparencia, aoMudar, aoConcluir, semEfeito, rotulo, className }: {
  cor: string; aparencia?: Aparencia | null; rotulo: string; semEfeito?: boolean; className?: string;
  /** A cada escolha. */
  aoMudar?: (cor: string, aparencia: Aparencia | null) => void;
  /** Só quando a caixa fecha com algo diferente. */
  aoConcluir?: (cor: string, aparencia: Aparencia | null) => void;
}) {
  const inicial: Escolha = { cor, aparencia: aparencia ?? null };
  const [aberto, setAberto] = useState(false);
  const [escolha, setEscolha] = useState<Escolha>(inicial);
  const [feita, setFeita] = useState<Escolha | null>(null);
  // Depois de fechar, a amostra continua com a escolha até a tela receber o valor gravado.
  const atual = aberto ? escolha : feita ?? inicial;
  const abrir = (v: boolean) => {
    setAberto(v);
    if (v) { setEscolha(atual); return; }
    if (escolha.cor === cor && JSON.stringify(escolha.aparencia) === JSON.stringify(aparencia ?? null)) return;
    if (aoConcluir) { setFeita(escolha); aoConcluir(escolha.cor, escolha.aparencia); }
  };
  return (
    <Popover open={aberto} onOpenChange={abrir}>
      <PopoverTrigger type="button" aria-label={rotulo} title={rotulo} className={cn("size-8 shrink-0 rounded-lg ring-1 ring-line-strong", className)} style={{ background: estiloPreenchido(atual.cor, atual.aparencia, false).background }} />
      <PopoverContent align="start" aria-label={rotulo} className="z-[60] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto rounded-xl border border-line bg-raised p-1.5 text-ink shadow-pop">
        <SeletorDeCor cor={escolha.cor} aparencia={escolha.aparencia} semEfeito={semEfeito} aoMudar={(c, a) => { setEscolha({ cor: c, aparencia: a }); aoMudar?.(c, a); }} />
      </PopoverContent>
    </Popover>
  );
}
