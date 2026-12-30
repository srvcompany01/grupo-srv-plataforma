import 'server-only'
import { dataDeHoje } from '@/dominio/filtros'
import { formatoDoPost, type PostIG, type ResumoInstagram } from '@/dominio/insights'
import { periodoEhHoje, type PeriodoAnuncios } from '@/dominio/periodo-anuncios'
import { publicoPorIdadeEGenero, type Publico, type RespostaPublico } from '@/dominio/publico'
import { ErroMeta, contaDaPagina, graph } from './publicacao-meta'

/**
 * Insights do Instagram profissional do cliente (ligado à Página do Facebook do cadastro), com o token do usuário do
 * sistema do Meta (instagram_manage_insights). A API só aceita janelas de até 30 dias: períodos maiores são somados
 * por janela (o alcance somado conta a mesma pessoa mais de uma vez entre janelas). Cache de 1 hora para períodos
 * históricos e sem cache para hoje.
 */
const CACHE = 3600
const DIA = 86_400
const cacheDoPeriodo = (periodo: Pick<PeriodoAnuncios, 'de' | 'ate'>) => periodoEhHoje(periodo, dataDeHoje(new Date())) ? 0 : CACHE

/** Janelas de até 30 dias, em segundos Unix, do início de `de` ao fim de `ate` (meia-noite de Belém = 03:00 UTC). */
/** Soma das janelas; null se nenhuma janela trouxe o número. */
export const somaOuNulo = (xs: (number | null)[]) => (xs.some((x) => x !== null) ? xs.reduce<number>((s, x) => s + (x ?? 0), 0) : null)

export function janelas(de: string, ate: string): { since: number; until: number }[] {
  const inicio = Date.parse(`${de}T03:00:00Z`) / 1000
  const fim = Date.parse(`${ate}T03:00:00Z`) / 1000 + DIA
  const r: { since: number; until: number }[] = []
  for (let s = inicio; s < fim; s += 30 * DIA) r.push({ since: s, until: Math.min(s + 30 * DIA, fim) })
  return r
}

type Valor = { name: string; total_value?: { value?: number; breakdowns?: { results?: { dimension_values: string[]; value: number }[] }[] }; values?: { value: number; end_time: string }[] }

const METRICAS = ['reach', 'views', 'accounts_engaged', 'total_interactions', 'likes', 'comments', 'saves', 'shares', 'profile_links_taps']

async function totais(igId: string, j: { since: number; until: number }, cacheSeg: number): Promise<Record<string, number>> {
  const consultar = async (metricas: string[]) => {
    const r = await graph<{ data: Valor[] }>(`${igId}/insights`, { params: { metric: metricas.join(','), metric_type: 'total_value', period: 'day', since: String(j.since), until: String(j.until) }, cacheSeg })
    return r.data.map((m): [string, number] => [m.name, m.total_value?.value ?? 0])
  }
  try {
    return Object.fromEntries(await consultar(METRICAS))
  } catch (e) {
    // Uma métrica recusada derruba a consulta inteira: tenta uma a uma e fica com as que vierem.
    const partes = await Promise.allSettled(METRICAS.map((m) => consultar([m])))
    const ok = partes.flatMap((p) => (p.status === 'fulfilled' ? p.value : []))
    if (!ok.length) throw e
    return Object.fromEntries(ok)
  }
}

/** Quem seguiu e quem deixou de seguir na janela (0 e 0 se a Meta não entregar). */
async function movimentoSeguidores(igId: string, j: { since: number; until: number }, cacheSeg: number): Promise<{ ganhos: number; perdidos: number }> {
  try {
    const r = await graph<{ data: Valor[] }>(`${igId}/insights`, { params: { metric: 'follows_and_unfollows', metric_type: 'total_value', period: 'day', breakdown: 'follow_type', since: String(j.since), until: String(j.until) }, cacheSeg })
    const res = r.data[0]?.total_value?.breakdowns?.[0]?.results ?? []
    const v = (t: string) => res.find((x) => x.dimension_values[0] === t)?.value ?? 0
    return { ganhos: v('FOLLOWER'), perdidos: v('NON_FOLLOWER') }
  } catch {
    return { ganhos: 0, perdidos: 0 }
  }
}

