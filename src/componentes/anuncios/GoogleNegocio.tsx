import { MapPin } from 'lucide-react'
import type { ReactNode } from 'react'
import { Modulo } from '@/componentes/Modulo'
import { Cartao, Secao } from '@/componentes/ui/blocos'
import { Numeros } from '@/componentes/insights/BlocoAnalise'
import { GraficoDiario } from '@/componentes/insights/GraficoDiario'
import { rotuloPeriodo, type PeriodoAnuncios } from '@/dominio/periodo-anuncios'
import { metricasDoNegocio } from '@/servicos/google-agencia'
import { VincularPerfilGoogle } from './VincularPerfilGoogle'

const numero = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })

/** Google Meu Negócio do cliente: descoberta, ações, avaliações e termos usados para encontrar o perfil. */
export async function GoogleNegocio({ clienteId, perfil, perfilNome, periodo, seletor, podeGerir }: { clienteId: string; perfil: string | null; perfilNome: string | null; periodo: PeriodoAnuncios; seletor: ReactNode; podeGerir: boolean }) {
  if (!perfil) {
    if (!podeGerir) return null
    return (
      <Modulo icone={MapPin} titulo="Google Meu Negócio" descricao="Ligue o perfil do cliente para ver as métricas e publicar posts no Google">
        <VincularPerfilGoogle clienteId={clienteId} ligado={false} />
      </Modulo>
    )
  }
  const r = await metricasDoNegocio(perfil, periodo.de, periodo.ate)
  return (
    <Secao titulo="Google Meu Negócio" descricao={`${perfilNome ?? 'Perfil'} · ${rotuloPeriodo(periodo)}`} acoes={seletor}>
      <div className="@container space-y-3">
        {'erro' in r ? (
          <p className="rounded-lg border border-transparent bg-bad-bg px-3 py-2 text-bad">{r.erro}</p>
        ) : (
          <>
            <Numeros
              itens={[
                { rotulo: 'Visualizações', valor: numero.format(r.visualizacoes), extra: `${numero.format(r.buscas)} na busca · ${numero.format(r.mapas)} no Maps` },
                { rotulo: 'Ligações', valor: numero.format(r.ligacoes) },
                { rotulo: 'Cliques no site', valor: numero.format(r.site) },
                { rotulo: 'Pedidos de rota', valor: numero.format(r.rotas) },
                { rotulo: 'Mensagens', valor: numero.format(r.mensagens) },
                { rotulo: 'Ações no total', valor: numero.format(r.ligacoes + r.site + r.rotas + r.mensagens + r.reservas + r.pedidosComida + r.cliquesCardapio) },
              ]}
            />
            {r.porDia.length > 1 && (
              <Cartao titulo="Visualizações por dia"><GraficoDiario titulo="Visualizações por dia" semTitulo dias={r.porDia.map((d) => d.dia)} series={[{ nome: 'Visualizações', valores: r.porDia.map((d) => d.visualizacoes) }, { nome: 'Ações', valores: r.porDia.map((d) => d.acoes) }]} formato={(n) => numero.format(n)} /></Cartao>
            )}
            {r.avaliacoes && (
              <div className="rounded-xl border border-line bg-surface p-3">
                <p className="text-xs font-semibold text-muted">Avaliações no período</p>
                <p className="text-lg font-semibold tabular-nums">{numero.format(r.avaliacoes.novas)} novas</p>
                <p className="text-xs text-faint">{r.avaliacoes.notaMedia === null ? 'Sem nota no período' : `Média ★ ${r.avaliacoes.notaMedia.toLocaleString('pt-BR')}`} · {numero.format(r.avaliacoes.respondidas)} respondidas · {numero.format(r.avaliacoes.semResposta)} sem resposta</p>
              </div>
            )}
            {r.palavrasChave?.length ? (
              <div className="rounded-xl border border-line bg-surface p-3">
                <p className="text-xs font-semibold text-muted">Termos que levaram ao perfil</p>
                <p className="text-xs text-faint">Dados mensais de {r.palavrasPeriodo?.de} a {r.palavrasPeriodo?.ate}</p>
                <ol className="mt-2 grid gap-x-5 gap-y-1 sm:grid-cols-2">
                  {r.palavrasChave.map((p) => <li key={p.termo} className="flex justify-between gap-3"><span className="truncate text-muted">{p.termo}</span><strong className="tabular-nums">{p.abaixoDe ? '< ' : ''}{numero.format(p.visualizacoes)}</strong></li>)}
                </ol>
              </div>
            ) : null}
            {[r.reservas ? `${numero.format(r.reservas)} reservas` : '', r.pedidosComida ? `${numero.format(r.pedidosComida)} pedidos de comida` : '', r.cliquesCardapio ? `${numero.format(r.cliquesCardapio)} cliques no cardápio` : ''].filter(Boolean).length > 0 && <p className="text-xs text-muted">{[r.reservas ? `${numero.format(r.reservas)} reservas` : '', r.pedidosComida ? `${numero.format(r.pedidosComida)} pedidos de comida` : '', r.cliquesCardapio ? `${numero.format(r.cliquesCardapio)} cliques no cardápio` : ''].filter(Boolean).join(' · ')}</p>}
            {r.avisos?.map((a) => <p key={a} className="text-xs text-warn">{a}</p>)}
            <p className="text-xs text-faint">{periodo.atalho === 'hoje' ? 'Consulta feita agora, sem cache. O Google Meu Negócio costuma fechar os números com alguns dias de atraso.' : 'Dados do Google atualizados a cada hora; o Google costuma fechar os números com alguns dias de atraso.'}</p>
          </>
        )}
        {podeGerir && <VincularPerfilGoogle clienteId={clienteId} ligado />}
      </div>
    </Secao>
  )
}
