import 'server-only'
import { dataDeHoje } from '@/dominio/filtros'
import { consultaCampanhas, intervaloNegocio, lerAvaliacoesNegocio, lerCampanha, lerMetricasNegocio, lerPalavrasChaveNegocio, type AvaliacaoBruta, type Campanha, type CampanhaBruta, type MetricasNegocio, type PalavraChaveBruta, type SerieBruta } from '@/dominio/google'
import type { PagoPorDia } from '@/dominio/insights'
import { periodoEhHoje } from '@/dominio/periodo-anuncios'
import { criarClienteAdmin } from '@/infra/supabase/admin'
import { dados } from './resultado'
import { idCliente, segredoCliente, urlDeRetorno } from './google-agenda'

/**
 * Conta Google da AGÊNCIA (uma só): acessa a MCC do Google Ads e os perfis do Meu Negócio dos clientes.
 * O admin conecta pelo mesmo app OAuth do Google Agenda (mesmo endereço de retorno). O refresh token fica na
 * tabela fechada google_agency_link. Google Ads precisa do número da MCC (GOOGLE_ADS_LOGIN_CUSTOMER_ID); o nível de
 * acesso (Básico) é do projeto do Google Cloud. O developer token foi descontinuado em 09/2026: se existir, ainda vai
 * (o Google ignora) até as versões novas recusarem; aí basta apagar GOOGLE_ADS_DEVELOPER_TOKEN.
 */

const ESCOPOS = 'openid email https://www.googleapis.com/auth/adwords https://www.googleapis.com/auth/business.manage'
// Versões do Google Ads valem ~1 ano: atualize quando o Google avisar o fim desta.
const ADS = 'https://googleads.googleapis.com/v26'
const cacheDoPeriodo = (periodo: { de: string; ate: string }, segundos: number) => periodoEhHoje(periodo, dataDeHoje(new Date())) ? undefined : segundos

export class ErroGoogle extends Error {}

export function urlConsentimentoAgencia(origem: string, estado: string): string {
  const q = new URLSearchParams({
    client_id: idCliente(), redirect_uri: urlDeRetorno(origem), response_type: 'code', scope: ESCOPOS,
    access_type: 'offline', prompt: 'consent', state: estado,
  })
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`
}

async function token(corpo: Record<string, string>): Promise<{ access_token: string; expires_in?: number; refresh_token?: string; id_token?: string }> {
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ client_id: idCliente(), client_secret: segredoCliente(), ...corpo }),
  })
  if (!r.ok) {
    console.error('Google token', r.status, await r.text())
    throw new ErroGoogle('A conexão com o Google da agência expirou ou foi revogada. Conecte de novo em Anúncios.')
  }
  return r.json()
}

export async function concluirConexaoAgencia(userId: string, codigo: string, origem: string): Promise<void> {
  const t = await token({ grant_type: 'authorization_code', code: codigo, redirect_uri: urlDeRetorno(origem) })
  if (!t.refresh_token) throw new Error('O Google não devolveu o refresh token.')
  const email = t.id_token ? (JSON.parse(Buffer.from(t.id_token.split('.')[1], 'base64url').toString()).email ?? '') : ''
  dados(await criarClienteAdmin().from('google_agency_link').upsert({ id: true, email, refresh_token: t.refresh_token, connected_by: userId, connected_at: new Date().toISOString() }))
  cache = null
}

export type SituacaoGoogle = { conectado: false } | { conectado: true; email: string; adsPronto: boolean }

/** Se a conta da agência está conectada e se o Google Ads tem developer token e MCC. */
export async function situacaoGoogle(): Promise<SituacaoGoogle> {
  const { data, error } = await criarClienteAdmin().from('google_agency_link').select('email').maybeSingle()
  if (error || !data) return { conectado: false }
  return { conectado: true, email: data.email, adsPronto: !!process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID }
}

export async function desconectarAgencia(): Promise<void> {
  const admin = criarClienteAdmin()
  const { data } = await admin.from('google_agency_link').select('refresh_token').maybeSingle()
  if (data) await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(data.refresh_token)}`, { method: 'POST' }).catch(() => null)
  dados(await admin.from('google_agency_link').delete().eq('id', true))
  cache = null
}

