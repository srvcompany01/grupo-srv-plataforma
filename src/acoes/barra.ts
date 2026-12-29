'use server'

/** Ações do menu de espaço, pasta e lista da barra lateral. A RLS decide quem pode. */
import { revalidatePath } from 'next/cache'
import { normalizarHex } from '@/dominio/campos-gestao'
import { exigirAdmin, exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { tentar, type Resultado } from '@/servicos/acao'
import { duplicarEspaco, duplicarPasta } from '@/servicos/duplicar'
import { listarEspacosComMembros, type EspacoComMembros } from '@/servicos/espacos'
import { criarEtiqueta } from '@/servicos/tarefas'
import { listarEquipe } from '@/servicos/usuarios'

const TABELA = { espaco: 'spaces', pasta: 'folders', lista: 'lists' } as const

/** Só cor e ícone: o nome fica como está. */
export async function mudarVisualAcao(tipo: keyof typeof TABELA, id: string, cor: string, icone: string): Promise<Resultado> {
  await exigirEquipe()
  const hex = normalizarHex(cor)
  if (!TABELA[tipo] || !hex || !/^[a-z0-9-]{1,40}$/.test(icone)) return { erro: 'Cor ou ícone inválido.' }
  const sb = await criarClienteServidor()
  const r = await tentar(async () => {
    const { error, count } = await sb.from(TABELA[tipo]).update({ color: hex, icon: icone, emoji: null }, { count: 'exact' }).eq('id', id)
    if (error) throw error
    if (!count) throw { code: '42501' }
  }, 'Cor e ícone salvos.')
  revalidatePath('/', 'layout')
  return r
}

export async function duplicarPastaAcao(id: string): Promise<Resultado> {
  const eu = await exigirEquipe()
  const sb = await criarClienteServidor()
  const r = await tentar(() => duplicarPasta(sb, eu.id, id), 'Pasta duplicada (sem as tarefas).')
  revalidatePath('/', 'layout')
  return r
}

export async function duplicarEspacoAcao(id: string): Promise<Resultado> {
  const eu = await exigirAdmin()
  const sb = await criarClienteServidor()
  const r = await tentar(() => duplicarEspaco(sb, eu.id, id), 'Espaço duplicado (sem as tarefas).')
  revalidatePath('/', 'layout')
  return r
}

export async function criarEtiquetaDoEspacoAcao(espacoId: string, nome: string, cor: string): Promise<Resultado> {
  await exigirEquipe()
  const limpo = nome.trim()
  const hex = normalizarHex(cor)
  if (!limpo || limpo.length > 40) return { erro: 'O nome da etiqueta deve ter de 1 a 40 caracteres.' }
  if (!hex) return { erro: 'Cor inválida.' }
  const sb = await criarClienteServidor()
  const r = await tentar(() => criarEtiqueta(sb, espacoId, limpo, hex), 'Etiqueta criada.')
  revalidatePath('/', 'layout')
  return r
}

export type AcessoDoEspaco = { espaco: EspacoComMembros; equipe: { id: string; nome: string }[]; podeGerir: boolean; admin: boolean }

export async function acessoDoEspacoAcao(espacoId: string): Promise<AcessoDoEspaco | null> {
  const eu = await exigirEquipe()
  const sb = await criarClienteServidor()
  const [espacos, equipe] = await Promise.all([listarEspacosComMembros(sb), listarEquipe(sb)])
  const espaco = espacos.find((e) => e.id === espacoId)
  if (!espaco) return null
  const admin = eu.papel === 'admin'
  return {
    espaco,
    equipe: equipe.map((p) => ({ id: p.id, nome: p.nome })),
    admin,
    podeGerir: admin || espaco.membros.some((m) => m.id === eu.id && m.papel === 'gestor'),
  }
}
