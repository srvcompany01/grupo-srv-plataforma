import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { foiEscolhido } from "@/dominio/aparencia";
import { aparenciaDe } from "@/lib/aparencia";
import { refDoAlvo, type Alvo } from "@/lib/dados-reais";
import { MarcaVisual } from "../ui/seletor-icone";

/** Cor de partida de quem ainda não escolheu nenhuma. */
export const COR_DO_ITEM = { espaco: "#d93a40", pasta: "#5d606b", lista: "#5d606b" } as const;
export const chaveDoItem = (a: Alvo) => `${a.tipo}:${refDoAlvo(a)?.id ?? a.lista ?? a.pasta ?? a.espaco}`;

/** Cor e ícone escolhidos para um espaço, pasta ou lista; sem escolha devolve `null` (vale o desenho de sempre). */
export function marcaDoAlvo(a: Alvo, padrao: LucideIcon, size: number): ReactNode {
  const ref = refDoAlvo(a);
  if (!foiEscolhido(ref?.icone)) return null;
  return <MarcaVisual cor={ref?.cor ?? COR_DO_ITEM[a.tipo]} aparencia={aparenciaDe(chaveDoItem(a))} icone={ref?.icone} padrao={padrao} size={size} />;
}
