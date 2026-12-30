import { BarChart3, ExternalLink, FileText, Megaphone, MessageCircle, Send } from 'lucide-react'
import Link from 'next/link'
import { headers } from 'next/headers'
import { Suspense } from 'react'
import { GaleriaAnuncios } from '../../_marketing/anuncios'
import { GoogleAds } from '../../_marketing/google-ads'
import { GoogleNegocio } from '../../_marketing/google-negocio'
import { CarregarRelatorio } from '@/componentes/insights/CarregarRelatorio'
// Os blocos do relatório usam estas classes (antes vinham junto com o seletor antigo).
import '@/componentes/anuncios/bento.css'
import { Periodo } from '../../_marketing/interativos'
import { lerPeriodo } from '@/dominio/periodo-anuncios'
import { notFound } from 'next/navigation'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { dataDeHoje, lerFiltros } from '@/dominio/filtros'
import type { Categoria } from '@/dominio/tarefas'
import { formatarCampoCliente } from '@/dominio/clientes-galeria'
import { capasDosClientes, listarCamposCliente, valoresDosClientes } from '@/servicos/clientes-galeria'
import { ROTULO_STATUS_CLIENTE, buscarCliente, clientesTrabalhadosEm, linkDoCliente } from '@/servicos/clientes-plataforma'
import { statusDasListas } from '@/servicos/listas'
import { listarTarefas } from '@/servicos/tarefas'
import { listarDocumentos } from '@/servicos/documentos'
import { instagramDoCliente } from '@/servicos/insights-instagram'
import { atalhoPeriodo } from '@/dominio/periodo-anuncios'
import { Modulo } from '@/componentes/Modulo'
import { editarCliente } from '@/acoes/clientes'
import { FormCliente } from '../FormCliente'
import { CamposCliente } from './CamposCliente'
import { ExcluirCliente } from './ExcluirCliente'
import { EnviarRelatorio } from '@/componentes/relatorios/EnviarRelatorio'
import { relatoriosDoCliente } from '@/servicos/relatorio-compartilhado'
import { hashtagsDoCliente } from '@/servicos/hashtags-cliente'
import { HashtagsCliente } from './HashtagsCliente'
import { urlBibliotecaAnuncios } from '@/dominio/biblioteca-anuncios'
import { Strategy } from '@/screens/estrategia'
import { Card, EmptyState } from '@/components/ui/states'
import { CapaELogo } from './CapaELogo'
import { AbaPosts, AbaTarefas, CartaoDoLink, TopoDoCliente, VisaoGeral, type Aba } from './PaginaDoCliente'

// "acessos" é o endereço antigo do cadastro.
const APELIDOS: Record<string, Aba> = { visao: 'visao', tarefas: 'tarefas', posts: 'posts', arquivos: 'arquivos', estrategia: 'estrategia', hashtags: 'hashtags', relatorio: 'relatorio', cadastro: 'cadastro', acessos: 'cadastro' }
// Os blocos do relatório são compartilhados com outras telas: aqui ganham o desenho dos cartões.
const CARTOES = 'flex flex-col gap-3 [&_.modulo]:!rounded-xl [&_.modulo]:!border-line [&_.modulo]:!bg-surface [&_.modulo>header]:!min-h-10 [&_.modulo>header]:!border-b [&_.modulo>header]:!border-line [&_.modulo>header]:!px-3 [&_.modulo>header]:!py-1.5 [&_.modulo>header>div>span]:!hidden [&_.modulo>div]:!p-3'
const LINK = 'inline-flex h-7 items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-2.5 text-xs font-medium text-ink hover:bg-hover'

