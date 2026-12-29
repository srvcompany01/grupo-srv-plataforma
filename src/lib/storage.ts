/** Preferências deste navegador. Se o armazenamento falhar, segue sem lembrar. */
export function load<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(`srv:${key}`);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(`srv:${key}`, JSON.stringify(value));
  } catch {
    /* sem armazenamento */
  }
}
