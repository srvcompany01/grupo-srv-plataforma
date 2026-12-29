import Link from 'next/link'
import { Card } from '@/components/ui/states'
import { LogoRede } from '@/componentes/redes/LogoRede'
import { NomeCliente } from '@/componentes/NomeCliente'
import { REDES, ligadaNoCliente } from '@/dominio/redes-sociais'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { listarClientes } from '@/servicos/clientes-plataforma'

export default async function Redes() {
  await exigirEquipe()
  const sb = await criarClienteServidor()
  const clientes = (await listarClientes(sb)).filter((c) => !c.interno && c.status !== 'encerrado')
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-muted">Cada rede com suas funções e relatórios. As que ainda não estão conectadas já têm o espaço pronto.</p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {REDES.map((r) => {
          const n = clientes.filter((c) => ligadaNoCliente(c, r.slug)).length
          return (
            <Link key={r.slug} href={`/redes/${r.slug}`} className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3 hover:border-line-strong">
              <span className="flex items-center gap-3">
                <span className={r.conectada ? '' : 'opacity-45'}><LogoRede slug={r.slug} tamanho={36} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{r.nome}</span>
                  <span className="block text-xs text-muted">{r.conectada ? `${n} de ${clientes.length} clientes` : 'Em breve'}</span>
                </span>
                <span className={`inline-flex h-5 items-center whitespace-nowrap rounded-md px-1.5 text-xs font-medium ${r.conectada ? 'bg-ok-bg text-ok' : 'bg-subtle text-muted'}`}>{r.conectada ? 'Ativa' : 'em breve'}</span>
              </span>
              <span className="text-xs text-muted">{r.resumo}</span>
            </Link>
          )
        })}
      </div>
      <Card title="Panorama dos clientes">
        <div className="-m-3 overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th className="h-9 px-3 py-0 font-medium">Cliente</th>
                {REDES.map((r) => <th key={r.slug} className="h-9 px-3 py-0"><Link href={`/redes/${r.slug}`} title={r.nome} className="inline-flex align-middle"><LogoRede slug={r.slug} tamanho={18} /></Link></th>)}
              </tr>
            </thead>
            <tbody>
              {clientes.map((c) => (
                <tr key={c.id} className="border-b border-line last:border-0 hover:bg-hover">
                  <td className="h-10 px-3 py-1 font-medium"><NomeCliente nome={c.nome} /></td>
                  {REDES.map((r) => <td key={r.slug} className="h-10 px-3 py-1">{ligadaNoCliente(c, r.slug) ? <span aria-label="Conectado" className="inline-block size-2.5 rounded-full bg-ok" /> : <span className="text-faint">—</span>}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