export default async function Cliente({ params, searchParams }: PageProps<'/clientes/[cliente]'>) {
  const { cliente: id } = await params
  const sp = await searchParams
  const eu = await exigirEquipe()
  const sb = await criarClienteServidor()
  const cliente = await buscarCliente(sb, id)
  if (!cliente) notFound()
  const admin = eu.papel === 'admin'
  const podeGerir = admin || eu.papel === 'gestor'
  const [campos, valores, capas] = await Promise.all([listarCamposCliente(sb), valoresDosClientes(sb), capasDosClientes(sb)])
  const capa = capas[id]
  const hoje = dataDeHoje(new Date())
  const periodo = lerPeriodo(sp, hoje)
  const aba: Aba = APELIDOS[(Array.isArray(sp.aba) ? sp.aba[0] : sp.aba) ?? ''] ?? 'visao'
  const seletor = <Periodo key={`${periodo.de}:${periodo.ate}`} base={`/clientes/${id}?aba=${aba}`} periodo={periodo} hoje={hoje} />
  const marcado = (await clientesTrabalhadosEm(sb, hoje).catch(() => new Set<string>())).has(id)

  return (
    <div className="flex flex-col gap-3">
      <TopoDoCliente id={id} nome={cliente.nome} cor={cliente.cor} logo={capa?.logo ?? null} legenda={[...campos.filter((c) => /segmento/i.test(c.nome)).map((c) => valores[id]?.[c.id]), cliente.razaoSocial, ROTULO_STATUS_CLIENTE[cliente.status]].filter(Boolean).join(' · ')} marcado={marcado} aba={aba} />
      {aba === 'visao' && (await visaoGeral())}
      {aba === 'tarefas' && <AbaTarefas id={id} listas={await listasDoCliente()} />}
      {aba === 'posts' && <AbaPosts id={id} />}
      {aba === 'arquivos' && <AbaArquivos clienteId={id} />}
      {aba === 'estrategia' && <Strategy key={id} client={id} />}
      {aba === 'hashtags' && <HashtagsCliente clienteId={id} iniciais={{ instagram: (await hashtagsDoCliente(sb, id, 'instagram')).join(' ') }} />}
      {aba === 'relatorio' && (
        <div className={CARTOES}>
          {!cliente.interno && (
            <div id="relatorios" className="flex flex-col gap-3">
              <Modulo icone={Send} titulo="Relatório para o cliente" descricao="Gera um link com os números do período (anúncios, Instagram e Google) e o texto pronto para o WhatsApp">
                <EnviarRelatorio clienteId={cliente.id} hoje={hoje} temWhatsapp={!!cliente.whatsapp} />
              </Modulo>
              <Suspense fallback={null}>
                <RelatoriosGerados clienteId={cliente.id} whatsapp={cliente.whatsapp} />
              </Suspense>
            </div>
          )}
          {!cliente.interno && (cliente.metaPaginaId || cliente.metaContaId || cliente.googleAdsId) && (
            <Suspense fallback={<Modulo icone={BarChart3} titulo="Relatório do cliente" descricao="Buscando no Meta e no Google…"><p>Montando o relatório (pago, orgânico e os dois juntos)…</p></Modulo>}>
              <CarregarRelatorio cliente={cliente} periodo={periodo} seletor={seletor} />
            </Suspense>
          )}
          {cliente.metaContaId && (
            <Suspense fallback={<Card title="Anúncios ativos"><p className="text-muted">Buscando no Meta…</p></Card>}>
              <GaleriaAnuncios contaId={cliente.metaContaId} periodo={periodo} mostrarGasto seletor={seletor} />
            </Suspense>
          )}
          {cliente.googleAdsId && (
            <Suspense fallback={<Card title="Google Ads"><p className="text-muted">Buscando no Google…</p></Card>}>
              <GoogleAds contaId={cliente.googleAdsId} periodo={periodo} seletor={seletor} />
            </Suspense>
          )}
          {!cliente.interno && (
            <Suspense fallback={<Card title="Google Meu Negócio"><p className="text-muted">Buscando no Google…</p></Card>}>
              <GoogleNegocio clienteId={id} perfil={cliente.googlePerfil} perfilNome={cliente.googlePerfilNome} periodo={periodo} seletor={seletor} podeGerir={podeGerir} />
            </Suspense>
          )}
        </div>
      )}
      {aba === 'cadastro' && (
        <>
          <Card title="Dados de cadastro" className="max-w-3xl">
            <FormCliente key={id} acao={editarCliente.bind(null, id)} cliente={cliente} podeEditar={podeGerir} />
          </Card>
          <Card title="Dados do cliente" className="max-w-3xl">
            <CamposCliente key={id} clienteId={id} campos={campos} valores={valores[id] ?? {}} podeEditar={podeGerir} />
          </Card>
          {admin && !cliente.interno && <ExcluirCliente clienteId={id} nome={cliente.nome} />}
        </>
      )}
    </div>
  )

  /** Tarefas do cliente (todas), com o status de cada lista: base dos números do mês. */
  async function tarefasDoCliente() {
    const tarefas = await listarTarefas(sb, { todas: true }, { ...lerFiltros({}), clientes: [id] }, hoje)
    const statusPorLista = await statusDasListas(sb, [...new Set(tarefas.map((t) => t.listaId))])
    return { tarefas, statusPorLista }
  }

  async function listasDoCliente() {
    const { tarefas } = await tarefasDoCliente()
    return [...new Map(tarefas.map((t) => [t.listaId, t.listaNome])).entries()].map(([listaId, nome]) => ({ id: listaId, nome }))
  }

  async function visaoGeral() {
    const { tarefas, statusPorLista } = await tarefasDoCliente()
    const categoria = (t: { listaId: string; statusId: string }): Categoria => statusPorLista[t.listaId]?.find((s) => s.id === t.statusId)?.categoria ?? 'todo'
    const feita = (t: (typeof tarefas)[number]) => !!t.concluidaEm || categoria(t) === 'done'
    const raizes = tarefas.filter((t) => !t.paiId)
    const doMes = raizes.filter((t) => t.prazo?.startsWith(hoje.slice(0, 7)))
    const semanas = [1, 2, 3, 4].map((n) => {
      const sem = doMes.filter((t) => Math.min(4, Math.ceil(Number((t.prazo ?? '').slice(8, 10)) / 7)) === n)
      return { l: `S${n}`, plan: sem.length, feitas: sem.filter(feita).length }
    })
    const valorDe = (nome: RegExp) => {
      const campo = campos.find((c) => nome.test(c.nome))
      const valor = campo && valores[id]?.[campo.id]
      return campo && valor ? { campo, texto: formatarCampoCliente(campo.tipo, valor) } : null
    }
    const plano = valorDe(/plano/i)
    const responsavel = valorDe(/respons|contato/i)
    const contato = [
      ...(responsavel ? [{ rotulo: responsavel.campo.nome, valor: responsavel.texto }] : []),
      { rotulo: 'E-mail', valor: cliente!.email ?? '—' },
      { rotulo: 'WhatsApp', valor: cliente!.whatsapp ?? '—' },
      { rotulo: 'Atendimento', valor: cliente!.whatsappAtendimento ?? '—' },
    ]
    const linkSlug = cliente!.interno ? null : await linkDoCliente(sb, id)
    const cabecalhos = await headers()
    const origem = `${cabecalhos.get('x-forwarded-proto') ?? 'https'}://${cabecalhos.get('host') ?? 'app.gruposrv.com.br'}`
    return (
      <VisaoGeral
        id={id}
        numeros={[
          ...(plano ? [{ rotulo: plano.campo.nome, valor: plano.texto }] : []),
          { rotulo: 'Posts no mês', valor: String(doMes.length) },
          { rotulo: 'Aprovados ou publicados', valor: String(doMes.filter(feita).length) },
          { rotulo: 'Em atraso', valor: String(raizes.filter((t) => !feita(t) && t.prazo && t.prazo < hoje).length) },
          { rotulo: 'Alcance 30 dias', valor: <Suspense fallback="…"><Alcance paginaId={cliente!.metaPaginaId} hoje={hoje} /></Suspense> },
        ]}
        contato={contato}
        semanas={semanas}
        link={linkSlug ? <CartaoDoLink clienteId={id} url={`${origem}/cliente/${linkSlug}`} podeGerir={podeGerir} /> : null}
        capaELogo={<CapaELogo key={id} clienteId={id} capa={capa?.url ?? null} credito={capa?.credito ?? null} logo={capa?.logo ?? null} podeGerir={podeGerir} />}
        anuncios={
          <Card title="Anúncios ativos">
            <p className="text-muted">
              {cliente!.metaPaginaId ? 'Todos os anúncios ativos no Facebook e no Instagram, na Biblioteca de Anúncios (pública).' : 'Cole o link da Biblioteca de Anúncios do cliente no cadastro para ver os anúncios ativos dele por aqui e no portal.'}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {cliente!.metaPaginaId && <a href={urlBibliotecaAnuncios(cliente!.metaPaginaId)} target="_blank" rel="noreferrer" className={LINK}><ExternalLink size={14} aria-hidden /> Ver anúncios ativos</a>}
              <Link href={`/anuncios?cliente=${id}`} className={LINK}><Megaphone size={14} aria-hidden /> Abrir Anúncios</Link>
            </div>
          </Card>
        }
      />
    )
  }
}

