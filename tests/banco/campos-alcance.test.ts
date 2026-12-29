import { describe, expect, it } from 'vitest'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { criarBanco, type Banco } from '../ajuda/banco'
import { criarLista, criarPasta, criarTarefa, criarUsuario, idEspaco, idInterno } from '../ajuda/cenario'

async function base() {
  const db = await criarBanco()
  const [conteudo, comercial, cliente, admin] = await Promise.all([idEspaco(db, 'Conteúdo'), idEspaco(db, 'Comercial'), idInterno(db), criarUsuario(db, { role: 'admin' })])
  return { db, conteudo, comercial, cliente, admin }
}

async function campo(db: Banco, alcance: object, espaco: string | null = null) {
  const r = await db.query<{ id: string }>(
    `insert into custom_fields (space_id, name, type, config, position) values ($1, 'Cliente', 'text', $2::jsonb, 'a0') returning id`,
    [espaco, JSON.stringify({ alcance })],
  )
  return r.rows[0].id
}
const ligadas = async (db: Banco, id: string) => (await db.query<{ list_id: string }>(`select list_id from list_custom_fields where field_id = $1`, [id])).rows.map((r) => r.list_id).sort()
const ligar = (db: Banco, lista: string, id: string) => db.query(`insert into list_custom_fields (list_id, field_id, position) values ($1, $2, 'a0')`, [lista, id])

describe('alcance dos campos (migração 98)', () => {
  it('campo de todos os espaços entra em listas de espaços diferentes e em listas novas', async () => {
    const { db, conteudo, comercial, cliente, admin } = await base()
    const antiga = await criarLista(db, { spaceId: conteudo, clientId: cliente })
    const id = await campo(db, { todos: true })
    await ligar(db, antiga, id)
    const nova = await criarLista(db, { spaceId: comercial, clientId: cliente })
    expect(await ligadas(db, id)).toEqual([antiga, nova].sort())
    const tarefa = await criarTarefa(db, { listId: nova, responsaveis: [admin] })
    await db.query(`insert into task_custom_field_values (task_id, field_id, value) values ($1, $2, '"ACME"'::jsonb)`, [tarefa, id])
  })

  it('campo de uma pasta entra na lista criada nela e não fora dela', async () => {
    const { db, conteudo, cliente } = await base()
    const pasta = await criarPasta(db, conteudo)
    const id = await campo(db, { pastas: [pasta] }, conteudo)
    const dentro = await criarLista(db, { spaceId: conteudo, clientId: cliente, folderId: pasta })
    await criarLista(db, { spaceId: conteudo, clientId: cliente })
    expect(await ligadas(db, id)).toEqual([dentro])
  })

  it('respeita a exceção e recusa lista fora do alcance', async () => {
    const { db, conteudo, comercial, cliente } = await base()
    const fora = await criarLista(db, { spaceId: comercial, clientId: cliente })
    const id = await campo(db, { espacos: [conteudo] })
    await expect(ligar(db, fora, id)).rejects.toThrow(/mesmo espaço/i)
    const exceto = await criarLista(db, { spaceId: conteudo, clientId: cliente })
    await db.query(`update custom_fields set config = jsonb_set(config, '{alcance,fora}', to_jsonb(array[$2::text])) where id = $1`, [id, exceto])
    await db.query(`delete from list_custom_fields where field_id = $1`, [id])
    await db.query(`update lists set space_id = space_id where id = $1`, [exceto])
    expect(await ligadas(db, id)).toEqual([])
  })

  it('duplicar a lista não dá conflito, tirar e recolocar mantém o valor, e a migração pode repetir', async () => {
    const { db, conteudo, cliente, admin } = await base()
    const lista = await criarLista(db, { spaceId: conteudo, clientId: cliente })
    const id = await campo(db, { todos: true })
    await ligar(db, lista, id)
    const tarefa = await criarTarefa(db, { listId: lista, responsaveis: [admin] })
    await db.query(`insert into task_custom_field_values (task_id, field_id, value) values ($1, $2, '"ACME"'::jsonb)`, [tarefa, id])
    await db.transaction(async (tx) => {
      await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: admin, role: 'authenticated' })])
      await tx.query(`select duplicar_lista($1)`, [lista])
    })
    expect(await ligadas(db, id)).toHaveLength(2)
    await db.query(`delete from list_custom_fields where field_id = $1 and list_id = $2`, [id, lista])
    await ligar(db, lista, id)
    expect((await db.query<{ value: string }>(`select value from task_custom_field_values where field_id = $1 and task_id = $2`, [id, tarefa])).rows).toEqual([{ value: 'ACME' }])
    await db.exec(await readFile(path.resolve(__dirname, '../../supabase/migrations/20261229000098_alcance_dos_campos.sql'), 'utf8'))
  })
})
