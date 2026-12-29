import { expect, it } from 'vitest'

it('lê modo e largura da barra com fallback seguro', async () => {
  const { lerLarguraLateral, lerModoLateral, limitarLargura } = await import('@/dominio/tema-lateral')
  expect(lerModoLateral('recolhida')).toBe('recolhida')
  expect(lerModoLateral('qualquer')).toBe('fixa')
  expect(lerModoLateral(undefined)).toBe('fixa')
  expect(lerLarguraLateral(undefined)).toBe(224)
  expect(lerLarguraLateral('abc')).toBe(224)
  expect(lerLarguraLateral('9999')).toBe(420)
  expect(limitarLargura(10)).toBe(200)
})

it('lembra quais espaços e pastas estão recolhidos', async () => {
  const { escreverFechados, lerFechados } = await import('@/dominio/tema-lateral')
  const a = '11111111-1111-1111-1111-111111111111'
  const b = '22222222-2222-2222-2222-222222222222'
  expect(lerFechados(undefined)).toEqual([])
  expect(lerFechados(`${a}.lixo.${b}.${a}`)).toEqual([a, b])
  expect(lerFechados(escreverFechados([a, b]))).toEqual([a, b])
  expect(lerFechados(Array.from({ length: 100 }, (_, i) => `00000000-0000-0000-0000-${String(i).padStart(12, '0')}`).join('.'))).toHaveLength(60)
})

it('tema claro é o padrão; só "escuro" liga o modo noturno', async () => {
  const { lerModoTema } = await import('@/dominio/tema-lateral')
  expect(lerModoTema(undefined)).toBe('claro')
  expect(lerModoTema('claro')).toBe('claro')
  expect(lerModoTema('qualquer')).toBe('claro')
  expect(lerModoTema('escuro')).toBe('escuro')
  expect(lerModoTema('sistema')).toBe('sistema')
})

it('tema igual ao aparelho segue a preferência do sistema', async () => {
  const { temaVisivel } = await import('@/dominio/tema-lateral')
  expect(temaVisivel('sistema', true)).toBe('escuro')
  expect(temaVisivel('sistema', false)).toBe('claro')
  expect(temaVisivel('claro', true)).toBe('claro')
})

it('fixados: padrão sem cookie, vazio quando a pessoa desafixa tudo', async () => {
  const { lerFixados, alternarFixado } = await import('@/dominio/tema-lateral')
  expect(lerFixados(undefined)).toEqual(['tarefas', 'performance'])
  expect(lerFixados('')).toEqual([])
  expect(alternarFixado(['tarefas'], 'home')).toEqual(['tarefas', 'home'])
  expect(alternarFixado(['tarefas', 'home'], 'tarefas')).toEqual(['home'])
})