async function AbaArquivos({ clienteId }: { clienteId: string }) {
  const arquivos = (await listarDocumentos(await criarClienteServidor()).catch(() => [])).filter((d) => d.clienteId === clienteId && !d.arquivadoEm)
  return (
    <Card title="Arquivos" action={<Link href="/documentos" className="text-xs text-link hover:underline">Abrir Documentos</Link>}>
      {arquivos.length === 0 ? <EmptyState title="Nenhum arquivo" text="Os documentos ligados a este cliente aparecem aqui." /> : (
        <ul className="divide-y divide-line">
          {arquivos.map((d) => (
            <li key={d.id}>
              <Link href={`/documentos/${d.id}`} className="flex items-center gap-2 py-1.5 hover:text-link">
                <FileText size={15} aria-hidden className="text-faint" />
                <span className="min-w-0 flex-1 truncate">{d.icone ? `${d.icone} ` : ''}{d.titulo}</span>
                <span className="text-xs text-faint">{d.donoNome}</span>
                <span className="text-xs text-faint">{new Date(d.atualizadoEm).toLocaleDateString('pt-BR', { timeZone: 'America/Belem', day: '2-digit', month: '2-digit' })}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

/** Alcance do Instagram nos últimos 30 dias (Meta). Sem página ligada ou com erro, mostra traço. */
async function Alcance({ paginaId, hoje }: { paginaId: string | null; hoje: string }) {
  const r = paginaId ? await instagramDoCliente(paginaId, atalhoPeriodo(30, hoje), false).catch(() => null) : null
  return <>{r && !('erro' in r) ? r.alcance.toLocaleString('pt-BR') : '—'}</>
}

/** Os últimos relatórios gerados (inclusive os automáticos do dia 1), com o WhatsApp e o link. */
async function RelatoriosGerados({ clienteId, whatsapp }: { clienteId: string; whatsapp: string | null }) {
  const lista = await relatoriosDoCliente(await criarClienteServidor(), { id: clienteId, whatsapp })
  if (!lista.length) return null
  const data = (d: string) => d.split('-').reverse().slice(0, 2).join('/')
  return (
    <Card title="Relatórios gerados">
      <ul className="divide-y divide-line">
        {lista.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              {data(r.de)} a {data(r.ate)}
              {r.automatico && <span className="rounded-md bg-subtle px-1.5 text-xs text-muted">automático</span>}
              {r.desatualizado && <span className="rounded-md bg-warn-bg px-1.5 text-xs text-warn" title="Há uma versão mais nova do cálculo e da separação entre pago e orgânico. Gere novamente antes de enviar.">desatualizado</span>}
              {r.revogado && <span className="rounded-md bg-bad-bg px-1.5 text-xs text-bad">revogado</span>}
              {r.avisos.length > 0 && <span className="rounded-md bg-warn-bg px-1.5 text-xs text-warn" title={r.avisos.join('\n')}>{r.avisos.length} aviso(s)</span>}
            </span>
            <span className="text-xs text-faint">{new Date(r.em).toLocaleDateString('pt-BR', { timeZone: 'America/Belem' })}</span>
            {!r.revogado && <a href={r.whatsapp ?? `https://wa.me/?text=${encodeURIComponent(r.texto)}`} target="_blank" rel="noreferrer" className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-2.5 text-xs font-medium text-ink hover:bg-hover" title={r.whatsapp ? 'Para o WhatsApp do cadastro' : 'Sem WhatsApp no cadastro: escolha o contato'}><MessageCircle size={14} aria-hidden /> WhatsApp</a>}
            <a href={r.url} target="_blank" rel="noreferrer" className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-2.5 text-xs font-medium text-ink hover:bg-hover"><ExternalLink size={14} aria-hidden /> Abrir</a>
            {!r.revogado && <a href={`${r.url}?imprimir=1`} target="_blank" rel="noreferrer" className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-2.5 text-xs font-medium text-ink hover:bg-hover" title="Abre o relatório já na impressão: escolha Salvar como PDF">PDF</a>}
          </li>
        ))}
      </ul>
    </Card>
  )
}