// Token de acesso guardado na memória da instância até perto de vencer (vale 1 hora).
let cache: { token: string; ate: number } | null = null
async function acesso(): Promise<string> {
  if (cache && cache.ate > Date.now()) return cache.token
  const { data } = await criarClienteAdmin().from('google_agency_link').select('refresh_token').maybeSingle()
  if (!data) throw new ErroGoogle('A conta Google da agência não está conectada (Anúncios → Conectar Google).')
  const t = await token({ grant_type: 'refresh_token', refresh_token: data.refresh_token })
  cache = { token: t.access_token, ate: Date.now() + ((t.expires_in ?? 3600) - 120) * 1000 }
  return t.access_token
}

type Opcoes = { metodo?: 'GET' | 'POST'; corpo?: unknown; cabecalhos?: Record<string, string>; cacheSeg?: number }
async function google<T>(url: string, o: Opcoes = {}): Promise<T> {
  const r = await fetch(url, {
    method: o.metodo ?? 'GET',
    headers: { Authorization: `Bearer ${await acesso()}`, 'Content-Type': 'application/json', ...o.cabecalhos },
    body: o.corpo === undefined ? undefined : JSON.stringify(o.corpo),
    ...(o.cacheSeg ? { next: { revalidate: o.cacheSeg } } : { cache: 'no-store' as const }),
  })
  const texto = await r.text()
  const corpo = texto ? JSON.parse(texto) : {}
  if (!r.ok) {
    console.error('Google API', url, r.status, texto.slice(0, 2000))
    throw new ErroGoogle(mensagemDoGoogle(r.status, corpo))
  }
  return corpo as T
}

function mensagemDoGoogle(status: number, corpo: { error?: { message?: string; status?: string; details?: { errors?: { errorCode?: Record<string, string>; message?: string }[] }[] } }): string {
  const e = corpo.error
  const codigoAds = e?.details?.[0]?.errors?.[0]?.errorCode
  if (codigoAds?.authorizationError === 'DEVELOPER_TOKEN_NOT_APPROVED' || /access level|basic access|test account/i.test(e?.message ?? '')) return 'O projeto do Google Cloud ainda não tem o acesso Básico ao Google Ads API (peça na página Google Ads API do Cloud Console, depois da verificação da marca).'
  if (codigoAds?.authorizationError === 'USER_PERMISSION_DENIED') return 'A conta Google da agência não tem acesso a esta conta do Google Ads (ela está ligada à MCC?).'
  if (status === 403 && /has not been used|is disabled/i.test(e?.message ?? '')) return 'Esta API do Google não está ativada no projeto do Google Cloud (ative-a e tente de novo).'
  if (status === 429) return 'Limite de consultas do Google atingido. Tente de novo em alguns minutos (no Meu Negócio, a cota começa em 0 até o Google aprovar o acesso).'
  if (status === 401) return 'A conexão com o Google da agência expirou. Conecte de novo em Anúncios.'
  if (status === 403) return `O Google recusou o acesso${e?.message ? `: ${e.message}` : '.'}`
  return `O Google recusou a consulta${e?.message ? `: ${e.message}` : '.'}`
}

const cabecalhosAds = () => {
  const dev = process.env.GOOGLE_ADS_DEVELOPER_TOKEN
  const mcc = process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID?.replace(/\D/g, '')
  if (!mcc) throw new ErroGoogle('Falta o número da MCC do Google Ads na Vercel (GOOGLE_ADS_LOGIN_CUSTOMER_ID).')
  return { 'login-customer-id': mcc, ...(dev ? { 'developer-token': dev } : {}) }
}

const comErro = async <T>(fn: () => Promise<T>): Promise<T | { erro: string }> => {
  try {
    return await fn()
  } catch (e) {
    if (e instanceof ErroGoogle) return { erro: e.message }
    console.error(e)
    return { erro: 'Não foi possível falar com o Google agora. Tente de novo.' }
  }
}

