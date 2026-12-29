/** O mapa de efeitos em uso nesta aba. Quem grava é `salvarAparencia`, em dados-reais. */
import type { Aparencia, Aparencias } from "@/dominio/aparencia";

let mapa: Aparencias = {};
export const aplicarAparencias = (novo: Aparencias): void => { mapa = { ...novo }; };
export const aparenciaDe = (chave: string | undefined): Aparencia | undefined => (chave ? mapa[chave] : undefined);
export function guardarAparencia(chave: string, a: Aparencia | null): void {
  if (a) mapa[chave] = a; else delete mapa[chave];
}
