import { diasReais, gravarTrabalhado, real, trabalhadoHoje } from "@/lib/dados-reais";

/** Clientes marcados com "trabalhei hoje" nesta sessão. */
const exemplo = new Set<string>(["aurora", "horizonte"]);
const DAYS: Record<string, number> = { aurora: 19, bemviver: 22, horizonte: 17, solar: 14, lume: 9, vitoria: 6 };

export const workedToday = {
  has: (id: string) => (real() ? trabalhadoHoje().includes(id) : exemplo.has(id)),
  add: (id: string) => { if (real()) gravarTrabalhado(id, true); else exemplo.add(id); },
  delete: (id: string) => { if (real()) gravarTrabalhado(id, false); else exemplo.delete(id); },
};

export function workedDays(id: string, period: string): number {
  if (real()) return diasReais(id, period);
  const base = DAYS[id] ?? 0, today = exemplo.has(id) ? 1 : 0;
  return period === "mes" ? base + today : period === "semana" ? Math.min(5, Math.round(base / 5) + today) : base * 11;
}
