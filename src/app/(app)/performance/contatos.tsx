import { Suspense } from 'react'
import { Cartao } from '@/componentes/ui/blocos'
import { BarrasDeitadas, Grafico } from '@/componentes/ui/grafico'
import { somarDias } from '@/dominio/agenda'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import type { Cliente } from '@/servicos/clientes-plataforma'
import { contatosPorDia } from '@/servicos/performance'

const curto = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`
type Periodo = { clientes: Cliente[]; de: string; ate: string; hoje: string; googleConectado: boolean }

async function PorDia({ clientes, de, ate, hoje, googleConectado }: Periodo) {
  // O gráfico vai até ontem: o dia fechado fica guardado e não gasta consultas da Meta a cada visita.
  const ontem = somarDias(hoje, -1)
  const fim = ate > ontem ? ontem : ate
  const r = de <= fim ? await contatosPorDia(await criarClienteServidor(), clientes, de, fim, googleConectado) : null
  if (!r) return <p className="py-6 text-center text-muted">{de > fim ? 'O gráfico mostra dias fechados. Os contatos de hoje aparecem amanhã.' : 'Não deu para ler os contatos por dia agora.'}</p>
  return (
    <>
      <Grafico titulo="Contatos por dia" rotulos={r.dias.map(curto)} series={[{ nome: 'Contatos', valores: r.valores }]} />
      {r.parcial && <p className="mt-2 text-xs text-muted">Uma das contas não respondeu: o total pode estar incompleto.</p>}
    </>
  )
}

/** Os dois cartões do Resumo: contatos por dia e de onde eles vieram. */
export function CartoesDeContatos({ origens, ...periodo }: Periodo & { origens: { rotulo: string; valor: number; nota?: string }[] }) {
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <Cartao titulo="Contatos por dia">
        <Suspense fallback={<div role="status" aria-label="Carregando" className="skeleton h-[232px] w-full" />}><PorDia {...periodo} /></Suspense>
      </Cartao>
      <Cartao titulo="Contatos por origem">
        {origens.some((o) => o.valor > 0) ? <BarrasDeitadas linhas={origens} /> : <p className="py-6 text-center text-muted">Nenhum contato no período.</p>}
      </Cartao>
    </div>
  )
}
