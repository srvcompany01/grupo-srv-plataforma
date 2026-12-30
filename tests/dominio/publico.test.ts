import { describe, expect, it } from 'vitest'
import { publicoPorIdadeEGenero } from '../../src/dominio/publico'

describe('publicoPorIdadeEGenero', () => {
  it('monta as idades em ordem com uma série por gênero', () => {
    const r = publicoPorIdadeEGenero({ data: [{ total_value: { breakdowns: [{ dimension_keys: ['timeframe', 'age', 'gender'], results: [
      { dimension_values: ['m', '25-34', 'F'], value: 40 }, { dimension_values: ['m', '18-24', 'M'], value: 10 }, { dimension_values: ['m', '25-34', 'M'], value: 30 },
    ] }] } }] })
    expect(r).toEqual({ idades: ['18-24', '25-34'], series: [{ name: 'Feminino', values: [0, 40] }, { name: 'Masculino', values: [10, 30] }], total: 80 })
  })
  it('sem dados devolve null', () => {
    expect(publicoPorIdadeEGenero({ data: [] })).toBeNull()
  })
})
