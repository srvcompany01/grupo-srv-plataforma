/**
 * Cor com efeito (sólido, vidro, degradê) e ícone escolhido. A cor principal fica na coluna que já existe;
 * o efeito fica num mapa em `interface_dados` (escopo equipe, chave "aparencia"), por item.
 */
import { normalizarHex } from './campos-gestao'

export type Efeito = 'solido' | 'vidro' | 'degrade'
/** Sólido é o padrão e não é guardado. `cor2` só existe no degradê. */
export type Aparencia = { efeito: Exclude<Efeito, 'solido'>; cor2?: string }
export type Aparencias = Record<string, Aparencia>
export type Estilo = { background: string; color: string; boxShadow?: string; backdropFilter?: string }

export const EFEITOS: [Efeito, string][] = [['solido', 'Sólido'], ['vidro', 'Vidro'], ['degrade', 'Degradê']]
export const PALETA = [
  '#d93a40', '#f76808', '#f5a524', '#f5c518', '#46a758', '#12a594', '#0091b3', '#1d66c9', '#3e63dd',
  '#6e56cf', '#8e4ec6', '#d6409f', '#d9246d', '#8d5524', '#5d606b', '#94a3b8', '#1f2026', '#ffffff',
]
export const CHAVE_APARENCIA = /^(etiqueta|cliente|status|espaco|pasta|lista|campo|opcao|opcaocliente):[^\n]{1,150}$/

export function lerAparencia(v: unknown): Aparencia | null {
  const a = (v ?? {}) as { efeito?: unknown; cor2?: unknown }
  if (a.efeito === 'vidro') return { efeito: 'vidro' }
  if (a.efeito !== 'degrade') return null
  const cor2 = typeof a.cor2 === 'string' ? normalizarHex(a.cor2) : null
  return cor2 ? { efeito: 'degrade', cor2 } : null
}

export function lerAparencias(v: unknown): Aparencias {
  const saida: Aparencias = {}
  for (const [chave, valor] of Object.entries((v ?? {}) as Record<string, unknown>)) {
    const a = CHAVE_APARENCIA.test(chave) ? lerAparencia(valor) : null
    if (a) saida[chave] = a
  }
  return saida
}

/* ---------- Ícone ---------- */
/** O ícone escolhido no seletor é gravado como "lc-<nome>"; "lc-padrao" mantém o desenho original e vale só a cor. */
export const ICONE_PADRAO = 'lc-padrao'
export const foiEscolhido = (icone?: string | null): boolean => !!icone?.startsWith('lc-')
/** Nome no lucide, ou vazio quando é para usar o ícone original do item. */
export const nomeDoIcone = (icone?: string | null): string => (!foiEscolhido(icone) || icone === ICONE_PADRAO ? '' : icone!.slice(3))

/* ---------- Contraste ---------- */
const BRANCO = '#ffffff', ESCURO = '#1c1d22', FUNDO_ESCURO = '#262831'
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const paraHex = (v: number[]) => `#${v.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')}`
/** `t` é quanto entra de `b` (0 a 1). */
export const misturar = (a: string, b: string, t: number): string => { const y = rgb(b); return paraHex(rgb(a).map((x, i) => x + (y[i] - x) * t)) }
function luz(hex: string): number {
  const [r, g, b] = rgb(hex).map((x) => { const c = x / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export function contraste(a: string, b: string): number {
  const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}
/** A própria cor, escurecida ou clareada só o necessário para aparecer sobre o fundo. */
export function tomLegivel(cor: string, fundo: string, minimo = 4.5): string {
  const alvo = luz(fundo) > 0.4 ? '#000000' : BRANCO
  for (let t = 0; t <= 1; t += 0.05) { const c = misturar(cor, alvo, t); if (contraste(c, fundo) >= minimo) return c }
  return alvo
}

const valida = (cor: string | undefined) => (cor ? normalizarHex(cor) : null)
const comAlfa = (hex: string, a: number) => `rgb(${rgb(hex).join(' ')} / ${a})`
/** Um valor para o tema claro e outro para o escuro (o `color-scheme` da página escolhe). */
const porTema = (claro: string, escuro: string) => (claro === escuro ? claro : `light-dark(${claro}, ${escuro})`)

/** Cor de um desenho solto (ponto, rodinha, ícone) sobre o fundo da tela. */
export const corDeTraco = (cor: string): string => { const c = valida(cor); return c ? porTema(tomLegivel(c, BRANCO, 3), tomLegivel(c, FUNDO_ESCURO, 3)) : cor }

/** Degradê puro, para pontos e barras sem texto em cima. */
export const fundoSimples = (cor: string, a?: Aparencia | null): string =>
  a?.efeito === 'degrade' && a.cor2 ? `linear-gradient(135deg, ${cor}, ${a.cor2})` : a?.efeito === 'vidro' && valida(cor) ? comAlfa(valida(cor)!, 0.5) : cor

/**
 * Fundo preenchido com texto ou ícone em cima. `escurecer` (pílulas) escurece um pouco a cor, como sempre foi;
 * se nem assim o branco fica legível, a cor entra como foi escolhida e o texto fica escuro.
 */
export function estiloPreenchido(cor: string, a?: Aparencia | null, escurecer = true): Estilo {
  const c = valida(cor)
  if (!c) return { background: cor, color: BRANCO }
  if (a?.efeito === 'vidro') {
    const claro = tomLegivel(c, misturar(BRANCO, c, 0.24)), escuro = tomLegivel(c, misturar(FUNDO_ESCURO, c, 0.24))
    return { background: comAlfa(c, 0.24), color: porTema(claro, escuro), boxShadow: `inset 0 0 0 1px ${comAlfa(c, 0.55)}`, backdropFilter: 'blur(8px)' }
  }
  const escura = (x: string) => (escurecer ? misturar(x, '#000000', 0.15) : x)
  const minimo = escurecer ? 3 : 2.5
  if (a?.efeito === 'degrade' && valida(a.cor2)) {
    const pontas = [c, valida(a.cor2)!]
    const degrade = (p: string[]) => `linear-gradient(135deg, ${p[0]}, ${p[1]})`
    const cheias = pontas.map(escura)
    if (cheias.every((x) => contraste(x, BRANCO) >= minimo)) return { background: degrade(cheias), color: BRANCO }
    if (pontas.every((x) => contraste(x, ESCURO) >= 4.5)) return { background: degrade(pontas), color: ESCURO }
    // Uma ponta clara e outra escura: escurece até o branco ler nas duas.
    return { background: degrade(pontas.map((x) => tomLegivel(x, BRANCO, 3))), color: BRANCO }
  }
  return contraste(escura(c), BRANCO) >= minimo ? { background: escura(c), color: BRANCO } : { background: c, color: ESCURO }
}

/** Pílula discreta, com o texto na cor normal da tela (status dentro das tabelas). */
export function estiloSuave(cor: string, a?: Aparencia | null): { background: string; color?: string; boxShadow?: string; backdropFilter?: string } {
  if (a?.efeito === 'degrade') return estiloPreenchido(cor, a)
  const c = valida(cor)
  if (a?.efeito === 'vidro' && c) return { background: comAlfa(c, 0.3), boxShadow: `inset 0 0 0 1px ${comAlfa(c, 0.65)}`, backdropFilter: 'blur(8px)' }
  return { background: `color-mix(in srgb, ${cor} 14%, transparent)` }
}

/** Chave do efeito de uma etiqueta: ela é do espaço e identificada pelo nome. */
export const chaveEtiqueta = (espacoId: string, nome: string) => `etiqueta:${espacoId}:${nome.toLocaleLowerCase('pt-BR')}`
