import type { ReactNode } from 'react'
import { Card } from '@/components/ui/states'
import { rotuloPeriodo, type PeriodoAnuncios } from '@/dominio/periodo-anuncios'
import { metricasDoNegocio } from '@/servicos/google-agencia'
import { Alerta, Numeros } from './blocos'
import { Grafico } from './interativos'
import { Secao } from './secao'
import { VincularPerfilGoogle } from './vincular-perfil'

const numero = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })
const diaCurto = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' })

/** Google Meu Negócio do cliente: descoberta, ações, avaliações e termos usados para encontrar o perfil. */
export async function GoogleNegocio({ clienteId, perfil, perfilNome, periodo, seletor, podeGerir }: { clienteId: string; perfil: string | null; perfilNome: string | null; periodo: PeriodoAnuncios; seletor: ReactNode; podeGerir: boolean }) {
  if (!perfil) {
    if (!podeGerir) return null
    return (
      <Card title="Google Meu Negócio">
        <p className="mb-2 text-muted">Ligue o perfil do cliente para ver as métricas e publicar posts no Google</p>
        <VincularPerfilGoogle clienteId={clienteId} ligado={false} />
      </Card>
    )
  }
  const r = await metricasDoNegocio(perfil, periodo.de, periodo.ate)
  const extras = 'erro' in r ? '' : [r.reservas ? `${numero.format(r.reservas)} reservas` : '', r.pedidosComida ? `${numero.format(r.pedidosComida)} pedidos de comida` : '', r.cliquesCardapio ? `${numero.format(r.cliquesCardapio)} cliques no cardápio` : ''].filter(Boolean).join(' · ')
  return (
    <Secao titulo="Google Meu Negócio" descricao={`${perfilNome ?? 'Perfil'} · ${rotuloPeriodo(periodo)}`} acoes={seletor}>
      {'erro' in r ? <Alerta erro>{r.erro}</Alerta> : (
        <>
          <Numeros itens={([
            ['Visualizações', r.visualizacoes, `${numero.format(r.buscas)} na busca · ${numero.format(r.mapas)} no Maps`],
            ['Ligações', r.ligacoes, undefined],
            ['Cliques no site', r.site, undefined],
            ['Pedidos de rota', r.rotas, undefined],
            ['Mensagens', r.mensagens, undefined],
            ['Ações no total', r.ligacoes + r.site + r.rotas + r.mensagens + r.reservas + r.pedidosComida + r.cliquesCardapio, undefined],
          ] as const).map(([rotulo, v, extra]) => ({ rotulo, valor: numero.format(v), extra }))} />
          {r.porDia.length > 1 && (
            <Card title="Visualizações e ações por dia">
              <Grafico titulo="Visualizações e ações por dia" tipo="bar" rotulos={r.porDia.map((d) => diaCurto.format(new Date(`${d.dia}T00:00:00Z`)))} series={[{ name: 'Visualizações', values: r.porDia.map((d) => d.visualizacoes) }, { name: 'Ações', values: r.porDia.map((d) => d.acoes) }]} />
            </Card>
          )}
          {(r.avaliacoes || !!r.palavrasChave?.length) && (
            <div className="grid gap-3 md:grid-cols-2">
              {r.avaliacoes && (
                <Card title="Avaliações no período">
                  <p className="text-2xl font-semibold tabular-nums">{numero.format(r.avaliacoes.novas)} novas</p>
                  <p className="text-xs text-muted">{r.avaliacoes.notaMedia === null ? 'Sem nota no período' : `Média ★ ${r.avaliacoes.notaMedia.toLocaleString('pt-BR')}`} · {numero.format(r.avaliacoes.respondidas)} respondidas · {numero.format(r.avaliacoes.semResposta)} sem resposta</p>
                </Card>
              )}
              {r.palavrasChave?.length ? (
                <Card title="Termos que levaram ao perfil">
                  <p className="mb-2 text-xs text-muted">Dados mensais de {r.palavrasPeriodo?.de} a {r.palavrasPeriodo?.ate}</p>
                  <ol className="flex flex-col gap-0.5">
                    {r.palavrasChave.map((p) => <li key={p.termo} className="flex justify-between gap-3"><span className="truncate text-muted">{p.termo}</span><strong className="tabular-nums">{p.abaixoDe ? '< ' : ''}{numero.format(p.visualizacoes)}</strong></li>)}
                  </ol>
                </Card>
              ) : null}
            </div>
          )}
          {extras && <p className="text-xs text-muted">{extras}</p>}
          {r.avisos?.map((a) => <Alerta key={a}>{a}</Alerta>)}
          <p className="text-xs text-faint">{periodo.atalho === 'hoje' ? 'Consulta feita agora, sem cache. O Google Meu Negócio costuma fechar os números com alguns dias de atraso.' : 'Dados do Google atualizados a cada hora; o Google costuma fechar os números com alguns dias de atraso.'}</p>
        </>
      )}
      {podeGerir && <VincularPerfilGoogle clienteId={clienteId} ligado />}
    </Secao>
  )
}
