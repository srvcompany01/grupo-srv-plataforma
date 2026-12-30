import { describe, expect, it } from 'vitest'
import { APELIDOS_DAS_PAGINAS, ANTIGOS_COM_CODIGO, ENDERECOS_ANTIGOS, enderecoDaPagina, paginaDoEndereco } from '@/dominio/enderecos'

describe('telas que são páginas do servidor', () => {
  it('abre a tela certa pelo endereço', () => {
    expect(paginaDoEndereco('documentos')).toBe('documentos')
    expect(paginaDoEndereco('quadros/abc')).toBe('editor-de-quadro~abc')
    expect(paginaDoEndereco('redes/instagram')).toBe('rede~instagram')
    expect(paginaDoEndereco('config/custos')).toBe('custos-e-usos')
    expect(paginaDoEndereco('clientes')).toBe('clientes')
    expect(paginaDoEndereco('agenda')).toBeNull()
    expect(paginaDoEndereco('financeiro')).toBe('financeiro')
  })

  it('leva a navegação da interface para o endereço de sempre', () => {
    expect(enderecoDaPagina('quadros-brancos')).toBe('/quadros')
    expect(enderecoDaPagina('editor-de-documento~abc')).toBe('/documentos/abc')
    expect(enderecoDaPagina('editor-de-documento~novo%7CM%C3%A1quina')).toBe('/documentos?novo=1')
    expect(enderecoDaPagina('rede~Google%20Meu%20Neg%C3%B3cio')).toBe('/redes/gmn')
    expect(enderecoDaPagina('rede~Instagram')).toBe('/redes/instagram')
    expect(enderecoDaPagina('pagina-do-cliente~abc')).toBe('/clientes/abc')
    expect(enderecoDaPagina('agenda')).toBeNull()
    expect(enderecoDaPagina('financeiro')).toBe('/financeiro')
  })

  it('não cria redirecionamento em círculo', () => {
    const destinos = new Map<string, string>([...Object.entries(ENDERECOS_ANTIGOS), ...ANTIGOS_COM_CODIGO, ...APELIDOS_DAS_PAGINAS])
    for (const destino of destinos.values()) expect(destinos.has(destino), destino).toBe(false)
  })
})
