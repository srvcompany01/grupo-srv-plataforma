import { CircleCheck, LayoutDashboard, MessageCircle, Radar, Star, TriangleAlert, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { Suspense, type ReactNode } from 'react'
import { GaleriaAnuncios } from '@/componentes/anuncios/GaleriaAnuncios'
import { GoogleAds } from '@/componentes/anuncios/GoogleAds'
import { GoogleNegocio } from '@/componentes/anuncios/GoogleNegocio'
import { MapaGrade } from '@/componentes/gmn/MapaGrade'
import { CartaoLugar, ItensSaude, Placar, tomNota } from '@/componentes/gmn/PerfilGmn'
import { BlocoAnalise, Numeros } from '@/componentes/insights/BlocoAnalise'
import { EmBreve } from '@/componentes/insights/EmBreve'
import { GraficoDiario } from '@/componentes/insights/GraficoDiario'
import { InstagramInsights } from '@/componentes/insights/InstagramInsights'
import { SeloTom } from '@/componentes/insights/tom'
import { Modulo } from '@/componentes/Modulo'
import { NomeCliente } from '@/componentes/NomeCliente'
import { Cartao, Secao, Tabela } from '@/componentes/ui/blocos'
import { analisarSaude } from '@/dominio/gmn'
import { avisosGoogle, totaisCampanhas } from '@/dominio/google'
import { dataDeHoje } from '@/dominio/filtros'
import { analisarOrganico, analisarPago, engajamentoOrganico, tomCtrMeta } from '@/dominio/insights'
import { consultaPeriodo, diasDoPeriodo, rotuloPeriodo, type PeriodoAnuncios } from '@/dominio/periodo-anuncios'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import type { Cliente } from '@/servicos/clientes-plataforma'
import { campanhasGoogle, pagoPorDiaGoogle, situacaoGoogle } from '@/servicos/google-agencia'
import { instagramDoCliente } from '@/servicos/insights-instagram'
import { metaPorDiaPorTipo, resumoMetaPorTipo, seguidoresPagosNoPeriodo } from '@/servicos/meta-anuncios'
import * as places from '@/servicos/places'
import { cliquesLinkBioNoPeriodo } from '@/servicos/performance'
import { FunilConversao, FunilOrganico } from '@/componentes/FunilConversao'
import { calcularRelatorio } from '@/servicos/relatorio-compartilhado'
import { dadosDoCliente } from '@/servicos/relatorio-cliente'
import { CartoesDeContatos } from './contatos'

export type Aba = 'resumo' | 'projecao' | 'meta' | 'google' | 'organico' | 'gmn' | 'evolucao' | 'lancamentos'

const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const reaisCurto = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 })
const n = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
const compacto = (v: number) => v.toLocaleString('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })
const pct = (v: number) => `${n(v)}%`

export const Aviso = ({ children }: { children: ReactNode }) => <p className="rounded-xl border border-line bg-surface px-4 py-8 text-center text-muted">{children}</p>
const Erro = ({ texto: t }: { texto: string }) => <p role="alert" className="rounded-xl bg-bad-bg px-3 py-2 text-bad">{t}</p>

/** Tabela comparando os clientes no canal. */
function TabelaClientes({ rotulo, cabecalho, linhas }: { rotulo: string; cabecalho: string[]; linhas: { c: Cliente; href: string; celulas: ReactNode[] }[] }) {
  return (
    <Tabela
      rotulo={rotulo} colunas={['Cliente', ...cabecalho.map((nome) => ({ nome, direita: true as const }))]}
      linhas={linhas.map((l) => ({ id: l.c.id, celulas: [<NomeCliente key="c" nome={l.c.nome} href={l.href} />, ...l.celulas] }))}
    />
  )
}

const hrefCliente = (aba: Aba, c: Cliente, periodo: PeriodoAnuncios) => `/performance?aba=${aba}&cliente=${c.id}${consultaPeriodo(periodo) ? `&${consultaPeriodo(periodo)}` : ''}`

// ───────────────────────────── Meta Ads ─────────────────────────────

export async function MetaTodos({ clientes, periodo }: { clientes: Cliente[]; periodo: PeriodoAnuncios }) {
  const comConta = clientes.filter((c) => c.metaContaId)
  const linhas = (await Promise.all(comConta.map(async (c) => ({ c, t: await resumoMetaPorTipo(c.metaContaId!, periodo) })))).sort((a, b) => ('erro' in b.t ? -1 : b.t.total.gasto) - ('erro' in a.t ? -1 : a.t.total.gasto))
  const ok = linhas.flatMap((l) => ('erro' in l.t ? [] : [l.t]))
  const gasto = ok.reduce((s, t) => s + t.total.gasto, 0)
  const captacao = ok.reduce((s, t) => ({ gasto: s.gasto + t.captacao.gasto, leads: s.leads + t.captacao.leads }), { gasto: 0, leads: 0 })
  const reconhecimento = ok.reduce((s, t) => ({ gasto: s.gasto + t.reconhecimento.gasto, cliques: s.cliques + t.reconhecimento.cliquesLink }), { gasto: 0, cliques: 0 })
  return (
    <Secao titulo="Meta Ads" descricao={`Todos os clientes, ${rotuloPeriodo(periodo)}`}>
        <Numeros itens={[
          { rotulo: 'Investido', valor: reais(gasto) },
          { rotulo: 'Captação', valor: reais(captacao.gasto), extra: `${n(captacao.leads)} leads` },
          { rotulo: 'CPL de captação', valor: captacao.leads ? reais(captacao.gasto / captacao.leads) : '—' },
          { rotulo: 'Reconhecimento', valor: reais(reconhecimento.gasto), extra: `${compacto(reconhecimento.cliques)} cliques no link` },
          { rotulo: 'Clientes com Meta', valor: String(comConta.length) },
        ]} />
        {linhas.length === 0 ? <Aviso>Nenhum cliente com conta de anúncios da Meta no cadastro.</Aviso> : (
          <TabelaClientes rotulo="Meta Ads por cliente" cabecalho={['Captação', 'Leads', 'CPL', 'Reconhecimento', 'Cliques', 'CPC']} linhas={linhas.map(({ c, t }) => ({
            c, href: hrefCliente('meta', c, periodo),
            celulas: 'erro' in t ? [<span key="e" className="text-perigo" title={t.erro}>erro</span>, '', '', '', '', ''] : [
              reais(t.captacao.gasto), n(t.captacao.leads), t.captacao.custoPorLead === null ? '—' : reais(t.captacao.custoPorLead), reais(t.reconhecimento.gasto), compacto(t.reconhecimento.cliquesLink), t.reconhecimento.custoPorClique === null ? '—' : reais(t.reconhecimento.custoPorClique),
            ],
          }))} />
        )}
    </Secao>
  )
}

export async function MetaCliente({ c, periodo }: { c: Cliente; periodo: PeriodoAnuncios }) {
  if (!c.metaContaId) return <Aviso>A <strong>{c.nome}</strong> não tem conta de anúncios da Meta no cadastro.</Aviso>
  const [d, t, porDia] = await Promise.all([dadosDoCliente(c, periodo, false, { organico: false }), resumoMetaPorTipo(c.metaContaId, periodo), metaPorDiaPorTipo(c.metaContaId, periodo)])
  const dias = diasDoPeriodo(periodo)
  const m = d.pago.meta
  const tot = 'erro' in t ? null : t
  const diaMap = 'erro' in porDia ? new Map() : porDia
  return (
    <>
      {'erro' in t && <Erro texto={t.erro} />}
      <Numeros itens={[
        { rotulo: 'Investido', valor: reais(tot?.total.gasto ?? m?.gasto ?? 0) },
        { rotulo: 'Captação', valor: reais(tot?.captacao.gasto ?? 0), extra: tot ? [tot.captacao.conversas ? `${n(tot.captacao.conversas)} conversas` : '', tot.captacao.formularios ? `${n(tot.captacao.formularios)} formulários` : '', tot.captacao.site ? `${n(tot.captacao.site)} do site` : ''].filter(Boolean).join(' · ') || `${n(tot.captacao.leads)} leads` : undefined },
        { rotulo: 'CPL de captação', valor: tot?.captacao.custoPorLead === null || !tot ? '—' : reais(tot.captacao.custoPorLead) },
        { rotulo: 'Reconhecimento', valor: reais(tot?.reconhecimento.gasto ?? 0), extra: tot ? `${compacto(tot.reconhecimento.visitasPerfil || tot.reconhecimento.cliquesLink)} ${tot.reconhecimento.visitasPerfil ? 'visitas ao perfil' : 'cliques no link'}` : undefined },
        tot?.reconhecimento.visitasPerfil
          ? { rotulo: 'Custo por visita ao perfil', valor: tot.reconhecimento.custoPorVisitaPerfil === null ? '—' : reais(tot.reconhecimento.custoPorVisitaPerfil), extra: `${compacto(tot.reconhecimento.visitasPerfil)} visitas` }
          : { rotulo: 'CPC de reconhecimento', valor: tot?.reconhecimento.custoPorClique === null || !tot ? '—' : reais(tot.reconhecimento.custoPorClique) },
        ...(tot?.total.seguidoresAnuncio ? [{ rotulo: 'Seguidores pelos anúncios', valor: n(tot.total.seguidoresAnuncio), extra: [tot.reconhecimento.custoPorSeguidor === null ? '' : `${reais(tot.reconhecimento.custoPorSeguidor)} por seguidor (campanhas de perfil)`, tot.reconhecimento.seguidoresAnuncio ? `${n(tot.reconhecimento.seguidoresAnuncio)} em campanhas de perfil` : '', tot.captacao.seguidoresAnuncio ? `${n(tot.captacao.seguidoresAnuncio)} em campanhas de captação` : '', tot.reconhecimento.taxaSeguidor === null ? '' : `${pct(tot.reconhecimento.taxaSeguidor)} das visitas ao perfil`].filter(Boolean).join(' · ') || undefined }] : []),
        { rotulo: 'CTR', valor: m ? pct(m.ctr) : '—', tom: m ? tomCtrMeta(m.ctr) : undefined },
      ]} />
      {tot && (
        <div className="grid gap-3 lg:grid-cols-2">
          <Cartao titulo="Funil de captação">
            <FunilConversao principal="lead" etapas={[
              { rotulo: 'Impressões', valor: tot.captacao.impressoes, extra: 'campanhas de captação' },
              { rotulo: 'Cliques', valor: tot.captacao.cliques, extra: 'todos os cliques' },
              { rotulo: 'Leads', valor: tot.captacao.leads, extra: 'conversas, formulários e site' },
            ]} />
          </Cartao>
          <Cartao titulo="Funil de reconhecimento">
            <FunilConversao principal="seguidor" etapas={[
              { rotulo: 'Impressões', valor: tot.reconhecimento.impressoes, extra: 'campanhas de perfil e tráfego' },
              { rotulo: 'Cliques no link', valor: tot.reconhecimento.cliquesLink },
              ...(tot.reconhecimento.visitasPerfil ? [{ rotulo: 'Visitas ao perfil', valor: tot.reconhecimento.visitasPerfil }] : []),
              { rotulo: 'Seguidores', valor: tot.reconhecimento.seguidoresAnuncio, extra: 'atribuídos aos anúncios' },
            ]} />
          </Cartao>
        </div>
      )}
      <Cartao titulo="Investimento diário por tipo de campanha"><GraficoDiario titulo="Investimento diário por tipo de campanha" semTitulo altura={200} dias={dias} series={[{ nome: 'Captação', valores: dias.map((x) => diaMap.get(x)?.captacao.gasto ?? 0) }, { nome: 'Reconhecimento', valores: dias.map((x) => diaMap.get(x)?.reconhecimento.gasto ?? 0) }]} formato={reaisCurto} /></Cartao>
      <BlocoAnalise analise={analisarPago({ meta: m, google: null })} />
      <GaleriaAnuncios contaId={c.metaContaId} periodo={periodo} mostrarGasto seletor={null} />
    </>
  )
}

// ───────────────────────────── Google Ads ─────────────────────────────

export async function GoogleTodos({ clientes, periodo }: { clientes: Cliente[]; periodo: PeriodoAnuncios }) {
  const g = await situacaoGoogle()
  if (!g.conectado) return <Aviso>A conta Google da agência não está conectada (aba Anúncios).</Aviso>
  const comConta = clientes.filter((c) => c.googleAdsId)
  const linhas = await Promise.all(comConta.map(async (c) => ({ c, r: await campanhasGoogle(c.googleAdsId!, periodo) })))
  const ok = linhas.flatMap((l) => ('erro' in l.r ? [] : [totaisCampanhas(l.r.campanhas)]))
  const custo = ok.reduce((s, t) => s + t.custo, 0)
  const conv = ok.reduce((s, t) => s + t.conversoes, 0)
  return (
    <Secao titulo="Google Ads" descricao={`Todos os clientes, ${rotuloPeriodo(periodo)}`}>
        <Numeros itens={[
          { rotulo: 'Investido', valor: reais(custo) },
          { rotulo: 'Conversões', valor: n(conv) },
          { rotulo: 'Custo por conversão', valor: conv ? reais(custo / conv) : '—' },
          { rotulo: 'Clientes com Google Ads', valor: String(comConta.length) },
        ]} />
        {linhas.length === 0 ? <Aviso>Nenhum cliente com conta do Google Ads no cadastro.</Aviso> : (
          <TabelaClientes rotulo="Google Ads por cliente" cabecalho={['Investido', 'Cliques', 'CTR', 'Conversões', 'Custo por conversão']} linhas={linhas.map(({ c, r }) => {
            if ('erro' in r) return { c, href: hrefCliente('google', c, periodo), celulas: [<span key="e" className="text-perigo" title={r.erro}>erro</span>, '', '', '', ''] }
            const t = totaisCampanhas(r.campanhas)
            return { c, href: hrefCliente('google', c, periodo), celulas: [reais(t.custo), compacto(t.cliques), t.impressoes ? pct((t.cliques / t.impressoes) * 100) : '—', <span key="v" className={t.conversoes > 0 ? 'font-semibold text-sucesso-forte' : t.custo > 0 ? 'font-semibold text-perigo-forte' : ''}>{n(t.conversoes)}</span>, t.conversoes ? reais(t.custo / t.conversoes) : '—'] }
          })} />
        )}
    </Secao>
  )
}

export async function GoogleCliente({ c, periodo }: { c: Cliente; periodo: PeriodoAnuncios }) {
  if (!c.googleAdsId) return <Aviso>A <strong>{c.nome}</strong> não tem conta do Google Ads no cadastro.</Aviso>
  const g = await situacaoGoogle()
  if (!g.conectado) return <Aviso>A conta Google da agência não está conectada (aba Anúncios).</Aviso>
  const [d, porDia, r] = await Promise.all([dadosDoCliente(c, periodo, true, { organico: false }), pagoPorDiaGoogle(c.googleAdsId, periodo), campanhasGoogle(c.googleAdsId, periodo)])
  const dias = diasDoPeriodo(periodo)
  const diaMap = new Map(('erro' in porDia ? [] : porDia).map((x) => [x.dia, x.gasto]))
  const avisos = 'erro' in r ? [] : avisosGoogle(totaisCampanhas(r.campanhas))
  return (
    <>
      {avisos.map((a) => <p key={a} className="rounded-xl bg-warn-bg px-3 py-2 text-warn">{a}</p>)}
      <div className="grid gap-3 lg:grid-cols-2">
        <Cartao titulo="Investimento por dia"><GraficoDiario titulo="Investimento por dia" semTitulo altura={200} dias={dias} series={[{ nome: 'Investido', valores: dias.map((x) => diaMap.get(x) ?? 0) }]} formato={reaisCurto} tipo="barras" /></Cartao>
      {!('erro' in r) && (() => {
        const t = totaisCampanhas(r.campanhas)
        return <Cartao titulo="Funil do Google Ads"><FunilConversao principal="conversão" etapas={[{ rotulo: 'Impressões', valor: t.impressoes, extra: 'anúncios exibidos' }, { rotulo: 'Cliques', valor: t.cliques, extra: 'entraram no site' }, { rotulo: 'Conversões', valor: t.conversoes, extra: 'ligações, formulários, WhatsApp' }]} /></Cartao>
      })()}
      </div>
      <BlocoAnalise analise={analisarPago({ meta: null, google: d.pago.google })} />
      <GoogleAds contaId={c.googleAdsId} periodo={periodo} seletor={null} />
    </>
  )
}

// ───────────────────────────── Orgânico ─────────────────────────────

const OUTRAS_REDES = ['TikTok', 'YouTube', 'Facebook (Página)', 'LinkedIn']

export async function OrganicoTodos({ clientes, periodo }: { clientes: Cliente[]; periodo: PeriodoAnuncios }) {
  const comPagina = clientes.filter((c) => c.metaPaginaId)
  const sb = await criarClienteServidor()
  const linhas = (await Promise.all(comPagina.map(async (c) => ({ c, ig: await instagramDoCliente(c.metaPaginaId!, periodo, false), bio: await cliquesLinkBioNoPeriodo(sb, c.id, periodo.de, periodo.ate) })))).sort((a, b) => ('erro' in b.ig ? -1 : b.ig.posts.length) - ('erro' in a.ig ? -1 : a.ig.posts.length))
  return (
    <>
      <Secao titulo="Instagram" descricao={`Todos os clientes, ${rotuloPeriodo(periodo)}, somente publicações orgânicas`}>
        {linhas.length === 0 ? <Aviso>Nenhum cliente com a Página do Facebook (Instagram) no cadastro.</Aviso> : (
          <TabelaClientes rotulo="Instagram por cliente" cabecalho={['Seguidores', 'Novos', 'Posts orgânicos', 'Cliques no link da bio']} linhas={linhas.map(({ c, ig, bio }) => ({
            c, href: hrefCliente('organico', c, periodo),
            celulas: 'erro' in ig ? [<span key="e" className="text-perigo" title={ig.erro}>erro</span>, '', '', ''] : [
              compacto(ig.seguidores), <span key="n" className={ig.novosSeguidores > 0 ? 'font-semibold text-sucesso-forte' : ig.novosSeguidores < 0 ? 'font-semibold text-perigo-forte' : ''}>{ig.novosSeguidores > 0 ? '+' : ''}{n(ig.novosSeguidores)}</span>, String(ig.posts.length), bio === null ? '—' : n(bio),
            ],
          }))} />
        )}
      </Secao>
      <EmBreve itens={OUTRAS_REDES} />
    </>
  )
}

export async function OrganicoCliente({ c, periodo }: { c: Cliente; periodo: PeriodoAnuncios }) {
  if (!c.metaPaginaId) return <><Aviso>A <strong>{c.nome}</strong> não tem a Página do Facebook (Instagram) no cadastro.</Aviso><EmBreve itens={OUTRAS_REDES} /></>
  const [ig, cliquesLinkBio, seguidoresPagos] = await Promise.all([instagramDoCliente(c.metaPaginaId, periodo, true), criarClienteServidor().then((sb) => cliquesLinkBioNoPeriodo(sb, c.id, periodo.de, periodo.ate)), seguidoresPagosNoPeriodo(c.metaContaId, periodo)])
  const dias = diasDoPeriodo(periodo)
  return (
    <>
      {'erro' in ig ? <Erro texto={ig.erro} /> : (
        <>
          <Secao titulo={`Instagram @${ig.usuario}`} descricao={rotuloPeriodo(periodo)}>
            <InstagramInsights ig={ig} dias={dias} cliquesLinkBio={cliquesLinkBio} seguidoresPagos={seguidoresPagos} />
            <Cartao titulo="Funil do orgânico"><FunilOrganico ig={ig} cliquesLinkBio={cliquesLinkBio} /></Cartao>
            <p className="text-xs text-faint">Engajamento orgânico nos posts: {engajamentoOrganico(ig) === null ? '—' : pct(engajamentoOrganico(ig)!)}. Os totais da conta que incluem anúncios não entram nesta aba.</p>
          </Secao>
          <BlocoAnalise analise={analisarOrganico(ig, dias.length)} />
        </>
      )}
      <EmBreve itens={OUTRAS_REDES} />
    </>
  )
}

// ───────────────────────────── Google Meu Negócio ─────────────────────────────

export async function GmnTodos({ clientes }: { clientes: Cliente[] }) {
  if (!places.placesConfigurado()) return <Aviso>Falta a chave da Places API (GOOGLE_PLACES_API_KEY).</Aviso>
  const sb = await criarClienteServidor()
  const hoje = dataDeHoje(new Date())
  const ligados = clientes.filter((c) => c.googlePlaceId)
  const linhas = await Promise.all(ligados.map(async (c) => {
    try {
      const [d, ultima] = await Promise.all([places.detalhesDoLugar(sb, c.googlePlaceId!), places.varreduras(sb, c.id, 1).then((v) => v[0])])
      return { c, d, saude: analisarSaude(d.perfil, hoje).nota, ultima }
    } catch (e) {
      return { c, erro: e instanceof Error ? e.message : 'erro' }
    }
  }))
  return (
    <Secao titulo="Google Meu Negócio" descricao="Todos os clientes: nota, avaliações, saúde do perfil e a última varredura do geogrid">
      {linhas.length === 0 ? <Aviso>Nenhum cliente com o perfil do Google ligado. Ligue na aba GMN.</Aviso> : (
        <TabelaClientes rotulo="Google Meu Negócio por cliente" cabecalho={['Nota', 'Avaliações', 'Saúde', 'Top 3 no Maps']} linhas={linhas.map((l) => ({
          c: l.c, href: `/performance?aba=gmn&cliente=${l.c.id}`,
          celulas: 'erro' in l ? [<span key="e" className="text-perigo" title={l.erro}>erro</span>, '', '', ''] : [
            l.d.nota === null ? '—' : `★ ${n(l.d.nota)}`, n(l.d.avaliacoes), <SeloTom key="s" tom={tomNota(l.saude)} rotulo={`${l.saude}/100`} />, l.ultima ? `${n(l.ultima.metricas.top3)}% ("${l.ultima.palavra}")` : '—',
          ],
        }))} />
      )}
    </Secao>
  )
}

export async function GmnCliente({ c, periodo }: { c: Cliente; periodo: PeriodoAnuncios }) {
  const metricas = (
    <Suspense fallback={null}>
      <GoogleNegocio clienteId={c.id} perfil={c.googlePerfil} perfilNome={c.googlePerfilNome} periodo={periodo} seletor={null} podeGerir={false} />
    </Suspense>
  )
  if (!c.googlePlaceId) return <><Aviso>Ligue o perfil do Google da <strong>{c.nome}</strong> na aba <Link href={`/gmn?cliente=${c.id}`} className="hover:underline font-medium text-cliente">GMN</Link> para ver a saúde e o geogrid.</Aviso>{metricas}</>
  const sb = await criarClienteServidor()
  let s
  try {
    s = await places.saudeDoCliente(sb, c.googlePlaceId, dataDeHoje(new Date()), c.id)
  } catch (e) {
    return <Erro texto={e instanceof Error ? e.message : 'Não foi possível falar com o Google.'} />
  }
  const ultima = (await places.varreduras(sb, c.id, 1))[0]
  return (
    <>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Modulo icone={Star} titulo="Saúde do perfil no Google" descricao={<><NomeCliente nome={c.nome} href={`/gmn?cliente=${c.id}`} /> · dados públicos do Google</>}>
          <div className="space-y-4">
            <Placar nota={s.nota} itens={s.itens} />
            <ItensSaude itens={s.itens} />
          </div>
        </Modulo>
        <CartaoLugar d={s.detalhes} />
      </div>
      <Modulo icone={Radar} titulo="Posição no Google Maps" descricao={ultima ? `Última varredura: "${ultima.palavra}" · top 3 em ${n(ultima.metricas.top3)}% dos pontos · posição média ${n(ultima.metricas.posicaoMediaTotal)}º` : 'Sem varredura ainda'}>
        {ultima ? <div className="max-w-xl"><MapaGrade centro={ultima.centro} pontos={ultima.pontos} rotulo={`Mapa de posições para ${ultima.palavra}`} /></div> : <p className="text-rotulo text-texto-3">Rode um geogrid na aba <Link href={`/gmn?cliente=${c.id}&aba=geogrid`} className="hover:underline font-medium text-cliente">GMN</Link>.</p>}
      </Modulo>
      <Modulo icone={MessageCircle} titulo="Avaliações em destaque" descricao="As que o Google mostra primeiro">
        {s.detalhes.avaliacoesRecentes.length === 0 ? <p className="text-rotulo text-texto-3">Sem avaliações visíveis.</p> : (
          <ul className="space-y-2">
            {s.detalhes.avaliacoesRecentes.map((a, i) => (
              <li key={i} className="rounded-lg border border-borda px-3 py-2 text-rotulo">
                <p className="flex items-center gap-2"><strong>{a.autor || 'Cliente'}</strong><span className="text-[#e08a00]">{'★'.repeat(a.nota ?? 0)}</span><span className="text-legenda text-texto-3">{a.quando}</span></p>
                {a.texto && <p className="mt-0.5 line-clamp-3 text-texto-2">{a.texto}</p>}
              </li>
            ))}
          </ul>
        )}
      </Modulo>
      {metricas}
    </>
  )
}

// ───────────────────────────── Panorama ─────────────────────────────

/** Sem cliente escolhido: a lista para abrir o panorama de um deles (cada canal já tem a comparação entre clientes). */
export function PanoramaEscolha({ clientes, periodo }: { clientes: Cliente[]; periodo: PeriodoAnuncios }) {
  return (
    <Modulo icone={LayoutDashboard} titulo="Panorama por cliente" descricao="Escolha um cliente para ver todos os canais juntos: Meta Ads, Google Ads, orgânico, Google Meu Negócio e link da bio">
      {clientes.length === 0 ? <Aviso>Nenhum cliente ativo.</Aviso> : (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {clientes.map((c) => (
            <li key={c.id}>
              <Link href={hrefCliente('resumo', c, periodo)} className="botao justify-between">
                <NomeCliente nome={c.nome} />
                <span className="flex shrink-0 gap-1 text-micro text-texto-3">{c.metaContaId && 'Meta'}{c.googleAdsId && ' · Google'}{c.metaPaginaId && ' · IG'}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Modulo>
  )
}

type LinhaCanal = [rotulo: string, valor: ReactNode]

function CartaoCanal({ titulo, href, linhas, vazio }: { titulo: string; href: string; linhas: LinhaCanal[]; vazio?: string }) {
  return (
    <Cartao titulo={titulo} acao={<Link href={href} className="text-xs text-link hover:underline">Ver detalhes</Link>}>
      {vazio ? <p className="py-3 text-muted">{vazio}</p> : (
        <dl>
          {linhas.map(([r, v]) => <div key={r} className="flex min-h-8 items-center justify-between gap-3 border-b border-line py-1 last:border-0"><dt className="min-w-0 truncate text-muted">{r}</dt><dd className="shrink-0 text-right font-medium tabular-nums">{v}</dd></div>)}
        </dl>
      )}
    </Cartao>
  )
}

/** Panorama de um cliente: os mesmos números do relatório que vai para ele, todos os canais numa tela. */
export async function PanoramaCliente({ c, periodo }: { c: Cliente; periodo: PeriodoAnuncios }) {
  const [{ dados: d, avisos }, conexao] = await Promise.all([calcularRelatorio(await criarClienteServidor(), c, periodo, { mostrarInvestimento: true }), situacaoGoogle()])
  const meta = d.anuncios?.meta ?? null
  const google = d.anuncios?.google ?? null
  const ig = d.instagram
  const investido = (meta?.investido ?? 0) + (google?.investido ?? 0)
  const h = (aba: Aba) => hrefCliente(aba, c, periodo)
  const semMeta = !c.metaContaId ? 'Sem conta de anúncios do Meta no cadastro.' : !meta ? 'Sem dados da Meta neste período.' : undefined
  const semGoogle = !c.googleAdsId ? 'Sem conta do Google Ads no cadastro.' : !google ? 'Sem dados do Google Ads neste período (ou o Google não está conectado).' : undefined
  const semIg = !c.metaPaginaId ? 'Sem a Página do Facebook (Instagram) no cadastro.' : !ig ? 'O Instagram não respondeu neste período.' : undefined
  const semGmn = !c.googlePlaceId ? 'Perfil do Google ainda não ligado (aba GMN).' : !d.gmn ? 'Sem dados do Google neste período.' : undefined
  const geo = d.gmn?.geogrid
  return (
    <>
      <Numeros itens={[
        { rotulo: 'Investido (Meta + Google)', valor: reais(investido), extra: [meta?.investido ? `Meta ${reais(meta.investido)}` : '', google?.investido ? `Google ${reais(google.investido)}` : ''].filter(Boolean).join(' · ') || undefined },
        { rotulo: 'Leads Meta (captação)', valor: meta ? n(meta.captacao?.leads ?? meta.leads) : '—', extra: meta?.captacao?.custoPorLead != null ? `CPL ${reais(meta.captacao.custoPorLead)}` : undefined },
        { rotulo: 'Conversões Google', valor: google ? n(google.leads) : '—', extra: google?.custoPorLead != null ? `${reais(google.custoPorLead)} por conversão` : undefined },
        { rotulo: 'Seguidores ganhos', valor: ig?.seguidoresGanhos !== undefined ? n(ig.seguidoresGanhos) : '—', extra: ig?.seguidoresGanhos === undefined ? undefined : [ig.seguidoresPagos != null ? `${n(ig.seguidoresPagos)} anúncios` : '', ig.seguidoresOrganicos != null ? `${n(ig.seguidoresOrganicos)} orgânicos` : '', `${n(ig.seguidoresPerdidos ?? 0)} saíram`].filter(Boolean).join(' · ') },
        { rotulo: 'Leads orgânicos', valor: d.bio?.leadsOrganicos != null ? n(d.bio.leadsOrganicos) : '—', extra: d.bio ? `${n(d.bio.cliques ?? d.bio.visitas ?? 0)} cliques no link da bio · ${n(d.bio.visualizacoes ?? 0)} visualizações` : 'sem cliques ou sem página da bio' },
        { rotulo: 'Nota no Google', valor: d.gmn?.nota != null ? `★ ${n(d.gmn.nota)}` : '—', extra: d.gmn ? `${n(d.gmn.avaliacoes)} avaliações` : undefined },
      ]} />
      <CartoesDeContatos
        clientes={[c]} de={periodo.de} ate={periodo.ate} hoje={dataDeHoje(new Date())} googleConectado={conexao.conectado}
        origens={[
          { rotulo: 'Meta Ads', valor: meta?.captacao?.leads ?? meta?.leads ?? 0 }, { rotulo: 'Google Ads', valor: Math.round(google?.leads ?? 0) },
          { rotulo: 'Orgânico (link da bio)', valor: d.bio?.leadsOrganicos ?? 0 }, ...(d.meuNegocio ? [{ rotulo: 'Google Meu Negócio', valor: d.meuNegocio.ligacoes, nota: 'ligações' }] : []),
        ]}
      />

      <div className="grid gap-3 lg:grid-cols-2">
        <CartaoCanal titulo="Meta Ads" href={h('meta')} vazio={semMeta} linhas={meta ? [
          ['Investido', meta.investido === null ? '—' : reais(meta.investido)],
          ['Leads (captação)', `${n(meta.captacao?.leads ?? meta.leads)}${meta.captacao?.custoPorLead != null ? ` · CPL ${reais(meta.captacao.custoPorLead)}` : ''}`],
          ...(meta.reconhecimento ? [
            ['Reconhecimento / tráfego', meta.reconhecimento.investido === null ? '—' : reais(meta.reconhecimento.investido)] as LinhaCanal,
            ['Visitas ao perfil', `${n(meta.reconhecimento.visitasPerfil)}${meta.reconhecimento.custoPorVisitaPerfil != null ? ` · ${reais(meta.reconhecimento.custoPorVisitaPerfil)} cada` : ''}`] as LinhaCanal,
          ] : []),
          ['Seguidores pelos anúncios', `${n(meta.seguidoresAnuncio ?? 0)}${meta.reconhecimento?.custoPorSeguidor != null ? ` · ${reais(meta.reconhecimento.custoPorSeguidor)} cada (perfil)` : ''}`],
        ] : []} />
        <CartaoCanal titulo="Google Ads" href={h('google')} vazio={semGoogle} linhas={google ? [
          ['Investido', google.investido === null ? '—' : reais(google.investido)],
          ['Conversões', n(google.leads)],
          ['Custo por conversão', google.custoPorLead === null ? '—' : reais(google.custoPorLead)],
          ['Cliques · impressões', `${n(google.cliques)} · ${compacto(google.impressoes)}`],
        ] : []} />
        <CartaoCanal titulo="Orgânico (Instagram)" href={h('organico')} vazio={semIg} linhas={ig ? [
          ['Seguidores', n(ig.seguidores)],
          ...(ig.seguidoresGanhos !== undefined ? [
            ['Seguidores ganhos', n(ig.seguidoresGanhos)] as LinhaCanal,
            ['↳ Pelos anúncios', ig.seguidoresPagos != null ? n(ig.seguidoresPagos) : '—'] as LinhaCanal,
            ['↳ Orgânicos', ig.seguidoresOrganicos != null ? n(ig.seguidoresOrganicos) : '—'] as LinhaCanal,
            ['Deixaram de seguir', n(ig.seguidoresPerdidos ?? 0)] as LinhaCanal,
          ] : []),
          ['Saldo do período', `${ig.novosSeguidores >= 0 ? '+' : ''}${n(ig.novosSeguidores)}`],
          ['Alcance dos posts', n(ig.alcancePosts ?? ig.alcance)],
          ['Posts · interações', `${n(ig.posts)} · ${n(ig.interacoes)}${ig.engajamentoPosts !== null ? ` (${pct(ig.engajamentoPosts)})` : ''}`],
          ['Cliques no link da bio', ig.cliquesLinkBio == null ? 'não medido' : n(ig.cliquesLinkBio)],
        ] : []} />
        <CartaoCanal titulo="Google Meu Negócio" href={h('gmn')} vazio={semGmn} linhas={d.gmn ? [
          ['Nota · avaliações', `${d.gmn.nota != null ? `★ ${n(d.gmn.nota)}` : '—'} · ${n(d.gmn.avaliacoes)}`],
          ['Saúde do perfil', `${d.gmn.saude}/100`],
          ...(geo ? [['Geogrid', `top 3 em ${pct(geo.metricas.top3)}${geo.primeiro !== undefined ? ` · 1º em ${pct(geo.primeiro)}` : ''}`] as LinhaCanal] : []),
          ...(d.meuNegocio ? [
            ['Visualizações do perfil', n(d.meuNegocio.visualizacoes)] as LinhaCanal,
            ['Ligações · rotas · site', `${n(d.meuNegocio.ligacoes)} · ${n(d.meuNegocio.rotas)} · ${n(d.meuNegocio.site)}`] as LinhaCanal,
            ...(d.meuNegocio.avaliacoes ? [['Avaliações novas', n(d.meuNegocio.avaliacoes.novas)] as LinhaCanal] : []),
          ] : []),
        ] : []} />
        <CartaoCanal titulo="Biolytics · link da bio" href={`/biolytics?aba=bio&cliente=${c.id}${consultaPeriodo(periodo) ? `&${consultaPeriodo(periodo)}` : ''}`} vazio={d.bio ? undefined : 'Sem cliques na página da bio neste período (ou a página ainda não foi criada).'} linhas={d.bio ? [
          ['Cliques no link da bio', n(d.bio.cliques ?? d.bio.visitas ?? 0)],
          ['Visualizações da página', d.bio.visualizacoes != null ? n(d.bio.visualizacoes) : '—'],
          ['Leads orgânicos', d.bio.leadsOrganicos != null ? n(d.bio.leadsOrganicos) : '—'],
          ['Toques nos botões', `${n(d.bio.toques)}${d.bio.visualizacoes ? ` · ${n(d.bio.toques / d.bio.visualizacoes)} por visualização` : ''}`],
          ...(d.bio.botoes[0] ? [['Botão mais tocado', `${d.bio.botoes[0].rotulo} (${n(d.bio.botoes[0].toques)})`] as LinhaCanal] : []),
        ] : []} />
        <CartaoCanal titulo="Campanhas do período" href={h('meta')} vazio={d.campanhas?.length ? undefined : 'Nenhuma campanha gastou neste período.'} linhas={(d.campanhas ?? []).slice(0, 6).map((x): LinhaCanal => [`${x.plataforma === 'meta' ? 'Meta' : 'Google'} · ${x.nome}`.slice(0, 48), `${x.gasto === null ? '' : `${reais(x.gasto)} · `}${n(x.resultado)} ${x.rotuloResultado}${x.custoPorResultado != null ? ` · ${reais(x.custoPorResultado)}` : ''}`])} />
      </div>

      {(d.destaques.length > 0 || avisos.length > 0) && (
        <div className="grid gap-3 lg:grid-cols-2">
          {d.destaques.length > 0 && <CartaoFrases titulo="Destaques do período" icone={CircleCheck} cor="text-ok" frases={d.destaques} />}
          {avisos.length > 0 && <CartaoFrases titulo="Pontos de atenção" acao={<span className="text-xs text-faint">Só para a equipe</span>} icone={TriangleAlert} cor="text-warn" frases={avisos} />}
        </div>
      )}
    </>
  )
}

function CartaoFrases({ titulo, acao, icone: Icone, cor, frases }: { titulo: string; acao?: ReactNode; icone: LucideIcon; cor: string; frases: string[] }) {
  return (
    <Cartao titulo={titulo} acao={acao}>
      <ul className="flex flex-col gap-2">{frases.map((t) => <li key={t} className="flex gap-2"><Icone size={15} aria-hidden="true" className={`mt-0.5 shrink-0 ${cor}`} />{t}</li>)}</ul>
    </Cartao>
  )
}
