import { Card } from '@/components/ui/states'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { LogoRede } from '@/componentes/redes/LogoRede'
import { NomeCliente } from '@/componentes/NomeCliente'
import { Ic } from '@/componentes/app/Ic'
import { ligadaNoCliente, redePorSlug } from '@/dominio/redes-sociais'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { listarClientes } from '@/servicos/clientes-plataforma'

const verCliente = 'inline-flex h-7 items-center rounded-lg border border-line-strong bg-surface px-2.5 text-xs font-medium hover:bg-hover'

export default async function PaginaRede({ params }: { params: Promise<{ rede: string }> }) {
  await exigirEquipe()
  const rede = redePorSlug((await params).rede)
  if (!rede) notFound()
  const sb = await criarClienteServidor()
  const clientes = (await listarClientes(sb)).filter((c) => !c.interno && c.status !== 'encerrado')
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <LogoRede slug={rede.slug} tamanho={32} />
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">{rede.nome}</h2>
          <p className="text-xs text-muted">{rede.resumo}</p>
        </div>
        {!rede.conectada && <span className="inline-flex h-5 items-center rounded-md bg-subtle px-1.5 text-xs font-medium text-muted">Conexão em breve</span>}
      </div>
      <h2 className="font-semibold">Funções e relatórios</h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {rede.funcoes.map((f) => {
          const corpo = (
            <>
              <span className="flex size-9 flex-none items-center justify-center rounded-lg bg-subtle text-muted"><Ic n={f.icone} s={20} /></span>
              <span className="min-w-0">
                <span className="block font-semibold">{f.rotulo}</span>
                <span className="block text-xs text-muted">{f.descricao}</span>
                {!f.href && <span className="mt-1 block text-xs text-faint">Em breve</span>}
              </span>
            </>
          )
          const cls = 'flex gap-3 rounded-xl border border-line bg-surface p-3'
          return f.href ? (
            f.externo ? <a key={f.id} href={f.href} target="_blank" rel="noreferrer" className={`${cls} hover:border-line-strong`}>{corpo}</a>
              : <Link key={f.id} href={f.href} className={`${cls} hover:border-line-strong`}>{corpo}</Link>
          ) : <div key={f.id} className={`${cls} opacity-60`}>{corpo}</div>
        })}
      </div>
      <Card title="Clientes">
        <ul className="-my-1.5 divide-y divide-line">
          {clientes.map((c) => {
            const on = ligadaNoCliente(c, rede.slug)
            return (
              <li key={c.id} className="flex min-h-10 flex-wrap items-center gap-2 py-1.5">
                <span className="min-w-0 flex-1 truncate font-medium"><NomeCliente nome={c.nome} /></span>
                <span className={`inline-flex h-5 items-center whitespace-nowrap rounded-md px-1.5 text-xs font-medium ${on ? 'bg-ok-bg text-ok' : 'bg-subtle text-muted'}`}>{on ? 'Conectado' : rede.conectada ? 'Não conectado' : 'Aguardando integração'}</span>
                {on && rede.slug === 'instagram' && <Link href={`/insights?cliente=${c.id}`} className={verCliente}>Ver insights</Link>}
                {on && rede.slug === 'gmn' && <Link href={`/gmn?cliente=${c.id}`} className={verCliente}>Ver perfil</Link>}
              </li>
            )
          })}
        </ul>
      </Card>
    </div>
  )
}