/** Campanhas ativas da conta com os números do período (cache de 30 min, exceto hoje). */
export function campanhasGoogle(contaId: string, periodo: { de: string; ate: string }): Promise<{ campanhas: Campanha[]; moeda: string } | { erro: string }> {
  return comErro(async () => {
    const r = await google<{ results?: (CampanhaBruta & { customer?: { currencyCode?: string } })[] }>(`${ADS}/customers/${contaId}/googleAds:search`, {
      metodo: 'POST', cabecalhos: cabecalhosAds(), corpo: { query: consultaCampanhas(periodo.de, periodo.ate).replace('SELECT ', 'SELECT customer.currency_code, ') }, cacheSeg: cacheDoPeriodo(periodo, 1800),
    })
    const linhas = r.results ?? []
    return { campanhas: linhas.map(lerCampanha), moeda: linhas[0]?.customer?.currencyCode ?? 'BRL' }
  })
}

/** Investimento, impressões e cliques da conta por dia (alcance não existe no Google Ads: fica 0). */
export function pagoPorDiaGoogle(contaId: string, periodo: { de: string; ate: string }): Promise<PagoPorDia[] | { erro: string }> {
  return comErro(async () => {
    if (![periodo.de, periodo.ate].every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))) throw new ErroGoogle('Período inválido.')
    const r = await google<{ results?: { segments?: { date?: string }; metrics?: { costMicros?: string; impressions?: string; clicks?: string; conversions?: number; conversionsValue?: number } }[] }>(`${ADS}/customers/${contaId}/googleAds:search`, {
      metodo: 'POST', cabecalhos: cabecalhosAds(), cacheSeg: cacheDoPeriodo(periodo, 1800),
      corpo: { query: `SELECT segments.date, metrics.cost_micros, metrics.impressions, metrics.clicks, metrics.conversions, metrics.conversions_value FROM customer WHERE segments.date BETWEEN '${periodo.de}' AND '${periodo.ate}'` },
    })
    return (r.results ?? []).map((x) => ({ dia: x.segments?.date ?? '', gasto: Number(x.metrics?.costMicros ?? 0) / 1_000_000, impressoes: Number(x.metrics?.impressions ?? 0), alcance: 0, cliques: Number(x.metrics?.clicks ?? 0), conversoes: Number(x.metrics?.conversions ?? 0), valor: Number(x.metrics?.conversionsValue ?? 0) }))
  })
}

/** Impressões da conta por aparelho, idade ou gênero (idade e gênero só existem em parte das campanhas). */
export function quebraGoogle(contaId: string, periodo: { de: string; ate: string }, quebra: 'aparelho' | 'idade' | 'genero'): Promise<{ chave: string; impressoes: number }[] | { erro: string }> {
  return comErro(async () => {
    if (![periodo.de, periodo.ate].every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))) throw new ErroGoogle('Período inválido.')
    const [campo, origem] = { aparelho: ['segments.device', 'customer'], idade: ['ad_group_criterion.age_range.type', 'age_range_view'], genero: ['ad_group_criterion.gender.type', 'gender_view'] }[quebra]
    const r = await google<{ results?: { segments?: { device?: string }; adGroupCriterion?: { ageRange?: { type?: string }; gender?: { type?: string } }; metrics?: { impressions?: string } }[] }>(`${ADS}/customers/${contaId}/googleAds:search`, {
      metodo: 'POST', cabecalhos: cabecalhosAds(), cacheSeg: cacheDoPeriodo(periodo, 1800),
      corpo: { query: `SELECT ${campo}, metrics.impressions FROM ${origem} WHERE segments.date BETWEEN '${periodo.de}' AND '${periodo.ate}'` },
    })
    const soma = new Map<string, number>()
    for (const x of r.results ?? []) {
      const chave = (quebra === 'aparelho' ? x.segments?.device : quebra === 'idade' ? x.adGroupCriterion?.ageRange?.type : x.adGroupCriterion?.gender?.type) ?? 'UNDETERMINED'
      soma.set(chave, (soma.get(chave) ?? 0) + Number(x.metrics?.impressions ?? 0))
    }
    return [...soma].map(([chave, impressoes]) => ({ chave, impressoes }))
  })
}

