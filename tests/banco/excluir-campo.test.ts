import { expect, it } from 'vitest'
import { criarBanco, executar, ler } from '../ajuda/banco'
import { adicionarMembro, criarLista, criarTarefa, criarUsuario, idEspaco, idInterno } from '../ajuda/cenario'

it('excluir o campo de vez apaga vínculos e valores; quem não gere o espaço não apaga', async () => {
  const db = await criarBanco()
  const [espaco, cliente, admin, membro] = await Promise.all([idEspaco(db, 'Conteúdo'), idInterno(db), criarUsuario(db, { role: 'admin' }), criarUsuario(db, { role: 'membro' })])
  await adicionarMembro(db, espaco, membro, 'membro')
  const lista = await criarLista(db, { spaceId: espaco, clientId: cliente })
  const tarefa = await criarTarefa(db, { listId: lista, responsaveis: [admin] })
  const campo = (await db.query<{ id: string }>(`insert into custom_fields (space_id, name, type, config, position) values ($1, 'Verba', 'number', '{}', 'a0') returning id`, [espaco])).rows[0].id
  await db.query(`insert into list_custom_fields (list_id, field_id, position) values ($1, $2, 'a0')`, [lista, campo])
  await db.query(`insert into task_custom_field_values (task_id, field_id, value) values ($1, $2, '10'::jsonb)`, [tarefa, campo])

  expect(await executar(db, membro, `delete from custom_fields where id = $1`, [campo])).toBe(0)
  expect(await executar(db, admin, `delete from custom_fields where id = $1`, [campo])).toBe(1)
  expect(await ler(db, admin, `select 1 from list_custom_fields where field_id = $1`, [campo])).toEqual([])
  expect(await ler(db, admin, `select 1 from task_custom_field_values where field_id = $1`, [campo])).toEqual([])
})
