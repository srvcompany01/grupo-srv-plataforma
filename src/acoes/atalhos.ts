'use server'

import { revalidatePath } from 'next/cache'
import { normalizarMime, validarAnexo, EXTENSAO_ANEXO } from '@/dominio/anexos'
import { chaveDoClipe, conteudoDoDocumento, formaCiclo, lerChaveClipe, type BlocoDocumento, type Clipe, type Lembrete, type Nota, type TipoClipe } from '@/dominio/atalhos'
import { mensagemErro } from '@/dominio/erros-banco'
import { apagarArquivos, urlLeitura, urlUpload } from '@/infra/r2'
import { criarClienteAdmin } from '@/infra/supabase/admin'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor, type Supabase } from '@/infra/supabase/servidor'
import { tentar, type Resultado } from '@/servicos/acao'
import * as atalhos from '@/servicos/atalhos'
import { criarDocumento } from '@/servicos/documentos'
import { EQUIPE } from '@/servicos/interface-extras'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function sessao() {
  const eu = await exigirEquipe()
  return { eu, sb: await criarClienteServidor() }
}
async function ler<T>(fn: (sb: Supabase, eu: string) => Promise<T>): Promise<{ dados?: T; erro?: string }> {
  const { eu, sb } = await sessao()
  try {
    return { dados: await fn(sb, eu.id) }
  } catch (e) {
    console.error(e)
    return { erro: mensagemErro(e) }
  }
}

/* ---------- Documento ---------- */
export async function criarDocumentoRapidoAcao(d: { titulo: string; privado: boolean; listaId: string | null; texto: string; blocos: BlocoDocumento[] }): Promise<{ id?: string; erro?: string }> {
  const { eu, sb } = await sessao()
  if (d.listaId && !UUID.test(d.listaId)) return { erro: 'Lista inválida.' }
  if (d.texto.length > 100_000 || d.blocos.length > 20) return { erro: 'Documento grande demais para criar por aqui.' }
  try {
    const titulo = d.titulo.trim().slice(0, 200) || 'Documento sem título'
    const id = await criarDocumento(sb, eu.id, { titulo, listaId: d.listaId ?? undefined, visibilidade: d.privado ? 'private' : 'team', paginas: [{ titulo, conteudo: conteudoDoDocumento(d.texto, d.blocos) }] })
    revalidatePath('/', 'layout')
    return { id }
  } catch (e) {
    console.error(e)
    return { erro: mensagemErro(e) }
  }
}

/* ---------- Lembretes ---------- */
export async function listarLembretesAcao() {
  return ler((sb, eu) => atalhos.listarLembretes(sb, eu))
}
export async function criarLembreteAcao(d: Parameters<typeof atalhos.criarLembrete>[2]): Promise<Resultado> {
  const { eu, sb } = await sessao()
  return tentar(async () => { await atalhos.criarLembrete(sb, eu.id, d) })
}
export async function alterarLembreteAcao(id: string, m: Partial<Lembrete>): Promise<Resultado> {
  const { eu, sb } = await sessao()
  return tentar(() => atalhos.alterarLembrete(sb, eu.id, id, m))
}
export async function excluirLembreteAcao(id: string): Promise<Resultado> {
  const { eu, sb } = await sessao()
  return tentar(() => atalhos.excluirLembrete(sb, eu.id, id))
}
export async function dispararLembretesAcao(): Promise<number> {
  await exigirEquipe()
  try {
    return await atalhos.dispararLembretes(criarClienteAdmin())
  } catch (e) {
    console.error(e)
    return 0
  }
}

/* ---------- Arquivos (anexo de lembrete e clipes) ---------- */
type Preparo = Promise<{ chave: string; url: string } | { erro: string }>

async function preparar(chave: () => string, mime: string, tamanho: number): Preparo {
  const invalido = validarAnexo({ mime, tamanho })
  if (invalido) return { erro: invalido }
  try {
    const k = chave()
    return { chave: k, url: await urlUpload(k, mime, tamanho) }
  } catch (e) {
    console.error(e)
    return { erro: 'Não foi possível preparar o envio. Tente de novo.' }
  }
}