async function serieDiaria(igId: string, j: { since: number; until: number }, metrica: string, cacheSeg: number): Promise<{ dia: string; valor: number }[]> {
  const r = await graph<{ data: Valor[] }>(`${igId}/insights`, { params: { metric: metrica, period: 'day', since: String(j.since), until: String(j.until) }, cacheSeg })
  // end_time = fim do dia (fuso da Meta): o dia medido é o anterior.
  return (r.data[0]?.values ?? []).map((v) => ({ dia: new Date(Date.parse(v.end_time) - DIA * 1000).toISOString().slice(0, 10), valor: v.value }))
}

type MidiaBruta = { id: string; caption?: string; media_type?: string; media_product_type?: string; permalink?: string; thumbnail_url?: string; media_url?: string; timestamp: string; like_count?: number; comments_count?: number }

/** Posts do feed no período (até 120), mais novos primeiro. */
async function postsDoPeriodo(igId: string, de: string, ate: string, cacheSeg: number): Promise<MidiaBruta[]> {
  const inicio = Date.parse(`${de}T03:00:00Z`)
  const fim = Date.parse(`${ate}T03:00:00Z`) + DIA * 1000
  const posts: MidiaBruta[] = []
  let depois: string | undefined
  for (let pagina = 0; pagina < 6; pagina++) {
    const r = await graph<{ data: MidiaBruta[]; paging?: { cursors?: { after?: string }; next?: string } }>(`${igId}/media`, {
      params: { fields: 'id,caption,media_type,media_product_type,permalink,thumbnail_url,media_url,timestamp,like_count,comments_count', limit: '50', ...(depois ? { after: depois } : {}) },
      cacheSeg,
    })
    for (const m of r.data) if (Date.parse(m.timestamp) >= inicio && Date.parse(m.timestamp) < fim) posts.push(m)
    const ultimo = r.data[r.data.length - 1]
    if (!r.paging?.next || !ultimo || Date.parse(ultimo.timestamp) < inicio || posts.length >= 120) break
    depois = r.paging.cursors?.after
  }
  return posts.slice(0, 120)
}

async function comNumeros(m: MidiaBruta, cacheSeg: number): Promise<PostIG> {
  let n: Record<string, number> = {}
  try {
    const r = await graph<{ data: Valor[] }>(`${m.id}/insights`, { params: { metric: 'reach,views,saved,shares,total_interactions' }, cacheSeg })
    n = Object.fromEntries(r.data.map((x) => [x.name, x.values?.[0]?.value ?? x.total_value?.value ?? 0]))
  } catch {
    // Post antigo ou de um tipo sem esse insight: fica com curtidas e comentários.
  }
  const curtidas = m.like_count ?? 0
  const comentarios = m.comments_count ?? 0
  // Carrossel: busca as outras imagens. Se a Meta não entregar, fica só a capa.
  let imagens: string[] | undefined
  if (m.media_type === 'CAROUSEL_ALBUM') {
    try {
      const r = await graph<{ data: { media_type?: string; media_url?: string; thumbnail_url?: string }[] }>(`${m.id}/children`, { params: { fields: 'media_type,media_url,thumbnail_url' }, cacheSeg })
      imagens = r.data.map((f) => (f.media_type === 'VIDEO' ? f.thumbnail_url : f.media_url)).filter((u): u is string => !!u)
    } catch { /* sem as imagens internas */ }
  }
  return {
    imagens,
    id: m.id,
    legenda: (m.caption ?? '').trim(),
    formato: formatoDoPost(m.media_type, m.media_product_type),
    link: m.permalink ?? '',
    imagem: m.thumbnail_url ?? (m.media_type === 'VIDEO' ? null : m.media_url ?? null),
    em: m.timestamp,
    curtidas,
    comentarios,
    alcance: n.reach ?? 0,
    visualizacoes: n.views ?? 0,
    salvamentos: n.saved ?? 0,
    compartilhamentos: n.shares ?? 0,
    interacoes: n.total_interactions ?? curtidas + comentarios,
  }
}