/** Custo e conversões da conta, mês a mês (segments.month = primeiro dia do mês). */
export function googlePorMes(contaId: string, de: string, ate: string): Promise<Map<string, { custo: number; conversoes: number }> | { erro: string }> {
  return comErro(async () => {
    if (![de, ate].every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))) throw new ErroGoogle('Período inválido.')
    const r = await google<{ results?: { segments?: { month?: string }; metrics?: { costMicros?: string; conversions?: number } }[] }>(`${ADS}/customers/${contaId}/googleAds:search`, {
      metodo: 'POST', cabecalhos: cabecalhosAds(), cacheSeg: 1800,
      corpo: { query: `SELECT segments.month, metrics.cost_micros, metrics.conversions FROM customer WHERE segments.date BETWEEN '${de}' AND '${ate}'` },
    })
    const m = new Map<string, { custo: number; conversoes: number }>()
    for (const x of r.results ?? []) {
      const mes = (x.segments?.month ?? '').slice(0, 7)
      const atual = m.get(mes) ?? { custo: 0, conversoes: 0 }
      m.set(mes, { custo: atual.custo + Number(x.metrics?.costMicros ?? 0) / 1_000_000, conversoes: atual.conversoes + Number(x.metrics?.conversions ?? 0) })
    }
    return m
  })
}

/** Contas de clientes debaixo da MCC (para escolher no cadastro do cliente). */
export function contasDaMcc(): Promise<{ id: string; nome: string }[] | { erro: string }> {
  return comErro(async () => {
    const cab = cabecalhosAds()
    const r = await google<{ results?: { customerClient?: { id?: string; descriptiveName?: string; manager?: boolean } }[] }>(`${ADS}/customers/${cab['login-customer-id']}/googleAds:search`, {
      metodo: 'POST', cabecalhos: cab, corpo: { query: 'SELECT customer_client.id, customer_client.descriptive_name, customer_client.manager FROM customer_client WHERE customer_client.status = \'ENABLED\'' }, cacheSeg: 600,
    })
    return (r.results ?? []).filter((x) => x.customerClient?.id && !x.customerClient.manager).map((x) => ({ id: String(x.customerClient!.id), nome: x.customerClient!.descriptiveName || String(x.customerClient!.id) })).sort((a, b) => a.nome.localeCompare(b.nome))
  })
}

/** Perfis do Meu Negócio que a conta da agência gerencia: accounts/…/locations/… + nome. */
export function perfisDoNegocio(): Promise<{ id: string; nome: string }[] | { erro: string }> {
  return comErro(async () => {
    const contas = await google<{ accounts?: { name: string }[] }>('https://mybusinessaccountmanagement.googleapis.com/v1/accounts?pageSize=20', { cacheSeg: 600 })
    const perfis: { id: string; nome: string }[] = []
    for (const conta of contas.accounts ?? []) {
      let pagina: string | undefined
      do {
        const q = new URLSearchParams({ readMask: 'name,title,storefrontAddress', pageSize: '100', ...(pagina ? { pageToken: pagina } : {}) })
        const r = await google<{ locations?: { name: string; title?: string; storefrontAddress?: { locality?: string } }[]; nextPageToken?: string }>(`https://mybusinessbusinessinformation.googleapis.com/v1/${conta.name}/locations?${q}`, { cacheSeg: 600 })
        for (const l of r.locations ?? []) perfis.push({ id: `${conta.name}/${l.name}`, nome: [l.title, l.storefrontAddress?.locality].filter(Boolean).join(' · ') || l.name })
        pagina = r.nextPageToken
      } while (pagina)
    }
    return [...new Map(perfis.map((p) => [p.id.split('/locations/')[1], p])).values()].sort((a, b) => a.nome.localeCompare(b.nome))
  })
}

