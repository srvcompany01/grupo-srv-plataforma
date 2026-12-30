import { expect, it } from 'vitest'
import { periodoAnterior } from '@/servicos/relatorio-anuncios'

it('compara com o mesmo número de dias, terminando na véspera', () => {
  expect(periodoAnterior({ de: '2026-12-23', ate: '2026-12-29' })).toEqual({ de: '2026-12-16', ate: '2026-12-22' })
  expect(periodoAnterior({ de: '2026-12-01', ate: '2026-12-30' })).toEqual({ de: '2026-11-01', ate: '2026-11-30' })
})