/** Séries por dia de métricas que nem toda conta/versão da API entrega: a que for recusada simplesmente fica de fora. */
const METRICAS_DIARIAS: [string, string][] = [['visualizacoes', 'views'], ['contasEngajadas', 'accounts_engaged'], ['novosSeguidores', 'follower_count']]
async function seriesExtras(igId: string, js: { since: number; until: number }[], cacheSeg: number) {
  const partes = await Promise.all(METRICAS_DIARIAS.map(async ([chave, metrica]) => {
    try { return [chave, (await Promise.all(js.map((j) => serieDiaria(igId, j, metrica, cacheSeg)))).flat()] as const } catch { return null }
  }))
  return Object.fromEntries(partes.filter((p): p is NonNullable<typeof p> => !!p && p[1].length > 0))
}

const soma = (xs: Record<string, number>[], k: string) => xs.reduce((s, x) => s + (x[k] ?? 0), 0)

/**
 * Resumo do Instagram do cliente no período. `detalhado`: também o alcance por dia e os números de cada post
 * (uma consulta por post); sem ele, só os totais e a contagem de posts (para o panorama de todos os clientes).
 */
export async function instagramDoCliente(paginaId: string, periodo: Pick<PeriodoAnuncios, 'de' | 'ate'>, detalhado: boolean): Promise<ResumoInstagram | { erro: string }> {
  try {
    const conta = await contaDaPagina(paginaId)
    if ('erro' in conta) {
      console.error('Instagram insights: página', paginaId, conta.erro)
      return conta
    }
    if (!conta.instagram) {
      console.error('Instagram insights: página sem Instagram', paginaId, conta.pagina)
      return { erro: `A Página "${conta.pagina}" não tem um Instagram profissional ligado (ou ele não foi liberado para o usuário do sistema do Meta).` }
    }
    const igId = conta.instagram.id
    const js = janelas(periodo.de, periodo.ate)
    const cacheSeg = cacheDoPeriodo(periodo)
    const [perfil, tot, saldos, diario, extras, brutos] = await Promise.all([
      graph<{ username: string; followers_count?: number }>(igId, { params: { fields: 'username,followers_count' }, cacheSeg }),
      Promise.all(js.map((j) => totais(igId, j, cacheSeg))),
      Promise.all(js.map((j) => movimentoSeguidores(igId, j, cacheSeg))),
      detalhado ? Promise.all(js.map((j) => serieDiaria(igId, j, 'reach', cacheSeg))) : Promise.resolve([]),
      detalhado ? seriesExtras(igId, js, cacheSeg) : Promise.resolve(undefined),
      postsDoPeriodo(igId, periodo.de, periodo.ate, cacheSeg),
    ])
    const posts = detalhado
      ? await Promise.all(brutos.slice(0, 40).map((m) => comNumeros(m, cacheSeg)))
      : brutos.map(semNumeros)
    return {
      usuario: perfil.username,
      seguidores: perfil.followers_count ?? 0,
      alcance: soma(tot, 'reach'),
      visualizacoes: soma(tot, 'views'),
      interacoes: soma(tot, 'total_interactions'),
      contasEngajadas: soma(tot, 'accounts_engaged'),
      curtidas: soma(tot, 'likes'),
      comentarios: soma(tot, 'comments'),
      salvamentos: soma(tot, 'saves'),
      compartilhamentos: soma(tot, 'shares'),
      cliquesPerfil: soma(tot, 'profile_links_taps'),
      novosSeguidores: saldos.reduce((s, x) => s + x.ganhos - x.perdidos, 0),
      seguidoresGanhos: saldos.reduce((s, x) => s + x.ganhos, 0),
      seguidoresPerdidos: saldos.reduce((s, x) => s + x.perdidos, 0),
      alcancePorDia: diario.flat().filter((d) => d.dia >= periodo.de && d.dia <= periodo.ate),
      seriesPorDia: extras && Object.fromEntries(Object.entries(extras).map(([k, v]) => [k, v.filter((d) => d.dia >= periodo.de && d.dia <= periodo.ate)])),
      posts,
    }
  } catch (e) {
    console.error('Instagram insights', paginaId, e instanceof Error ? e.message : e)
    if (e instanceof ErroMeta) return { erro: /usuário do sistema/.test(e.message) ? e.message : /permission|permiss/i.test(e.message) ? `O token do Meta não tem permissão de insights deste Instagram (instagram_manage_insights): ${e.message}` : e.message }
    return { erro: 'Não foi possível falar com o Meta agora. Tente de novo.' }
  }
}