/** Números do perfil entre duas datas (AAAA-MM-DD). Cache de 1 hora para o histórico e sem cache para hoje. */
export function metricasDoNegocio(perfil: string, de: string, ate: string): Promise<MetricasNegocio | { erro: string }> {
  return comErro(async () => {
    const local = perfil.slice(perfil.indexOf('locations/'))
    const q = new URLSearchParams(intervaloNegocio(de, ate))
    const cacheSeg = cacheDoPeriodo({ de, ate }, 3600)
    const serie = await google<SerieBruta>(`https://businessprofileperformance.googleapis.com/v1/${local}:fetchMultiDailyMetricsTimeSeries?${q}`, { cacheSeg })
    const [avaliacoes, palavras] = await Promise.allSettled([avaliacoesDoNegocio(perfil, de, ate, cacheSeg), palavrasChaveDoNegocio(local, de, ate, cacheSeg)])
    const avisos = [
      ...(avaliacoes.status === 'rejected' ? ['O Google não liberou as avaliações detalhadas deste perfil.'] : []),
      ...(palavras.status === 'rejected' ? ['O Google não liberou os termos de busca deste perfil.'] : []),
    ]
    return {
      ...lerMetricasNegocio(serie),
      avaliacoes: avaliacoes.status === 'fulfilled' ? avaliacoes.value : null,
      palavrasChave: palavras.status === 'fulfilled' ? palavras.value : [],
      palavrasPeriodo: { de: de.slice(0, 7), ate: ate.slice(0, 7) },
      avisos,
    }
  })
}

async function avaliacoesDoNegocio(perfil: string, de: string, ate: string, cacheSeg: number | undefined) {
  const reviews: AvaliacaoBruta[] = []
  let pagina: string | undefined
  for (let i = 0; i < 50; i++) {
    const q = new URLSearchParams({ pageSize: '50', orderBy: 'updateTime desc', ...(pagina ? { pageToken: pagina } : {}) })
    const r = await google<{ reviews?: AvaliacaoBruta[]; nextPageToken?: string }>(`https://mybusiness.googleapis.com/v4/${perfil}/reviews?${q}`, { cacheSeg })
    reviews.push(...(r.reviews ?? []))
    pagina = r.nextPageToken
    if (!pagina) break
  }
  return lerAvaliacoesNegocio(reviews, de, ate)
}

async function palavrasChaveDoNegocio(local: string, de: string, ate: string, cacheSeg: number | undefined) {
  const [anoDe, mesDe] = de.split('-').map(Number)
  const [anoAte, mesAte] = ate.split('-').map(Number)
  const linhas: PalavraChaveBruta[] = []
  let pagina: string | undefined
  for (let i = 0; i < 5; i++) {
    const q = new URLSearchParams([
      ['monthlyRange.start_month.year', String(anoDe)], ['monthlyRange.start_month.month', String(mesDe)],
      ['monthlyRange.end_month.year', String(anoAte)], ['monthlyRange.end_month.month', String(mesAte)],
      ['pageSize', '100'], ...(pagina ? [['pageToken', pagina] as [string, string]] : []),
    ])
    const r = await google<{ searchKeywordsCounts?: PalavraChaveBruta[]; nextPageToken?: string }>(`https://businessprofileperformance.googleapis.com/v1/${local}/searchkeywords/impressions/monthly?${q}`, { cacheSeg })
    linhas.push(...(r.searchKeywordsCounts ?? []))
    pagina = r.nextPageToken
    if (!pagina) break
  }
  return lerPalavrasChaveNegocio(linhas)
}

/** Publica um post "Novidade" no perfil (texto + 1 foto). Erros saem como ErroGoogle. */
export async function publicarNoNegocio(perfil: string, texto: string, fotoUrl: string): Promise<{ id: string; link: string | null }> {
  const r = await google<{ name: string; searchUrl?: string }>(`https://mybusiness.googleapis.com/v4/${perfil}/localPosts`, {
    metodo: 'POST',
    corpo: { languageCode: 'pt-BR', topicType: 'STANDARD', summary: texto, media: [{ mediaFormat: 'PHOTO', sourceUrl: fotoUrl }] },
  })
  return { id: r.name, link: r.searchUrl ?? null }
}

