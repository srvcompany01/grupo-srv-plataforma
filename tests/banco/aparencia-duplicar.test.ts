import type { Transaction } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { limparOpcoes } from '@/dominio/clientes-galeria'
import { chaveEtiqueta, lerAparencias } from '@/dominio/aparencia'
import type { Supabase } from '@/infra/supabase/servidor'
import { lerEfeitos, personalizar } from '@/servicos/aparencia'
import { duplicarEspaco, duplicarPasta } from '@/servicos/duplicar'
import { comoUsuario, criarBanco, type Banco } from '../ajuda/banco'
import { criarUsuario } from '../ajuda/cenario'

/** O pedaço do cliente do Supabase que estes serviços usam, em cima do PGlite (com a RLS do usuário). */
function cliente(tx: Transaction): Supabase {
  const valor = (v: unknown) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : v)
  const from = (tabela: string) => {
    const q = { op: 'select', colunas: '*', dados: [] as Record<string, unknown>[], onde: [] as [string, string, unknown][], ordem: '', limite: 0, devolver: '' }
    const rodar = async () => {
      const p: unknown[] = []
      const par = (v: unknown) => `$${p.push(valor(v))}`
      const onde = () => (q.onde.length ? ` where ${q.onde.map(([c, o, v]) => (o === 'is' ? `${c} is null` : `${c} ${o} ${par(v)}`)).join(' and ')}` : '')
      let sql: string
      if (q.op === 'insert' || q.op === 'upsert') {
        const cols = Object.keys(q.dados[0])
        sql = `insert into ${tabela} (${cols.join(',')}) values ${q.dados.map((d) => `(${cols.map((c) => par(d[c])).join(',')})`).join(',')}`
        if (q.op === 'upsert') sql += ` on conflict on constraint ${tabela}_pkey do update set ${cols.map((c) => `${c} = excluded.${c}`).join(',')}`
        if (q.devolver) sql += ` returning ${q.devolver}`
      } else if (q.op === 'update') sql = `update ${tabela} set ${Object.entries(q.dados[0]).map(([c, v]) => `${c} = ${par(v)}`).join(',')}${onde()}`
      else if (q.op === 'delete') sql = `delete from ${tabela}${onde()}`
      else sql = `select ${q.colunas} from ${tabela}${onde()}${q.ordem}${q.limite ? ` limit ${q.limite}` : ''}`
      const r = await tx.query<Record<string, unknown>>(sql, p)
      return { data: r.rows, error: null, count: r.affectedRows ?? r.rows.length }
    }
    const filtro = (o: string) => (c: string, v: unknown) => { q.onde.push([c, o, v]); return api }
    const api = {
      select: (c: string) => { if (q.op === 'select') q.colunas = c; else q.devolver = c; return api },
      insert: (d: object) => { q.op = 'insert'; q.dados = ([] as object[]).concat(d) as Record<string, unknown>[]; return api },
      upsert: (d: object) => { q.op = 'upsert'; q.dados = ([] as object[]).concat(d) as Record<string, unknown>[]; return api },
      update: (d: Record<string, unknown>) => { q.op = 'update'; q.dados = [d]; return api },
      delete: () => { q.op = 'delete'; return api },
      eq: filtro('='), gt: filtro('>'), is: filtro('is'),
      order: (c: string, o?: { ascending?: boolean }) => { q.ordem = ` order by ${c}${o?.ascending === false ? ' desc' : ''}`; return api },
      limit: (n: number) => { q.limite = n; return api },
      single: async () => { const r = await rodar(); return { data: r.data[0], error: r.data[0] ? null : new Error('sem linha') } },
      maybeSingle: async () => { const r = await rodar(); return { data: r.data[0] ?? null, error: null } },
      then: (ok: (v: unknown) => unknown, falha: (e: unknown) => unknown) => rodar().then(ok, falha),
    }
    return api
  }
  const rpc = async (nome: string, args: { p_list: string }) => ({ data: (await tx.query<{ r: string }>(`select ${nome}($1) as r`, [args.p_list])).rows[0].r, error: null })
  return { from, rpc } as unknown as Supabase
}

let db: Banco, admin: string, espaco: string, pasta: string, lista: string, campo: string, tag: string

const um = async (sql: string, p: unknown[] = []) => (await db.query<Record<string, string>>(sql, p)).rows[0]
const todos = async (sql: string, p: unknown[] = []) => (await db.query<Record<string, string>>(sql, p)).rows