export async function prepararAnexoLembreteAcao(a: { nome: string; mime: string; tamanho: number }): Preparo {
  const eu = await exigirEquipe()
  const mime = normalizarMime(a.mime)
  return preparar(() => `lembretes/${eu.id}/${crypto.randomUUID()}.${EXTENSAO_ANEXO[mime]}`, mime, a.tamanho)
}

export async function prepararClipeAcao(tipo: TipoClipe, a: { nome: string; mime: string; tamanho: number }): Preparo {
  const eu = await exigirEquipe()
  const mime = normalizarMime(a.mime)
  if (tipo !== 'tela' && tipo !== 'voz') return { erro: 'Gravação inválida.' }
  return preparar(() => chaveDoClipe({ autorId: eu.id, em: Date.now(), tipo, nome: a.nome, mime }), mime, a.tamanho)
}

export async function listarClipesAcao(): Promise<{ dados?: Clipe[]; erro?: string }> {
  return ler(() => atalhos.listarClipes())
}

export async function urlArquivoAcao(chave: string, baixarComo?: string): Promise<{ url?: string; erro?: string }> {
  await exigirEquipe()
  if (!/^(clipes|lembretes)\/[0-9a-f-]{36}\/[A-Za-z0-9_-]+\.[a-z0-9]+$/.test(chave)) return { erro: 'Arquivo inválido.' }
  try {
    return { url: await urlLeitura(chave, baixarComo ? { download: baixarComo.slice(0, 120) } : {}) }
  } catch (e) {
    console.error(e)
    return { erro: 'Não foi possível abrir o arquivo.' }
  }
}

export async function excluirClipeAcao(chave: string): Promise<Resultado> {
  const eu = await exigirEquipe()
  const c = lerChaveClipe(chave)
  if (!c) return { erro: 'Gravação inválida.' }
  if (c.autorId !== eu.id && eu.papel !== 'admin') return { erro: 'Só quem gravou (ou um administrador) pode excluir.' }
  return tentar(async () => {
    if ((await apagarArquivos([chave])).length) throw new Error('falha ao excluir')
  })
}

/* ---------- Bloco de notas ---------- */
export async function lerNotasAcao() {
  return ler((sb, eu) => atalhos.lerMinhasNotas(sb, eu))
}
export async function gravarNotasAcao(notas: Nota[]): Promise<Resultado> {
  const { eu, sb } = await sessao()
  return tentar(() => atalhos.gravarMinhasNotas(sb, eu.id, notas))
}

/* ---------- Central da pessoa ---------- */
export async function lerPerfisAcao() {
  return ler((sb) => atalhos.lerPerfis(sb))
}
export async function minhaAtividadeAcao() {
  return ler((sb, eu) => atalhos.minhaAtividade(sb, eu))
}

async function gravarDaEquipe(sb: Supabase, eu: string, chave: string, valor: unknown) {
  const { error } = await (sb as unknown as import('@supabase/supabase-js').SupabaseClient).from('interface_dados')
    .upsert({ escopo: 'equipe', alvo: EQUIPE, chave, valor, atualizado_em: new Date().toISOString(), atualizado_por: eu })
  if (error) throw error
}

export async function definirCargoEChefeAcao(pessoaId: string, d: { cargo: string; chefe: string }): Promise<Resultado> {
  const { eu, sb } = await sessao()
  if (eu.papel !== 'admin') return { erro: 'Só o administrador edita o gráfico organizacional.' }
  if (!UUID.test(pessoaId) || (d.chefe && !UUID.test(d.chefe))) return { erro: 'Pessoa inválida.' }
  const { organograma } = await atalhos.lerPerfis(sb)
  if (d.chefe && formaCiclo(organograma, pessoaId, d.chefe)) return { erro: 'Essa escolha faria as duas pessoas responderem uma à outra.' }
  return tentar(() => gravarDaEquipe(sb, eu.id, 'organograma', { ...organograma, [pessoaId]: { cargo: d.cargo.trim().slice(0, 80), chefe: d.chefe } }))
}

export async function definirMinhaFotoAcao(foto: string): Promise<Resultado> {
  const { eu, sb } = await sessao()
  if (foto && !(foto.startsWith('data:image/jpeg;base64,') && foto.length < 120_000)) return { erro: 'Foto inválida.' }
  return tentar(() => gravarDaEquipe(sb, eu.id, `foto:${eu.id}`, foto))
}
