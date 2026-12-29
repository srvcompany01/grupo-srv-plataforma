import { describe, expect, it } from 'vitest'
import {
  agrupar, calcular, cartoesPadrao, filtrar, filtroVazio, lerCartao, lerCartoes, MODELOS, moverCartao, urlDeInsercao,
  type ContextoPainel, type TarefaPainel,
} from '@/dominio/painel'
import type { Supabase } from '@/infra/supabase/servidor'
import { lerGuardado } from '@/servicos/painel'

const HOJE = '2026-12-29'
const tarefa = (id: string, extra: Partial<TarefaPainel> = {}) =>
  ({ id, title: id, list: 'Geral', status: 'pendente', priority: 'normal', client: 'c1', owners: [], tags: [], start: '', due: '', seconds: 0, ...extra }) as TarefaPainel
const ctx: ContextoPainel = { hoje: HOJE, criada: () => '', valor: (t, campo) => (campo === 'verba' ? { a: '10', b: '1.234,50', c: '' }[t] ?? '' : '') }

describe('painel de espaço e pasta', () => {
  it('filtrar: concluídas saem quando se pede, e atrasadas olham o prazo', () => {
    const t = [tarefa('a', { due: '2026-12-01' }), tarefa('b', { due: '2026-12-01', status: 'publicado' }), tarefa('c', { due: HOJE, client: 'c2' })]
    expect(filtrar(t, filtroVazio(), HOJE)).toHaveLength(3)
    expect(filtrar(t, filtroVazio({ concluidas: false }), HOJE).map((x) => x.id)).toEqual(['a', 'c'])
    expect(filtrar(t, filtroVazio({ periodo: 'atrasadas' }), HOJE).map((x) => x.id)).toEqual(['a'])
    expect(filtrar(t, filtroVazio({ cliente: 'c2' }), HOJE).map((x) => x.id)).toEqual(['c'])
  })

  it('calcular: conta, soma e tira média só de quem tem valor', () => {
    const t = [tarefa('a'), tarefa('b'), tarefa('c')]
    expect(calcular(t, 'contar', 'tarefas', ctx)).toBe(3)
    expect(calcular(t, 'somar', 'campo:verba', ctx)).toBe(1244.5)
    expect(calcular(t, 'media', 'campo:verba', ctx)).toBe(622.25)
  })

  it('agrupar: uma tarefa com dois responsáveis aparece nos dois grupos', () => {
    const grupos = agrupar([tarefa('a', { owners: ['u1', 'u2'] }), tarefa('b', { owners: ['u1'] })], 'responsavel', ctx)
    expect(Object.fromEntries(grupos.map((g) => [g.chave, g.tarefas.length]))).toEqual({ u1: 2, u2: 1 })
  })

  it('inserção: só https e só o domínio do serviço escolhido', () => {
    const host = 'app.exemplo.com.br'
    for (const [servico, texto] of [
      ['url', 'http://exemplo.org'], ['url', 'javascript:alert(1)'], ['url', `https://${host}/x`], ['url', 'https://127.0.0.1/'],
      ['url', 'https://usuario:senha@exemplo.org/'], ['youtube', 'https://youtube.com.golpe.example/watch?v=abcdefghijk'], ['figma', 'https://exemplo.org/file/1'],
    ] as const) expect(urlDeInsercao(servico, texto, host), texto).toHaveProperty('erro')
    expect(urlDeInsercao('youtube', 'https://youtu.be/dQw4w9WgXcQ', host)).toMatchObject({ src: expect.stringContaining('youtube-nocookie.com/embed/dQw4w9WgXcQ') })
  })

  it('cartões guardados: descarta o que não reconhece e corrige tamanho inválido', () => {
    expect(lerCartao({ id: 'x', tipo: 'html' })).toBeNull()
    expect(lerCartao({ tipo: 'tarefas' })).toBeNull()
    expect(lerCartao({ id: 'x', tipo: 'tarefas', w: 99, h: 0 })).toMatchObject({ id: 'x', tipo: 'tarefas' })
    expect(lerCartoes(undefined)).toBeNull()
    expect(lerCartoes({ cartoes: [] })).toEqual([])
  })

  it('mover e padrões: mantém todos os cartões; pastas só no espaço; modelos da galeria são válidos', () => {
    const padrao = cartoesPadrao(true)
    expect(moverCartao(padrao, padrao[2].id, 0).map((c) => c.id).sort()).toEqual(padrao.map((c) => c.id).sort())
    expect(moverCartao(padrao, padrao[2].id, 0)[0].id).toBe(padrao[2].id)
    expect(cartoesPadrao(false).some((c) => c.tipo === 'pastas')).toBe(false)
    for (const m of MODELOS) expect(lerCartao({ ...m.cartao, id: m.id }), m.id).not.toBeNull()
  })
})

describe('painel guardado no banco', () => {
  const banco = (resposta: unknown) => ({ from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ in: async () => resposta }) }) }) }) }) as unknown as Supabase

  it('só a falta da tabela libera o navegador; outra falha sobe', async () => {
    await expect(lerGuardado(banco({ data: null, error: { code: 'PGRST205' } }), ['painel:x'])).resolves.toEqual({ disponivel: false, valores: {} })
    await expect(lerGuardado(banco({ data: null, error: { code: '57014' } }), ['painel:x'])).rejects.toMatchObject({ code: '57014' })
  })
})
