import { expect, it } from 'vitest'
import { contraste, cssTema, FUNDO_ESCURO, lerTema, PREDEFINICOES, TEMA_PADRAO, validarTema, variaveisTema } from '@/dominio/tema'

it('calcula contraste WCAG', () => {
  expect(contraste('#000000', '#ffffff')).toBeCloseTo(21, 0)
  expect(contraste('#777777', '#ffffff')).toBeCloseTo(4.48, 1)
})

it('todas as predefinições passam na validação', () => {
  for (const p of PREDEFINICOES) expect(validarTema(p.tema)).toEqual({ tema: p.tema })
})

it('normaliza HEX e rejeita valores inválidos', () => {
  expect(validarTema({ ...TEMA_PADRAO, acao: 'D9246D' })).toEqual({ tema: TEMA_PADRAO })
  const r = validarTema({ ...TEMA_PADRAO, fundo: 'red;}body{display:none' })
  expect('erros' in r && r.erros[0]).toMatch(/Fundo/)
})

it('bloqueia combinações ilegíveis', () => {
  const claro = validarTema({ ...TEMA_PADRAO, acao: '#a7f3d0' })
  expect('erros' in claro && claro.erros.join()).toMatch(/botões/)
  const escuro = validarTema({ ...TEMA_PADRAO, fundo: '#333333' })
  expect('erros' in escuro && escuro.erros.join()).toMatch(/fundo/)
})

it('cai no padrão quando o valor salvo é inválido', () => {
  expect(lerTema(null)).toEqual(TEMA_PADRAO)
  expect(lerTema({ acao: 'x' })).toEqual(TEMA_PADRAO)
  // No padrão, os tons derivados (link, fundo rosado) ficam com os valores exatos do design, em globals.css.
  expect(cssTema(TEMA_PADRAO)).not.toContain('--tema-link')
  expect(cssTema(TEMA_PADRAO)).toMatch(/^:root:has\(\.app-ui\)\{--tema-acao:#d9246d;--tema-acento:#d9246d;--tema-fundo:#f8f8f9;--tema-superficie:#ffffff;/)
})

it('quem tinha o padrão antigo salvo acompanha o novo; tema escolhido à mão continua', () => {
  expect(lerTema({ acao: '#111111', acento: '#d80d12', fundo: '#f7f7f8', superficie: '#ffffff' })).toEqual(TEMA_PADRAO)
  const classico = PREDEFINICOES.find((p) => p.nome === 'SRV clássico')!.tema
  expect(lerTema(classico)).toEqual(classico)
})

it('no tema escuro, toda predefinição tem botão visível e acento legível', () => {
  for (const { tema } of PREDEFINICOES) {
    const v = variaveisTema(tema)
    expect(contraste(v['--tema-acao-escuro'], FUNDO_ESCURO)).toBeGreaterThanOrEqual(2.5)
    expect(contraste(v['--tema-acao-escuro'], v['--tema-acao-escuro-texto'])).toBeGreaterThanOrEqual(4.5)
    expect(contraste(v['--tema-acento-escuro'], FUNDO_ESCURO)).toBeGreaterThanOrEqual(4.5)
  }
})

it('temas escuros salvos antes caem no padrão claro (não passam na validação)', () => {
  expect(lerTema({ acao: '#d93900', acento: '#ff4500', fundo: '#0e1113', superficie: '#181c1f' })).toEqual(TEMA_PADRAO)
})

it('predefinição SRV 2026 existe e o azul do cliente passa no contraste AA nos dois temas', () => {
  expect(PREDEFINICOES.map((p) => p.nome)).toContain('SRV 2026')
  expect(contraste('#2455b8', '#ffffff')).toBeGreaterThanOrEqual(4.5)
  expect(contraste('#9dbbff', FUNDO_ESCURO)).toBeGreaterThanOrEqual(4.5)
})
