import { describe, expect, it } from 'vitest'
import { COR_BARRA_PADRAO, lerCorBarra, variaveisBarra } from '@/dominio/barra'
import { contraste } from '@/dominio/tema'

describe('cor da barra', () => {
  it('cor inválida ou vazia volta ao padrão; hex curto é expandido', () => {
    expect(lerCorBarra(undefined)).toBe(COR_BARRA_PADRAO)
    expect(lerCorBarra('azul')).toBe(COR_BARRA_PADRAO)
    expect(lerCorBarra('%23FFF')).toBe('#ffffff')
  })
  it('padrão é um degradê com ícones brancos e ladrilho ativo branco; a cor sólida acompanha para os contornos', () => {
    const v = variaveisBarra(COR_BARRA_PADRAO)
    expect(v['--faixa-fundo']).toMatch(/^linear-gradient/)
    expect(v['--faixa-solida']).toBe(COR_BARRA_PADRAO)
    expect(v['--faixa-icone']).toBe('#ffffff')
    expect(v['--faixa-ativo']).toBe('#ffffff')
    expect(contraste(v['--faixa-ativo'], v['--faixa-ativo-icone'])).toBeGreaterThanOrEqual(4.5)
  })
  it('fundo escuro mantém ícones vermelhos com ativo vermelho e ícone branco', () => {
    const v = variaveisBarra('#0b0b0c')
    expect(v['--faixa-icone']).toBe('#e5232a')
    expect(v['--faixa-ativo']).toBe('#d80d12')
    expect(v['--faixa-ativo-icone']).toBe('#ffffff')
  })
  it('fundo vermelho troca os ícones para branco (vermelho sumiria)', () => {
    expect(variaveisBarra('#d80d12')['--faixa-icone']).toBe('#ffffff')
  })
  it('fundo claro usa ícone vermelho quando legível', () => {
    expect(variaveisBarra('#ffffff')['--faixa-icone']).toBe('#e5232a')
  })
})
