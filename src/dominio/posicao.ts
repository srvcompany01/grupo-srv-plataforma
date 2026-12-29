import { generateKeyBetween } from 'fractional-indexing'

/** Chaves gravadas por migração ("m026") ou por horário (terminadas em 0) não seguem o formato da biblioteca, que recusa. Aqui viram a chave válida mais próxima, sem mudar a ordem. */
function valida(chave: string | null, lado: 'antes' | 'depois'): string | null {
  if (!chave) return null
  const c = chave[0]
  const inteiro = c >= 'a' && c <= 'z' ? c.charCodeAt(0) - 95 : c >= 'A' && c <= 'Z' ? 92 - c.charCodeAt(0) : 0
  if (!inteiro) return chave
  if (chave.length <= inteiro) return chave.padEnd(inteiro, '0')
  if (!chave.endsWith('0')) return chave
  return lado === 'antes' ? `${chave}V` : chave.slice(0, inteiro) + chave.slice(inteiro).replace(/0+$/, '')
}

/** Chave de ordenação entre dois vizinhos (null = início/fim). Nunca perde precisão. */
export function posicaoEntre(antes: string | null, depois: string | null): string {
  return generateKeyBetween(valida(antes, 'antes'), valida(depois, 'depois'))
}
