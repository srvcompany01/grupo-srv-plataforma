import { dataDeHoje } from '@/dominio/filtros'
import { formatarCampoCliente, ordenarGaleriaClientes } from '@/dominio/clientes-galeria'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { capasDosClientes, listarCamposCliente, valoresDosClientes } from '@/servicos/clientes-galeria'
import { listarClientes, marcasDeTrabalhoDesde } from '@/servicos/clientes-plataforma'
import { lerEfeitos } from '@/servicos/aparencia'
import { Galeria } from './Galeria'

export default async function Clientes() {
  const eu = await exigirEquipe()
  const sb = await criarClienteServidor()
  const [todosClientes, campos, valores, capas, efeitos] = await Promise.all([listarClientes(sb), listarCamposCliente(sb), valoresDosClientes(sb), capasDosClientes(sb), lerEfeitos(sb)])
  // O cliente interno (Grupo SRV) continua existindo para as listas internas, mas não aparece na galeria.
  const clientes = todosClientes.filter((c) => !c.interno)
  const hoje = dataDeHoje(new Date())
  // Sem a migration das marcas, a galeria abre normalmente (sem dias contados e sem o botão marcado).
  const marcas = await marcasDeTrabalhoDesde(sb, `${hoje.slice(0, 7)}-01`).catch(() => [])
  const dias = new Map<string, Set<string>>()
  for (const m of marcas) dias.set(m.clienteId, (dias.get(m.clienteId) ?? new Set()).add(m.dia))
  const camposNaCapa = campos.filter((c) => c.naCapa)
  const segmento = campos.find((c) => /segmento/i.test(c.nome))
  return (
    <Galeria
      podeCriar={eu.papel === 'admin' || eu.papel === 'gestor'}
      hoje={hoje}
      itens={ordenarGaleriaClientes(clientes).map((c) => ({
        id: c.id,
        nome: c.nome,
        cor: c.cor,
        status: c.status,
        aparencia: efeitos[`cliente:${c.id}`],
        segmento: (segmento && valores[c.id]?.[segmento.id]) || null,
        capa: capas[c.id],
        diasNoMes: dias.get(c.id)?.size ?? 0,
        trabalhadoHoje: !!dias.get(c.id)?.has(hoje),
        info: camposNaCapa.flatMap((campo) => {
          const valor = valores[c.id]?.[campo.id]
          if (!valor || campo.id === segmento?.id) return []
          const opcao = campo.tipo === 'selecao' ? campo.opcoes.find((o) => o.nome === valor) : undefined
          return [{ id: campo.id, nome: campo.nome, texto: formatarCampoCliente(campo.tipo, valor), cor: opcao?.cor, aparencia: opcao?.aparencia }]
        }),
      }))}
    />
  )
}