function semNumeros(m: MidiaBruta): PostIG {
  const curtidas = m.like_count ?? 0
  const comentarios = m.comments_count ?? 0
  return { id: m.id, legenda: (m.caption ?? '').trim(), formato: formatoDoPost(m.media_type, m.media_product_type), link: m.permalink ?? '', imagem: null, em: m.timestamp, curtidas, comentarios, alcance: 0, visualizacoes: 0, salvamentos: 0, compartilhamentos: 0, interacoes: curtidas + comentarios }
}

/** Cliques nos links do perfil do Instagram (link da bio e botões de contato), por mês. Cache de 1 hora. */
/** Toques nos links do perfil por mês. null no mês = a Meta não entregou a métrica (diferente de 0, ninguém tocou). */
export async function cliquesNoPerfilPorMes(paginaId: string, meses: { mes: string; de: string; ate: string }[]): Promise<Map<string, number | null> | { erro: string }> {
  try {
    const conta = await contaDaPagina(paginaId)
    if ('erro' in conta) return conta
    if (!conta.instagram) return { erro: 'A Página do cliente não tem um Instagram profissional ligado.' }
    const igId = conta.instagram.id
    const porMes = await Promise.all(meses.map(async (m) => {
      const totais = await Promise.all(janelas(m.de, m.ate).map((j) =>
        graph<{ data: Valor[] }>(`${igId}/insights`, { params: { metric: 'profile_links_taps', metric_type: 'total_value', period: 'day', since: String(j.since), until: String(j.until) }, cacheSeg: CACHE })
          .then((r) => r.data[0]?.total_value?.value ?? null, () => null),
      ))
      return [m.mes, somaOuNulo(totais)] as const
    }))
    return new Map(porMes)
  } catch (e) {
    return { erro: e instanceof Error ? e.message : 'Não foi possível falar com o Meta agora.' }
  }
}

/** Retrato atual dos seguidores por idade e gênero (não muda com o período). null = a Meta não entregou. */
export async function publicoDoCliente(paginaId: string): Promise<Publico | null> {
  try {
    const conta = await contaDaPagina(paginaId)
    if ('erro' in conta || !conta.instagram) return null
    const consultar = (breakdown: string) => graph<RespostaPublico>(`${conta.instagram!.id}/insights`, { params: { metric: 'follower_demographics', period: 'lifetime', metric_type: 'total_value', timeframe: 'this_month', breakdown }, cacheSeg: 6 * CACHE })
    // Se a conta não aceitar as duas quebras juntas, fica só a idade.
    return publicoPorIdadeEGenero(await consultar('age,gender').catch(() => consultar('age')))
  } catch (e) {
    console.error('Instagram público', paginaId, e instanceof Error ? e.message : e)
    return null
  }
}
