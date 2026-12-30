import { Card } from '@/components/ui/states'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { buscarFicha } from '@/servicos/caixa-de-entrada'
import { listarClientes } from '@/servicos/clientes-plataforma'
import { driveConfigurado, emailDaContaDoDrive } from '@/servicos/google-drive'
import { FichaDeConteudo } from '../FichaDeConteudo'
import { BarraDaFicha } from '../BarraDaFicha'

/** Configurações da caixa de entrada: a ficha de conteúdo (pasta do Drive, tom, hashtags, chamada) de cada cliente. */
export default async function ConfiguracoesDaCaixa({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await exigirEquipe()
  const sp = await searchParams
  const sb = await criarClienteServidor()
  const clientes = (await listarClientes(sb).catch(() => [])).filter((c) => !c.interno && c.status !== 'encerrado')
  const pedido = Array.isArray(sp.cliente) ? sp.cliente[0] : sp.cliente
  const cliente = clientes.find((c) => c.id === pedido) ?? clientes[0]
  const ficha = cliente ? await buscarFicha(sb, cliente.id) : null
  const drive = driveConfigurado()
  const email = emailDaContaDoDrive()
  return (
    <div className="flex flex-col gap-3">
      <BarraDaFicha />
      <div className="grid items-start gap-3 lg:grid-cols-2">
        {cliente && ficha ? <Card title={`Ficha de conteúdo · ${cliente.nome}`}><FichaDeConteudo key={cliente.id} clienteId={cliente.id} ficha={ficha} /></Card> : <p className="text-muted">Nenhum cliente ativo cadastrado.</p>}
        <Card title="Google Drive" className="h-fit">
          {drive ? (
            <>
              <p className="text-muted">Integração ligada. Compartilhe a pasta do cliente, como <b>Leitor</b>, com este e-mail:</p>
              <p className="my-2 break-all rounded-lg bg-subtle px-2 py-1 font-mono text-xs">{email ?? '—'}</p>
              <p className="text-xs text-faint">Depois cole o link da pasta na ficha ao lado. Pastas com “orgânico” ou “anúncio” no nome são reconhecidas sozinhas.</p>
            </>
          ) : (
            <p className="text-muted">Ainda não ligada: falta a variável <code>GOOGLE_DRIVE_SA_JSON</code> (chave da conta de serviço) no servidor.</p>
          )}
        </Card>
      </div>
    </div>
  )
}
