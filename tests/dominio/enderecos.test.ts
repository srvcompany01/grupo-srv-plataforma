import { describe, expect, it } from 'vitest'
import { ENDERECOS_ANTIGOS } from '@/dominio/enderecos'
import { SCREENS } from '@/lib/screens'

describe('endereços antigos', () => {
  const internas = new Set(SCREENS.map((t) => (t.id === 'home' ? '/' : `/${t.id}`)))
  const externas = ['/entrar', '/nova-senha']

  it('todo endereço antigo leva a uma tela que existe na interface nova', () => {
    for (const [antigo, novo] of Object.entries(ENDERECOS_ANTIGOS)) expect(internas.has(novo) || externas.includes(novo), `${antigo} → ${novo}`).toBe(true)
  })
  it('nenhum redirecionamento esconde uma tela nova nem forma um laço', () => {
    for (const [antigo, novo] of Object.entries(ENDERECOS_ANTIGOS)) {
      expect(antigo !== '/home' && internas.has(antigo), antigo).toBe(false)
      expect(ENDERECOS_ANTIGOS[novo], novo).toBeUndefined()
    }
  })
  it('telas da interface nova têm ids sem repetição', () => {
    expect(new Set(SCREENS.map((t) => t.id)).size).toBe(SCREENS.length)
  })
})
