import { expect, it } from 'vitest'
import { getSchema } from '@tiptap/core'
import { extensoesBase } from '@/componentes/documentos/extensoes'
import { chaveDoClipe, conteudoDoDocumento, formaCiclo, grupoDoDia, lerChaveClipe, lerLembrete, montarOrganograma, mudarLembrete, venceu } from '@/dominio/atalhos'

const base = { id: 'a', titulo: 'Ligar', quando: '2026-12-29T15:00:00.000Z', para: 'eu', de: 'eu' }

it('lembrete: avisa na antecedência escolhida e remarcar faz avisar de novo', () => {
  const l = lerLembrete({ ...base, antes: 10, avisadoEm: base.quando, vistoEm: base.quando })!
  expect(venceu(l, Date.parse('2026-12-29T14:49:00Z'))).toBe(false)
  expect(venceu(l, Date.parse('2026-12-29T14:50:00Z'))).toBe(true)
  expect(venceu({ ...l, feitoEm: base.quando }, Date.parse(base.quando))).toBe(false)
  expect(mudarLembrete(l, { titulo: 'Outro' }).avisadoEm).toBe(base.quando)
  expect(mudarLembrete(l, { quando: '2026-12-30T15:00:00.000Z' })).toMatchObject({ avisadoEm: null, vistoEm: null })
  expect(lerLembrete({ ...base, titulo: '  ' })).toBeNull()
  expect(lerLembrete({ ...base, anexos: [{ chave: 'tarefas/x', nome: 'n', mime: 'm' }] })!.anexos).toEqual([])
})

it('agrupa por dia', () => {
  expect(['', '2026-12-29', '2026-12-28', '2027-01-01'].map((d) => grupoDoDia(d, '2026-12-29'))).toEqual(['Não programado', 'Hoje', 'Em atraso', 'Próximo'])
})

it('clipe: o nome com acento vai e volta pelo nome do arquivo', () => {
  const autorId = '11111111-1111-1111-1111-111111111111'
  const chave = chaveDoClipe({ autorId, em: 1000, tipo: 'tela', nome: 'Tutorial: publicação / 1', mime: 'video/webm' })
  expect(chave).toMatch(/^clipes\/[0-9a-f-]{36}\/1000-tela-[A-Za-z0-9_-]+\.webm$/)
  expect(lerChaveClipe(chave, 5)).toMatchObject({ autorId, em: 1000, tipo: 'tela', nome: 'Tutorial: publicação / 1', bytes: 5 })
  expect(lerChaveClipe('tarefas/x/y.webm')).toBeNull()
})

it('organograma: monta a árvore e não deixa formar ciclo', () => {
  const mapa = { b: { chefe: 'a' }, c: { chefe: 'b' }, d: { chefe: 'saiu' } }
  const topo = montarOrganograma([{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }], mapa)
  expect(topo.map((n) => n.pessoa.id)).toEqual(['a', 'd'])
  expect(topo[0].filhos[0].filhos[0].pessoa.id).toBe('c')
  expect(formaCiclo(mapa, 'a', 'c')).toBe(true)
  expect(formaCiclo(mapa, 'c', 'a')).toBe(false)
  expect(montarOrganograma([{ id: 'x' }, { id: 'y' }], { x: { chefe: 'y' }, y: { chefe: 'x' } })).toHaveLength(2)
})

it('documento rápido é aceito pelo editor de documentos', () => {
  const doc = conteudoDoDocumento('Linha 1\n\nLinha 2', [
    { tipo: 'tabela', celulas: [['A', 'B'], ['1', '']] },
    { tipo: 'colunas', textos: ['esquerda', 'direita'] },
    { tipo: 'lista', texto: 'um\n\ndois' },
  ])
  const no = getSchema(extensoesBase()).nodeFromJSON(doc)
  expect(() => no.check()).not.toThrow()
  expect(no.textContent).toContain('esquerda')
  expect(() => getSchema(extensoesBase()).nodeFromJSON(conteudoDoDocumento('', [])).check()).not.toThrow()
})
