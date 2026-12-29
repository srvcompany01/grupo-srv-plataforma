/** Cores da interface escolhidas pelo administrador: a de ação e as três da barra lateral. */
export type Cores = { action: string; r1: string; r2: string; r3: string }

export const CORES_PADRAO: Cores = { action: '#d9246d', r1: '#cb1a60', r2: '#a3174f', r3: '#5a1136' }

/** Contraste da cor com o texto branco que vai por cima. */
export function contrasteComBranco(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05)
}

/** Aceita só as quatro cores, no formato #rrggbb e legíveis com texto branco. */
export function lerCores(valor: unknown): Cores | null {
  const v = (valor ?? {}) as Record<string, unknown>
  const cores = {} as Cores
  for (const chave of Object.keys(CORES_PADRAO) as (keyof Cores)[]) {
    const c = v[chave]
    if (typeof c !== 'string' || !/^#[0-9a-f]{6}$/i.test(c) || contrasteComBranco(c) < 4.5) return null
    cores[chave] = c.toLowerCase()
  }
  return cores
}
