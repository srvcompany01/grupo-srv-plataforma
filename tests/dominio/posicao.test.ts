import { describe, expect, it } from 'vitest'
import { posicaoEntre } from '@/dominio/posicao'

describe('posicaoEntre', () => {
  it('gera uma posição inicial', () => {
    expect(posicaoEntre(null, null)).toMatch(/.+/)
  })

  it('fica entre os vizinhos', () => {
    const a = posicaoEntre(null, null)
    const b = posicaoEntre(a, null)
    const m = posicaoEntre(a, b)
    expect(a < m && m < b).toBe(true)
    expect(posicaoEntre(null, a) < a).toBe(true)
  })

  it('60 inserções sucessivas entre o mesmo par mantêm a ordem', () => {
    const a = posicaoEntre(null, null)
    let b = posicaoEntre(a, null)
    const ordem = [b]
    for (let i = 0; i < 60; i++) {
      b = posicaoEntre(a, b)
      ordem.unshift(b)
    }
    const ordenado = [...ordem].sort()
    expect(ordenado).toEqual(ordem)
    expect(new Set(ordem).size).toBe(61)
    expect(ordem.every((p) => p > a)).toBe(true)
  })
})

describe('posicaoEntre com chaves fora do formato', () => {
  it.each([['m026', null], ['m025', 'm026'], [null, 'm001'], ['a1202612162036539030660', null], ['a12026120', 'a12026121'], ['a1', 'a120'], ['a120', 'a2'], ['Zz', 'a0']])('%s e %s', (antes, depois) => {
    const p = posicaoEntre(antes, depois)
    expect((antes === null || antes < p) && (depois === null || p < depois)).toBe(true)
    expect(() => posicaoEntre(p, null)).not.toThrow()
  })
})
