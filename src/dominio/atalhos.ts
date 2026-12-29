/** Regras dos atalhos do topo (lembretes, clipes, notas, organograma, documento rápido). Sem banco e sem tela. */

export type AnexoLembrete = { chave: string; nome: string; mime: string }
export type Lembrete = {
  id: string
  titulo: string
  descricao: string
  /** Momento do lembrete (ISO). */
  quando: string
  /** Avisar quantos minutos antes. */
  antes: number
  /** Quem recebe e quem criou (ids). */
  para: string
  de: string
  anexos: AnexoLembrete[]
  criadoEm: string
  feitoEm: string | null
  /** Aviso na tela já dispensado. */
  vistoEm: string | null
  /** Aviso já colocado no sino. */
  avisadoEm: string | null
}

export const ANTECEDENCIAS: [number, string][] = [[0, 'Na hora'], [10, '10 minutos antes'], [60, '1 hora antes'], [1440, '1 dia antes']]

const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')
const momento = (v: unknown) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : null)

/** O que veio do banco (ou do navegador) no formato certo; null se não for um lembrete. */
export function lerLembrete(v: unknown): Lembrete | null {
  const l = v as Partial<Record<keyof Lembrete, unknown>> | null
  if (!l || typeof l !== 'object') return null
  const id = texto(l.id, 60), titulo = texto(l.titulo, 200).trim(), quando = momento(l.quando), para = texto(l.para, 60), de = texto(l.de, 60)
  if (!id || !titulo || !quando || !para || !de) return null
  const anexos = (Array.isArray(l.anexos) ? l.anexos : []).flatMap((a) => {
    const x = a as Partial<AnexoLembrete>
    return typeof x?.chave === 'string' && x.chave.startsWith('lembretes/') ? [{ chave: x.chave, nome: texto(x.nome, 200) || 'arquivo', mime: texto(x.mime, 120) }] : []
  }).slice(0, 5)
  return {
    id, titulo, descricao: texto(l.descricao, 4000), quando, para, de, anexos,
    antes: ANTECEDENCIAS.some(([m]) => m === l.antes) ? (l.antes as number) : 0,
    criadoEm: momento(l.criadoEm) ?? quando, feitoEm: momento(l.feitoEm), vistoEm: momento(l.vistoEm), avisadoEm: momento(l.avisadoEm),
  }
}

export const horaDoAviso = (l: Pick<Lembrete, 'quando' | 'antes'>) => Date.parse(l.quando) - l.antes * 60_000
/** Já passou da hora de avisar e não foi concluído. */
export const venceu = (l: Lembrete, agora: number) => !l.feitoEm && horaDoAviso(l) <= agora

/** Aplica a mudança. Remarcar faz o lembrete avisar de novo. */
export function mudarLembrete(atual: Lembrete, m: Partial<Lembrete>): Lembrete {
  const novo = { ...atual, ...m, id: atual.id, de: atual.de, criadoEm: atual.criadoEm }
  const remarcou = novo.quando !== atual.quando || novo.antes !== atual.antes || novo.para !== atual.para
  return remarcou ? { ...novo, vistoEm: null, avisadoEm: null } : novo
}

export type Grupo = 'Hoje' | 'Em atraso' | 'Próximo' | 'Não programado'
/** `dia` e `hoje` em AAAA-MM-DD. */
export const grupoDoDia = (dia: string, hoje: string): Grupo => (!dia ? 'Não programado' : dia === hoje ? 'Hoje' : dia < hoje ? 'Em atraso' : 'Próximo')

/* ---------- Clipes: tudo o que a lista precisa vai no próprio nome do arquivo ---------- */
export type TipoClipe = 'tela' | 'voz'
export type Clipe = { chave: string; autorId: string; em: number; tipo: TipoClipe; nome: string; bytes: number }
export const EXTENSAO_CLIPE: Record<string, string> = { 'video/webm': 'webm', 'video/mp4': 'mp4', 'audio/webm': 'webm', 'audio/mp4': 'm4a' }

const paraBase64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
function deBase64(s: string): string {
  try {
    return new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))
  } catch {
    return ''
  }
}

export function chaveDoClipe(c: { autorId: string; em: number; tipo: TipoClipe; nome: string; mime: string }): string {
  const ext = EXTENSAO_CLIPE[c.mime]
  if (!ext) throw new Error('Formato de gravação não aceito.')
  return `clipes/${c.autorId}/${c.em}-${c.tipo}-${paraBase64(c.nome.slice(0, 80))}.${ext}`
}

