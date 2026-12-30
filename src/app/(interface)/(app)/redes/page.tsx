import Link from 'next/link'
import { Suspense } from 'react'
import { Grid, NetLogo } from '@/components/blocks'
import { Chart } from '@/components/blocks/chart'
import { Card, Stat } from '@/components/ui/states'
import { dataDeHoje } from '@/dominio/filtros'
import { REDES, ligadaNoCliente } from '@/dominio/redes-sociais'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { listarClientes, type Cliente } from '@/servicos/clientes-plataforma'
import { instagramDoCliente } from '@/servicos/insights-instagram'
import { BarraDasRedes } from './pecas'

const numero = (n: number) => n.toLocaleString('pt-BR')
const ATIVAS_PRIMEIRO = [...REDES].sort((a, b) => Number(b.conectada) - Number(a.conectada))

/** Números do Instagram no mês (do cliente escolhido, com o alcance por dia, ou a soma de todos). */
async function Resultados({ clientes, escolhido }: { clientes: Cliente[]; escolhido: Cliente | null }) {
  const hoje = dataDeHoje(new Date())
  const periodo = { de: `${hoje.slice(0, 8)}01`, ate: hoje }
  const ligados = (escolhido ? [escolhido] : clientes).filter((c) => c.metaPaginaId)
  const lidos = await Promise.all(ligados.map((c) => instagramDoCliente(c.metaPaginaId!, periodo, !!escolhido)))
  const bons = lidos.flatMap((r) => ('erro' in r ? [] : [r]))
  const soma = (f: (r: (typeof bons)[number]) => number) => (bons.length ? numero(bons.reduce((s, r) => s + f(r), 0)) : '—')
  const ativas = escolhido ? REDES.filter((r) => ligadaNoCliente(escolhido, r.slug)).length : REDES.filter((r) => r.conectada).length
  const dias = escolhido ? bons[0]?.alcancePorDia ?? [] : []
  const falhas = lidos.flatMap((r) => ('erro' in r ? [r.erro] : []))
  return (
    <>
      <Grid min="11rem">
        <Stat label="Seguidores" value={soma((r) => r.seguidores)} />
        <Stat label="Alcance no mês" value={soma((r) => r.alcance)} />
        <Stat label="Publicações" value={soma((r) => r.posts.length)} />
        <Stat label="Redes ativas" value={`${ativas} de ${REDES.length}`} />
      </Grid>
      <Card title="Alcance por rede">
        {dias.length > 0 ? (
          <Chart title="Alcance por dia no Instagram" labels={dias.map((d) => `${Number(d.dia.slice(8))}/${d.dia.slice(5, 7)}`)} series={[{ name: 'Instagram', values: dias.map((d) => d.valor) }]} />
        ) : (
          <p className="text-muted">{!ligados.length ? 'Instagram não conectado.' : !escolhido ? 'Escolha um cliente para ver o alcance por dia.' : falhas[0] ?? 'O Instagram ainda não entregou o alcance deste mês.'}</p>
        )}
        {!escolhido && falhas.length > 0 && <p className="mt-1 text-xs text-warn">Sem resposta do Instagram de {falhas.length} {falhas.length === 1 ? 'cliente' : 'clientes'}.</p>}
      </Card>
    </>
  )
}

export default async function Redes({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await exigirEquipe()
  const sp = await searchParams
  const sb = await criarClienteServidor()
  const clientes = (await listarClientes(sb)).filter((c) => !c.interno && c.status !== 'encerrado')
  const escolhido = clientes.find((c) => c.id === sp.cliente) ?? null
  const panorama = (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-line text-xs text-muted">
            <th className="h-9 px-3 py-0 font-medium">Cliente</th>
            {ATIVAS_PRIMEIRO.map((r) => <th key={r.slug} className="h-9 px-3 py-0"><Link href={`/redes/${r.slug}`} title={r.nome} aria-label={r.nome} className="inline-flex align-middle"><NetLogo name={r.nome === 'X (Twitter)' ? 'X' : r.nome} size={18} /></Link></th>)}
          </tr>
        </thead>
        <tbody>
          {clientes.map((c) => (
            <tr key={c.id} className="border-b border-line last:border-0 hover:bg-hover">
              <td className="h-10 px-3 py-1 font-medium">{c.nome}</td>
              {ATIVAS_PRIMEIRO.map((r) => <td key={r.slug} className="h-10 px-3 py-1">{ligadaNoCliente(c, r.slug) ? <span aria-label="Conectado" className="inline-block size-2.5 rounded-full bg-ok" /> : <span className="text-faint">—</span>}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
  return (
    <div className="flex flex-col gap-3">
      <BarraDasRedes panorama={panorama} />
      <Suspense key={escolhido?.id ?? 'todos'} fallback={<Card><p className="text-muted">Buscando os resultados no Instagram…</p></Card>}>
        <Resultados clientes={clientes} escolhido={escolhido} />
      </Suspense>
      <Grid min="14rem">
        {ATIVAS_PRIMEIRO.map((r) => (
          <Link key={r.slug} href={`/redes/${r.slug}${escolhido ? `?cliente=${escolhido.id}` : ''}`} title={r.resumo} className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3 hover:border-line-strong">
            <span className={r.conectada ? '' : 'opacity-45'}><NetLogo name={r.nome === 'X (Twitter)' ? 'X' : r.nome} size={36} /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{r.nome}</span>
              <span className="text-xs text-muted">{r.conectada ? 'Ver página' : 'Ainda não disponível'}</span>
            </span>
            <span className={`inline-flex h-5 items-center whitespace-nowrap rounded-md px-1.5 text-xs font-medium ${r.conectada ? 'bg-ok-bg text-ok' : 'bg-subtle text-muted'}`}>{r.conectada ? 'Ativa' : 'em breve'}</span>
          </Link>
        ))}
      </Grid>
    </div>
  )
}
