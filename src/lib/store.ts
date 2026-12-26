"use client";

/** Dados de exemplo guardados só na memória: valem até recarregar a página e não somem ao trocar de tela. */
import { useCallback, useSyncExternalStore } from "react";

const data = new Map<string, unknown>();
const listeners = new Set<() => void>();
let version = 0;
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
const snapshot = () => version;

/** Avisa as telas de que algo mudou. Use depois de alterar uma coleção compartilhada. */
export function touch(): void {
  version++;
  listeners.forEach((fn) => fn());
}
export const useVersion = () => useSyncExternalStore(subscribe, snapshot, snapshot);

export function read<T>(key: string, initial: T | (() => T)): T {
  if (!data.has(key)) data.set(key, typeof initial === "function" ? (initial as () => T)() : initial);
  return data.get(key) as T;
}

/** Preenche uma coleção com o que veio do banco, sem avisar quem grava. Chame touch() depois. */
export function definir(key: string, value: unknown): void { data.set(key, value); }
export const jaExiste = (key: string) => data.has(key);

type Observador = (antes: unknown, depois: unknown, key: string) => void;
const observadores = new Map<string, Observador>();
/** Chama a função a cada mudança feita na tela. Chave terminada em ":" vale para todas as que começam assim. */
export function aoMudar<T>(key: string, fn: (antes: T, depois: T, key: string) => void): void { observadores.set(key, fn as Observador); }
function guardar(key: string, depois: unknown): void {
  const antes = data.get(key);
  data.set(key, depois);
  touch();
  if (antes !== depois) (observadores.get(key) ?? observadores.get(key.slice(0, key.indexOf(":") + 1)))?.(antes, depois, key);
}

/** Como o useState, mas o valor é o mesmo para todas as telas que usam a chave. */
export function useStored<T>(key: string, initial: T | (() => T)): [T, (next: T | ((current: T) => T)) => void] {
  useVersion();
  const value = read(key, initial);
  const set = useCallback((next: T | ((current: T) => T)) => {
    guardar(key, typeof next === "function" ? (next as (c: T) => T)(data.get(key) as T) : next);
  }, [key]);
  return [value, set];
}

/** Grava numa coleção que outra tela mostra, criando-a a partir da semente se ainda não existir. */
export function update<T>(key: string, initial: T | (() => T), next: (current: T) => T): void {
  guardar(key, next(read(key, initial)));
}
