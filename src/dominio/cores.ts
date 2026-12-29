/** Cores da interface escolhidas pelo administrador: ação, barra lateral, fundo e superfície (as duas últimas, no tema claro). */
export type Cores = { action: string; r1: string; r2: string; r3: string; bg: string; surface: string }

export const CORES_PADRAO: Cores = { action: '#d9246d', r1: '#cb1a60', r2: '#a3174f', r3: '#5a1136', bg: '#f8f8f9', surface: '#ffffff' }

/** Fundo e superfície levam texto escuro por cima; as outras cores, texto branco. */
export const CORES_DE_FUNDO: (keyof Cores)[] = ['bg', 'surface']
/** Claro o bastante para o texto cinza da interface continuar legível. */
export const fundoLegivel = (hex: string): boolean => 1.05 / contrasteComBranco(hex) >= 0.85

/** Contraste da cor com o texto branco que vai por cima. */
export function contrasteComBranco(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05)
}

/** Aceita cores no formato #rrggbb e legíveis. Cores salvas antes de existir fundo e superfície ficam com as originais. */
export function lerCores(valor: unknown): Cores | null {
  const v = (valor ?? {}) as Record<string, unknown>
  const cores = {} as Cores
  for (const chave of Object.keys(CORES_PADRAO) as (keyof Cores)[]) {
    const escuro = !CORES_DE_FUNDO.includes(chave)
    const c = v[chave] ?? (escuro ? undefined : CORES_PADRAO[chave])
    if (typeof c !== 'string' || !/^#[0-9a-f]{6}$/i.test(c) || (escuro ? contrasteComBranco(c) < 4.5 : !fundoLegivel(c))) return null
    cores[chave] = c.toLowerCase()
  }
  return cores
}