export function lerChaveClipe(chave: string, bytes = 0): Clipe | null {
  const m = chave.match(/^clipes\/([0-9a-f-]{36})\/(\d+)-(tela|voz)-([A-Za-z0-9_-]*)\.(webm|mp4|m4a)$/)
  return m ? { chave, autorId: m[1], em: Number(m[2]), tipo: m[3] as TipoClipe, nome: deBase64(m[4]) || 'Gravação', bytes } : null
}

/* ---------- Bloco de notas ---------- */
export type Nota = { id: string; titulo: string; texto: string; em: string }
export function lerNotas(v: unknown): Nota[] {
  return (Array.isArray(v) ? v : []).flatMap((x) => {
    const n = x as Partial<Nota>
    return typeof n?.id === 'string' ? [{ id: n.id, titulo: texto(n.titulo, 200), texto: texto(n.texto, 20_000), em: momento(n.em) ?? new Date(0).toISOString() }] : []
  }).slice(0, 200)
}

/* ---------- Gráfico organizacional ---------- */
export type Organograma = Record<string, { cargo?: string; chefe?: string }>
export type NoOrganograma<P> = { pessoa: P; filhos: NoOrganograma<P>[] }

/** `novoChefe` é a própria pessoa ou alguém abaixo dela? */
export function formaCiclo(mapa: Organograma, pessoaId: string, novoChefe: string): boolean {
  const vistos = new Set<string>()
  for (let atual: string | undefined = novoChefe; atual && !vistos.has(atual); atual = mapa[atual]?.chefe) {
    if (atual === pessoaId) return true
    vistos.add(atual)
  }
  return false
}

/** Árvore de quem responde a quem. Chefe que saiu da equipe ou ciclo antigo vira topo. */
export function montarOrganograma<P extends { id: string }>(pessoas: P[], mapa: Organograma): NoOrganograma<P>[] {
  const nos = new Map(pessoas.map((p) => [p.id, { pessoa: p, filhos: [] as NoOrganograma<P>[] }]))
  const topo: NoOrganograma<P>[] = []
  for (const p of pessoas) {
    const chefe = mapa[p.id]?.chefe
    const pai = chefe && !formaCiclo(mapa, p.id, chefe) ? nos.get(chefe) : undefined
    ;(pai ? pai.filhos : topo).push(nos.get(p.id)!)
  }
  return topo
}

/* ---------- Documento rápido ---------- */
export type BlocoDocumento = { tipo: 'tabela'; celulas: string[][] } | { tipo: 'colunas'; textos: string[] } | { tipo: 'lista'; texto: string }
type No = { type: string; text?: string; content?: No[] }

const paragrafo = (t: string): No => (t.trim() ? { type: 'paragraph', content: [{ type: 'text', text: t }] } : { type: 'paragraph' })
const paragrafos = (t: string) => t.replace(/\r\n/g, '\n').split('\n').map(paragrafo)
const tabela = (linhas: string[][], cabecalho: boolean): No => ({
  type: 'table',
  content: linhas.map((l, i) => ({ type: 'tableRow', content: l.map((c) => ({ type: cabecalho && i === 0 ? 'tableHeader' : 'tableCell', content: paragrafos(c) })) })),
})

/** Texto e blocos da janela "Criar documento" no formato do editor. "Colunas" é uma tabela de uma linha, lado a lado. */
export function conteudoDoDocumento(corpo: string, blocos: BlocoDocumento[]): No {
  const content: No[] = corpo.trim() ? paragrafos(corpo.trim()) : []
  for (const b of blocos) {
    if (b.tipo === 'tabela' && b.celulas.length && b.celulas[0].length) content.push(tabela(b.celulas, true))
    else if (b.tipo === 'colunas' && b.textos.length) content.push(tabela([b.textos], false))
    else if (b.tipo === 'lista') {
      const itens = b.texto.split('\n').map((x) => x.trim()).filter(Boolean)
      if (itens.length) content.push({ type: 'bulletList', content: itens.map((x) => ({ type: 'listItem', content: [paragrafo(x)] })) })
    } else continue
    content.push({ type: 'paragraph' })
  }
  return { type: 'doc', content: content.length ? content : [{ type: 'paragraph' }] }
}
