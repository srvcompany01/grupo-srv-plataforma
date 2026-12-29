/** O que a pessoa abriu por último, neste navegador (cartão "Recentes"). */
import { load, save } from "./storage";

export type Recente = { tipo: "espaco" | "pasta" | "lista" | "tarefa"; id: string; em: number };

export const recentes = () => load<Recente[]>("recentes", []);
export function registrarRecente(tipo: Recente["tipo"], id: string): void {
  if (!id || typeof window === "undefined") return;
  save("recentes", [{ tipo, id, em: Date.now() }, ...recentes().filter((r) => r.tipo !== tipo || r.id !== id)].slice(0, 80));
}
