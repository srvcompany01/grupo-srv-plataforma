import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { MODULOS, filtraPorCliente, linkComCliente, moduloDoCaminho, modulosDoPapel, telaDoCaminho } from '@/dominio/modulos'

describe('módulos da navegação', () => {
  it('todo link leva a uma página que existe', () => {
    for (const t of MODULOS.flatMap((m) => m.telas)) expect(existsSync(`src/app/(app)${t.href}/page.tsx`), t.href).toBe(true)
  })
  it('ids sem repetição (são a chave dos fixados e da ordem)', () => {
    const ids = MODULOS.flatMap((m) => m.telas.map((t) => t.id))
    expect(new Set(ids).size).toBe(ids.length)
  })
  it('acha a tela mais específica e o módulo dela', () => {
    expect(telaDoCaminho('/clientes/relatorio')?.id).toBe('clientes-trabalhados')
    expect(telaDoCaminho('/clientes/abc')?.id).toBe('clientes')
    expect(moduloDoCaminho('/insights')).toBe('marketing')
    expect(moduloDoCaminho('/listas/abc')).toBe('dia')
    expect(moduloDoCaminho('/redes/instagram')).toBe('clientes')
    expect(moduloDoCaminho('/config/usuarios')).toBe('config')
  })
  it('Financeiro e Configurações só aparecem para o administrador', () => {
    const membro = modulosDoPapel('membro')
    expect(membro.some((m) => m.id === 'config')).toBe(false)
    expect(membro.flatMap((m) => m.telas).some((t) => t.id === 'financeiro')).toBe(false)
    expect(modulosDoPapel('admin').flatMap((m) => m.telas).some((t) => t.id === 'financeiro')).toBe(true)
  })
  it('leva o cliente só para as telas que filtram por ele', () => {
    expect(filtraPorCliente('/performance')).toBe(true)
    expect(filtraPorCliente('/documentos')).toBe(false)
    expect(linkComCliente('/performance', 'c1')).toBe('/performance?cliente=c1')
    expect(linkComCliente('/documentos', 'c1')).toBe('/documentos')
  })
})
