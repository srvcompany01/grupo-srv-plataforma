import { describe, expect, it } from 'vitest'
import { textoDoAjuste } from '../../src/dominio/ajuste'

describe('textoDoAjuste', () => {
  it('junta os motivos marcados ao comentário', () => {
    expect(textoDoAjuste(['Trocar mídia', 'Revisar texto'], ' Foco na promoção ')).toBe('Motivos: Trocar mídia, Revisar texto. Foco na promoção')
  })
  it('aceita só motivos ou só comentário', () => {
    expect(textoDoAjuste(['Trocar mídia'], '')).toBe('Motivos: Trocar mídia.')
    expect(textoDoAjuste([], 'Mudar a cor')).toBe('Mudar a cor')
    expect(textoDoAjuste([], '  ')).toBe('')
  })
})
