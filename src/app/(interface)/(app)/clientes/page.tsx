import { BarChart3, Plus, Users } from 'lucide-react'
import Link from 'next/link'
import { Card, EmptyState } from '@/components/ui/states'
import { formatarCampoCliente, ordenarGaleriaClientes } from '@/dominio/clientes-galeria'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { capasDosClientes, listarCamposCliente, valoresDosClientes } from '@/servicos/clientes-galeria'
import { clientesTrabalhadosEm, listarClientes } from '@/servicos/clientes-plataforma'
import { dataDeHoje } from '@/dominio/filtros'
import './clientes.css'
import { criarCliente } from '@/acoes/clientes'
import { lerEfeitos } from '@/servicos/aparencia'
import { CartaoCliente } from './CartaoCliente'
import { FormCliente } from './FormCliente'
import { GaleriaOrdenavel } from './GaleriaOrdenavel'

export default async function Clientes() {
  const eu = await exigirEquipe()
  const sb = await criarClienteServidor()
  const [todosClientes, campos, valores, capas] = await Promise.all([listarClientes(sb), listarCamposCliente(sb), valoresDosClientes(sb), capasDosClientes(sb)])
  // O cliente interno (Grupo SRV) continua existindo para as listas internas, mas não aparece na galeria.
  const clientes = todosClientes.filter((c) => !c.interno)
  // Sem a migration das marcas, a galeria abre normalmente (só sem o botão marcado).
  const hoje = dataDeHoje(new Date())
  const trabalhados = await clientesTrabalhadosEm(sb, hoje).catch(() => new Set<string>())
  const podeCriar = eu.papel === 'admin' || eu.papel === 'gestor'
  const camposNaCapa = campos.filter((c) => c.naCapa)
  const efeitos = await lerEfeitos(sb)
  return (
    <div className="cl page-shell">
      <div className="cl-barra">
        <Link href="/clientes/relatorio" className="botao">
          <BarChart3 /> Relatório de trabalho
        </Link>
        {podeCriar && (
          <details className="cl-novo">
            <summary className="botao botao-primario">
              <Plus aria-hidden="true" /> Novo cliente
            </summary>
            <div>
              <FormCliente acao={criarCliente} podeEditar />
            </div>
          </details>
        )}
      </div>
      {clientes.length === 0 && (
        <Card>
          <EmptyState icon={Users} title="Nenhum cliente cadastrado ainda" text={podeCriar ? 'Use "Novo cliente" acima para cadastrar o primeiro.' : ''} />
        </Card>
      )}
      <GaleriaOrdenavel
        podeOrdenar={podeCriar}
        hoje={hoje}
        itens={ordenarGaleriaClientes(clientes).map((c) => {
          const info = camposNaCapa.flatMap((campo) => {
            const valor = valores[c.id]?.[campo.id]
            const opcao = campo.tipo === 'selecao' ? campo.opcoes.find((o) => o.nome === valor) : undefined
            return valor ? [{ id: campo.id, nome: campo.nome, texto: formatarCampoCliente(campo.tipo, valor), cor: opcao?.cor, aparencia: opcao?.aparencia }] : []
          })
          return { id: c.id, no: <CartaoCliente cliente={c} capa={capas[c.id]} info={info} trabalhadoHoje={trabalhados.has(c.id)} aparencia={efeitos[`cliente:${c.id}`]} /> }
        })}
      />
    </div>
  )
}