// Controle das campanhas (pausar, ativar, orçamento). Sempre pela conta do cliente: o id da campanha só vale nela.
export type CampanhaControle = { id: string; nome: string; status: 'ENABLED' | 'PAUSED'; tipo: string; orcamento: { recurso: string; diario: number; compartilhado: boolean } | null; custo: number; conversoes: number; valor: number; cliques: number }

/** Campanhas (ativas e pausadas) com o orçamento diário e os números do período. Sem cache: é a tela de edição. */
export function estruturaGoogle(contaId: string, periodo: { de: string; ate: string }): Promise<CampanhaControle[] | { erro: string }> {
  return comErro(async () => {
    const url = `${ADS}/customers/${contaId}/googleAds:search`
    type Linha = { campaign: { id: string; name: string; status: 'ENABLED' | 'PAUSED'; advertisingChannelType?: string }; campaignBudget?: { resourceName: string; amountMicros?: string; explicitlyShared?: boolean }; metrics?: { costMicros?: string; conversions?: number; conversionsValue?: number; clicks?: string } }
    const [base, numeros] = await Promise.all([
      google<{ results?: Linha[] }>(url, { metodo: 'POST', cabecalhos: cabecalhosAds(), corpo: { query: "SELECT campaign.id, campaign.name, campaign.status, campaign.advertising_channel_type, campaign_budget.resource_name, campaign_budget.amount_micros, campaign_budget.explicitly_shared FROM campaign WHERE campaign.status IN ('ENABLED', 'PAUSED') LIMIT 200" } }),
      google<{ results?: Linha[] }>(url, { metodo: 'POST', cabecalhos: cabecalhosAds(), corpo: { query: `SELECT campaign.id, metrics.cost_micros, metrics.conversions, metrics.conversions_value, metrics.clicks FROM campaign WHERE campaign.status IN ('ENABLED', 'PAUSED') AND segments.date BETWEEN '${periodo.de}' AND '${periodo.ate}'` } }),
    ])
    const m = new Map((numeros.results ?? []).map((l) => [l.campaign.id, l.metrics]))
    return (base.results ?? []).map((l) => ({
      id: l.campaign.id,
      nome: l.campaign.name,
      status: l.campaign.status,
      tipo: l.campaign.advertisingChannelType ?? '',
      orcamento: l.campaignBudget?.resourceName ? { recurso: l.campaignBudget.resourceName, diario: Number(l.campaignBudget.amountMicros ?? 0) / 1e6, compartilhado: !!l.campaignBudget.explicitlyShared } : null,
      custo: Number(m.get(l.campaign.id)?.costMicros ?? 0) / 1e6,
      conversoes: Number(m.get(l.campaign.id)?.conversions ?? 0),
      valor: Number(m.get(l.campaign.id)?.conversionsValue ?? 0),
      cliques: Number(m.get(l.campaign.id)?.clicks ?? 0),
    }))
  })
}

/** Uma campanha da conta (confere que é dela); null se não existir. */
export async function campanhaGoogle(contaId: string, campanhaId: string): Promise<CampanhaControle | null> {
  if (!/^\d{1,20}$/.test(campanhaId)) return null
  const r = await estruturaGoogle(contaId, { de: '2020-01-01', ate: '2020-01-01' })
  if ('erro' in r) throw new ErroGoogle(r.erro)
  return r.find((c) => c.id === campanhaId) ?? null
}

export async function statusCampanhaGoogle(contaId: string, campanhaId: string, ativa: boolean): Promise<void> {
  await google(`${ADS}/customers/${contaId}/campaigns:mutate`, {
    metodo: 'POST', cabecalhos: cabecalhosAds(),
    corpo: { operations: [{ update: { resourceName: `customers/${contaId}/campaigns/${campanhaId}`, status: ativa ? 'ENABLED' : 'PAUSED' }, updateMask: 'status' }] },
  })
}