beforeAll(async () => {
  db = await criarBanco()
  admin = await criarUsuario(db, { role: 'admin' })
  espaco = (await um(`insert into spaces (name, position) values ('Vendas', 'a') returning id`)).id
  pasta = (await um(`insert into folders (space_id, name, position) values ($1, 'Campanhas', 'a') returning id`, [espaco])).id
  lista = (await um(`insert into lists (space_id, folder_id, name, position) values ($1, $2, 'Outubro', 'a') returning id`, [espaco, pasta])).id
  campo = (await um(`insert into custom_fields (space_id, name, type, position) values ($1, 'Canal', 'text', 'a') returning id`, [espaco])).id
  await db.query(`insert into list_custom_fields (list_id, field_id, position) values ($1, $2, 'a')`, [lista, campo])
  tag = (await um(`insert into tags (space_id, name, color) values ($1, 'Urgente', '#ff0000') returning id`, [espaco])).id
})

describe('cor, ícone e efeito', () => {
  it('grava na coluna de sempre e o efeito no mapa da equipe; a cor sozinha marca o item como personalizado', async () => {
    await comoUsuario(db, admin, async (tx) => {
      const sb = cliente(tx)
      await personalizar(sb, admin, { tipo: 'pasta', id: pasta, cor: '#112233' })
      await personalizar(sb, admin, { tipo: 'campo', id: campo, icone: 'rocket', efeito: 'vidro' })
      await personalizar(sb, admin, { tipo: 'etiqueta', id: tag, efeito: 'degrade', cor2: '#00ff00' })
      const mapa = lerAparencias(await lerEfeitos(sb))
      expect(mapa[`campo:${campo}`]).toEqual({ efeito: 'vidro' })
      expect(mapa[chaveEtiqueta(espaco, 'Urgente')]).toEqual({ efeito: 'degrade', cor2: '#00ff00' })
    })
    expect(await um('select color, icon from folders where id = $1', [pasta])).toEqual({ color: '#112233', icon: 'lc-padrao' })
    expect((await um('select icon from custom_fields where id = $1', [campo])).icon).toBe('lc-rocket')
    await expect(comoUsuario(db, admin, (tx) => personalizar(cliente(tx), admin, { tipo: 'etiqueta', id: tag, icone: 'rocket' }))).rejects.toThrow('não tem ícone')
  })

  it('a opção de campo de cliente guarda o efeito', () => {
    expect(limparOpcoes([{ nome: 'Alto', cor: '#aa0000', aparencia: { efeito: 'vidro' } }, { nome: 'Baixo', cor: '#00aa00', aparencia: { efeito: 'x' } }]))
      .toEqual([{ nome: 'Alto', cor: '#aa0000', aparencia: { efeito: 'vidro' } }, { nome: 'Baixo', cor: '#00aa00' }])
  })
})

describe('duplicar', () => {
  it('pasta: copia as listas com o nome original e não mexe na de origem', async () => {
    const nova = await comoUsuario(db, admin, (tx) => duplicarPasta(cliente(tx), admin, pasta))
    expect((await um('select name from folders where id = $1', [nova])).name).toBe('Campanhas (cópia)')
    expect((await todos('select name from lists where folder_id = $1', [nova])).map((l) => l.name)).toEqual(['Outubro'])
    expect((await todos('select id from lists where folder_id = $1', [pasta])).length).toBe(1)
  })

  it('espaço: os campos e as etiquetas são cópias do espaço novo, e as colunas apontam para elas', async () => {
    const novo = await comoUsuario(db, admin, (tx) => duplicarEspaco(cliente(tx), admin, espaco))
    expect((await um('select name from spaces where id = $1', [novo])).name).toBe('Vendas (cópia)')
    expect((await todos('select name from tags where space_id = $1', [novo])).map((t) => t.name)).toEqual(['Urgente'])
    const ligacoes = await todos(
      `select f.space_id, f.name, l.space_id as da_lista from list_custom_fields lf join custom_fields f on f.id = lf.field_id join lists l on l.id = lf.list_id where l.space_id = $1`,
      [novo],
    )
    expect(ligacoes.length).toBeGreaterThan(0)
    expect(ligacoes.every((l) => l.space_id === novo && l.name === 'Canal')).toBe(true)
    expect((await todos('select field_id from list_custom_fields where list_id = $1', [lista])).map((l) => l.field_id)).toEqual([campo])
  })
})