export async function orcamentoGoogle(contaId: string, recurso: string, reaisPorDia: number): Promise<void> {
  if (!recurso.startsWith(`customers/${contaId}/campaignBudgets/`)) throw new ErroGoogle('Orçamento de outra conta.')
  await google(`${ADS}/customers/${contaId}/campaignBudgets:mutate`, {
    metodo: 'POST', cabecalhos: cabecalhosAds(),
    corpo: { operations: [{ update: { resourceName: recurso, amountMicros: String(Math.round(reaisPorDia * 100) * 10_000) }, updateMask: 'amount_micros' }] },
  })
}

// Criação (pela IA, via MCP): busca de locais e de palavras e a campanha de Pesquisa, sempre PAUSADA.

export function buscarLocaisGoogle(busca: string): Promise<{ recurso: string; nome: string; tipo: string }[] | { erro: string }> {
  return comErro(async () => {
    type R = { geoTargetConstantSuggestions?: { geoTargetConstant: { resourceName: string; canonicalName?: string; name: string; targetType?: string } }[] }
    const r = await google<R>(`${ADS}/geoTargetConstants:suggest`, { metodo: 'POST', cabecalhos: cabecalhosAds(), corpo: { locale: 'pt', countryCode: 'BR', locationNames: { names: [busca] } } })
    return (r.geoTargetConstantSuggestions ?? []).slice(0, 15).map((s) => ({ recurso: s.geoTargetConstant.resourceName, nome: s.geoTargetConstant.canonicalName ?? s.geoTargetConstant.name, tipo: s.geoTargetConstant.targetType ?? '' }))
  })
}

export function ideiasDePalavras(contaId: string, o: { palavras: string[]; url?: string; locais: string[] }): Promise<{ texto: string; buscasMes: number; concorrencia: string; lanceMin: number | null; lanceMax: number | null }[] | { erro: string }> {
  return comErro(async () => {
    type R = { results?: { text: string; keywordIdeaMetrics?: { avgMonthlySearches?: string; competition?: string; lowTopOfPageBidMicros?: string; highTopOfPageBidMicros?: string } }[] }
    const semente = o.url ? (o.palavras.length ? { keywordAndUrlSeed: { keywords: o.palavras, url: o.url } } : { urlSeed: { url: o.url } }) : { keywordSeed: { keywords: o.palavras } }
    const r = await google<R>(`${ADS}/customers/${contaId}:generateKeywordIdeas`, {
      metodo: 'POST', cabecalhos: cabecalhosAds(),
      corpo: { language: 'languageConstants/1014', geoTargetConstants: o.locais.length ? o.locais : ['geoTargetConstants/2076'], keywordPlanNetwork: 'GOOGLE_SEARCH', pageSize: 50, ...semente },
    })
    const micros = (v?: string) => (v ? Number(v) / 1e6 : null)
    return (r.results ?? []).map((x) => ({ texto: x.text, buscasMes: Number(x.keywordIdeaMetrics?.avgMonthlySearches ?? 0), concorrencia: x.keywordIdeaMetrics?.competition ?? '', lanceMin: micros(x.keywordIdeaMetrics?.lowTopOfPageBidMicros), lanceMax: micros(x.keywordIdeaMetrics?.highTopOfPageBidMicros) })).sort((a, b) => b.buscasMes - a.buscasMes)
  })
}

/** Executa as operações numa transação só (se uma falhar, nada é criado). Devolve o id da campanha criada. */
export async function mutarGoogle(contaId: string, operacoes: unknown[]): Promise<string> {
  type R = { mutateOperationResponses?: { campaignResult?: { resourceName: string } }[] }
  const r = await google<R>(`${ADS}/customers/${contaId}/googleAds:mutate`, { metodo: 'POST', cabecalhos: cabecalhosAds(), corpo: { mutateOperations: operacoes } })
  const camp = r.mutateOperationResponses?.find((x) => x.campaignResult)?.campaignResult?.resourceName
  return camp?.split('/').pop() ?? ''
}
