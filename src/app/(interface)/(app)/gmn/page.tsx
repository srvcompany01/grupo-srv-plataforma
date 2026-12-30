import '../_marketing/cores-plataforma.css'
import { Logo } from '../_marketing/pecas'
import { ExternalLink } from 'lucide-react'
import Link from 'next/link'
import { Suspense } from 'react'
import { Grid, Toolbar } from '@/components/blocks'
import { ClientSelect } from '@/components/shell/ClientSelect'
import { Card, EmptyState } from '@/components/ui/states'
import { CopiarTexto } from '@/componentes/CopiarTexto'
import { BotaoMonitor, LigarLugar, NovaVarredura } from '@/componentes/gmn/FormulariosGmn'
import { MapaGrade } from '@/componentes/gmn/MapaGrade'
import { CartaoLugar, ItensSaude, Placar, Selo } from '@/componentes/gmn/PerfilGmn'
import { NomeCliente } from '@/componentes/NomeCliente'
import { dataDeHoje } from '@/dominio/filtros'
import { analisarSaude, concorrentesDaGrade, liderDaGrade, linkAvaliacao, pctPrimeiro, telefoneDivergente, textoProposta, type ColunaComparativo, type ItemSaude } from '@/dominio/gmn'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { listarClientes, type Cliente } from '@/servicos/clientes-plataforma'
import * as places from '@/servicos/places'
import { Alerta, Aviso, Numeros } from '../_marketing/blocos'
import { Abas, Grafico, Tabela } from '../_marketing/interativos'

// O geogrid 9×9 faz até 243 buscas.
export const maxDuration = 300

const texto = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? ''
const n = (v: number) => v.toLocaleString('pt-BR')

/** Google Meu Negócio pelos dados públicos do Google: saúde do perfil, geogrid de ranking e prospecção. */
export default async function Gmn({ searchParams }: PageProps<'/gmn'>) {
  await exigirEquipe()
  const sp = await searchParams
  const sb = await criarClienteServidor()
  const clientes = (await listarClientes(sb)).filter((c) => !c.interno && c.status !== 'encerrado')
  const escolhido = clientes.find((c) => c.id === texto(sp.cliente)) ?? null
  const pedida = texto(sp.aba)
  const aba = pedida === 'prospeccao' ? pedida : !escolhido ? 'panorama' : pedida === 'geogrid' ? pedida : 'perfil'
  const link = (a: string) => (escolhido ? `/gmn?cliente=${escolhido.id}&aba=${a}` : `/gmn?aba=${a}`)
  const abas: [string, string][] = [...(escolhido ? ([['perfil', 'Perfil e saúde'], ['geogrid', 'Geogrid de ranking']] as [string, string][]) : ([['panorama', 'Todos os clientes']] as [string, string][])), ['prospeccao', 'Prospecção']]

  return (
    <div data-plataforma="gmn" className="flex flex-col gap-3">
      <header className="painel-topo flex items-center gap-3 rounded-3xl px-5 py-4">
        <span className="flex rounded-full bg-white p-1"><Logo rede="gmn" tamanho={36} /></span>
        <h2 className="text-lg font-bold">Google Meu Negócio</h2>
      </header>
      <Toolbar><span className="w-64 max-sm:w-full"><ClientSelect /></span></Toolbar>
      {!places.placesConfigurado() && <Alerta>Falta a chave da Places API do Google na Vercel (GOOGLE_PLACES_API_KEY). Ative a &quot;Places API (New)&quot; no Google Cloud, crie a chave e coloque na Vercel.</Alerta>}
      <Abas rotulo="Seções do Google Meu Negócio" atual={aba} itens={abas.map(([id, name]) => ({ id, name, href: id === 'panorama' ? '/gmn' : link(id) }))} />

      <Suspense key={`${aba}-${escolhido?.id}-${texto(sp.varredura)}-${texto(sp.busca)}-${texto(sp.lugar)}`} fallback={<Card><p role="status" className="py-6 text-center text-muted">Buscando no Google…</p></Card>}>
        {aba === 'prospeccao' ? (
          <Prospeccao busca={texto(sp.busca)} lugar={texto(sp.lugar)} base={escolhido ? `/gmn?cliente=${escolhido.id}&aba=prospeccao` : '/gmn?aba=prospeccao'} />
        ) : !escolhido ? (
          <Panorama clientes={clientes} />
        ) : !escolhido.googlePlaceId ? (
          <Card title="Ligar o perfil do Google">
            <p className="mb-2 text-xs text-muted"><NomeCliente nome={escolhido.nome} /> · procure o negócio como aparece no Google Maps</p>
            <LigarLugar clienteId={escolhido.id} sugestao={escolhido.nome} />
          </Card>
        ) : aba === 'geogrid' ? (
          <Geogrid cliente={escolhido} placeId={escolhido.googlePlaceId} varreduraId={texto(sp.varredura)} />
        ) : (
          <Perfil cliente={escolhido} placeId={escolhido.googlePlaceId} />
        )}
      </Suspense>
    </div>
  )
}

function Erro({ e }: { e: unknown }) {
  return <Alerta erro>{e instanceof Error ? e.message : 'Não foi possível falar com o Google agora.'}</Alerta>
}

async function Perfil({ cliente, placeId }: { cliente: Cliente; placeId: string }) {
  const sb = await criarClienteServidor()
  let s
  try {
    s = await places.saudeDoCliente(sb, placeId, dataDeHoje(new Date()), cliente.id)
  } catch (e) {
    return <Erro e={e} />
  }
  const evolucao = await places.evolucaoDoPerfil(sb, cliente.id)
  const divergente = telefoneDivergente(s.detalhes.telefone, [cliente.whatsapp, cliente.whatsappAtendimento])
  const d = s.detalhes
  const avaliar = linkAvaliacao(placeId)
  return (
    <Grid min="24rem">
      <Card title={`Saúde do perfil: ${s.nota}%`}>
        <div className="flex flex-col gap-3">
          <p className="text-xs text-muted"><NomeCliente nome={cliente.nome} /> · o que qualquer pessoa vê no Google · atualizado a cada 24 h</p>
          {divergente && <Alerta>{divergente}</Alerta>}
          <Placar nota={s.nota} itens={s.itens} />
          <ItensSaude itens={s.itens} />
          <p className="text-xs text-faint">Com a aprovação da API do Google Meu Negócio entram também postagens, vídeos, respostas às avaliações e o que só o dono vê.</p>
        </div>
      </Card>
      <CartaoLugar d={d} />
      <Card title="Avaliações recentes">
        {d.avaliacoesRecentes.length === 0 ? <p className="text-muted">Sem avaliações visíveis.</p> : (
          <ul className="divide-y divide-line">
            {d.avaliacoesRecentes.map((a, i) => (
              <li key={i} className="py-2">
                <p className="flex flex-wrap items-center gap-2"><Selo nota={(a.nota ?? 0) * 20} rotulo={`${a.nota ?? 0} estrelas`} /><strong>{a.autor || 'Cliente'}</strong><span className="text-xs text-faint">{a.quando}</span></p>
                {a.texto && <p className="mt-0.5 line-clamp-3 text-muted">{a.texto}</p>}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="Card de avaliação">
        <div className="flex flex-wrap items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- QR público do link de avaliação */}
          <img src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${encodeURIComponent(avaliar)}`} alt="QR Code para avaliar no Google" className="size-32 rounded-lg border border-line bg-white" />
          <div className="min-w-40 flex-1">
            <p className="text-muted">Mande no WhatsApp depois do atendimento ou imprima no balcão: o cliente cai direto na tela de dar estrelas.</p>
            <p className="my-1 truncate rounded-lg bg-subtle px-2 py-1 text-xs">{avaliar}</p>
            <div className="flex flex-wrap items-center gap-2"><CopiarTexto texto={avaliar} rotulo="Copiar link" /><a href={`https://api.qrserver.com/v1/create-qr-code/?size=1000x1000&margin=20&format=png&data=${encodeURIComponent(avaliar)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-link hover:underline">Baixar QR em alta <ExternalLink size={12} aria-hidden /></a></div>
          </div>
        </div>
      </Card>
      {evolucao.length >= 2 && (
        <Card title="Evolução das avaliações">
          <Grafico titulo="Número de avaliações" rotulos={evolucao.map((e) => `${e.dia.slice(8, 10)}/${e.dia.slice(5, 7)}`)} series={[{ name: 'Avaliações', values: evolucao.map((e) => e.avaliacoes ?? 0) }]} />
        </Card>
      )}
      <Suspense fallback={null}>
        <Comparativo cliente={cliente} placeId={placeId} saudeCliente={s.nota} perfilCliente={d.perfil} />
      </Suspense>
    </Grid>
  )
}

/** Cliente lado a lado com os 3 concorrentes que mais aparecem no top 3 do último geogrid. */
async function Comparativo({ cliente, placeId, saudeCliente, perfilCliente }: { cliente: Cliente; placeId: string; saudeCliente: number; perfilCliente: ColunaComparativo['perfil'] }) {
  const c = await places.comparativoDoCliente(await criarClienteServidor(), cliente, placeId, perfilCliente, saudeCliente, dataDeHoje(new Date())).catch(() => null)
  if (!c) {
    return (
      <Card title="Você contra os concorrentes">
        <p className="text-muted">Os concorrentes vêm do geogrid. Rode um na aba <Link href={`/gmn?cliente=${cliente.id}&aba=geogrid`} className="font-medium text-link hover:underline">Geogrid de ranking</Link> para descobrir quem disputa o top 3 com o cliente.</p>
      </Card>
    )
  }
  const COR = { bom: 'text-ok', atencao: 'text-warn', ruim: 'text-bad' } as Record<string, string>
  return (
    <Card title="Você contra os concorrentes">
      <p className="mb-2 text-xs text-muted">Os 3 que mais aparecem no top 3 de &quot;{c.palavra}&quot; · verde: o cliente ganha ou empata · vermelho: perde para todos</p>
      <Tabela rotulo="Comparativo" numeros={false} cabecalho={['Item', ...c.colunas]} linhas={c.linhas.map((l) => ({ id: l.rotulo, celulas: [l.rotulo, ...l.valores.map((v, i) => (i === 0 ? <strong key={i} className={COR[l.tomCliente] ?? ''}>{v}</strong> : v))] }))} />
    </Card>
  )
}

async function Geogrid({ cliente, placeId, varreduraId }: { cliente: Cliente; placeId: string; varreduraId: string }) {
  const sb = await criarClienteServidor()
  const [lista, monitores] = await Promise.all([places.varreduras(sb, cliente.id), places.monitoresDoCliente(sb, cliente.id)])
  const atual = lista.find((v) => v.id === varreduraId) ?? lista[0] ?? null
  const anterior = atual ? lista.find((v) => v.palavra === atual.palavra && v.em < atual.em) : undefined
  const concorrentes = atual ? concorrentesDaGrade(atual.pontos, placeId, 5) : []
  const lider = atual ? liderDaGrade(atual.pontos, placeId) : null
  const nomes = concorrentes.length || lider ? await places.resumoDosLugares(sb, [...new Set([...concorrentes.map((c) => c.id), ...(lider ? [lider.id] : [])])]).catch(() => new Map<string, places.LugarResumo>()) : new Map<string, places.LugarResumo>()
  const base = `/gmn?cliente=${cliente.id}&aba=geogrid`
  const delta = atual && anterior ? Math.round((anterior.metricas.posicaoMediaTotal - atual.metricas.posicaoMediaTotal) * 10) / 10 : null
  const serie = atual ? lista.filter((v) => v.palavra === atual.palavra).reverse() : []
  const dia = (em: string) => new Date(em).toLocaleDateString('pt-BR', { timeZone: 'America/Belem' })
  return (
    <>
      <Card title="Nova varredura">
        <p className="mb-2 text-xs text-muted"><NomeCliente nome={cliente.nome} /> · a posição do cliente no Google em cada ponto ao redor do endereço (dados da Places API: próximos do Maps, não idênticos)</p>
        <NovaVarredura clienteId={cliente.id} base={base} palavraInicial={atual?.palavra ?? ''} gradeInicial={atual?.grade} raioInicial={atual?.raioKm} />
      </Card>
      {!atual ? <Aviso>Nenhuma varredura ainda. Rode a primeira acima.</Aviso> : (
        <>
          <p className="flex flex-wrap items-center gap-2"><strong>&quot;{atual.palavra}&quot;</strong><span className="text-xs text-muted">{atual.grade}×{atual.grade} pontos · raio de {n(atual.raioKm)} km · {new Date(atual.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Belem' })}</span>
            <span className="ml-auto">{monitores.some((m) => m.palavra === atual.palavra) ? <span className="rounded bg-ok-bg px-2 py-1 text-xs font-semibold text-ok">Acompanhada toda segunda</span> : <BotaoMonitor clienteId={cliente.id} palavra={atual.palavra} grade={atual.grade} raioKm={atual.raioKm} ligado={false} />}</span></p>
          <Grid min="24rem">
            <Card title="Grade de posição">
              <div className="mx-auto max-w-xl"><MapaGrade centro={atual.centro} pontos={atual.pontos} rotulo={`Mapa de posições para ${atual.palavra}`} /></div>
              <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-faint">
                {([['#1f8a4c', '1–3'], ['#5cb85c', '4–5'], ['#d9c516', '6–7'], ['#f08a24', '8–10'], ['#d64545', '11–20'], ['#9b9a96', 'fora do top 20']] as const).map(([cor, r]) => <span key={r} className="inline-flex items-center gap-1"><span className="size-2.5 rounded-full" style={{ background: cor }} />{r}</span>)}
              </p>
            </Card>
            <Card title="Resumo da grade">
              <div className="flex flex-col gap-3">
                <Numeros itens={[
                  { rotulo: 'Posição média (onde aparece)', valor: atual.metricas.posicaoMedia === null ? '—' : `${n(atual.metricas.posicaoMedia)}º` },
                  { rotulo: 'Posição média geral', valor: `${n(atual.metricas.posicaoMediaTotal)}º`, extra: delta === null ? 'fora do top 20 conta como 21' : delta >= 0 ? `▲ ${n(delta)} vs a anterior` : `▼ ${n(-delta)} vs a anterior` },
                  { rotulo: 'Pontos no top 3', valor: `${n(atual.metricas.top3)}%`, extra: `em 1º lugar em ${n(pctPrimeiro(atual.pontos))}%${lider ? ` · líder: ${nomes.get(lider.id)?.nome ?? 'concorrente'} (${n(lider.pct)}%)` : ''}` },
                  { rotulo: 'Aparece em', valor: `${n(atual.metricas.encontrado)}%`, extra: `top 10 em ${n(atual.metricas.top10)}% dos pontos` },
                ]} />
                {serie.length >= 2 && <Grafico titulo="Posição média por varredura" rotulos={serie.map((v) => dia(v.em).slice(0, 5))} series={[{ name: 'Posição média (menor é melhor)', values: serie.map((v) => v.metricas.posicaoMediaTotal) }]} />}
              </div>
            </Card>
            <Card title="Quem aparece no top 3">
              <p className="mb-2 text-xs text-muted">Concorrentes mais frequentes nos {atual.metricas.pontos} pontos da grade</p>
              {concorrentes.length === 0 ? <p className="text-muted">Sem concorrentes no top 3.</p> : (
                <ul className="divide-y divide-line">
                  {concorrentes.map((c) => {
                    const l = nomes.get(c.id)
                    return (
                      <li key={c.id} className="flex items-center gap-2 py-2">
                        <span className="min-w-0 flex-1"><span className="block truncate font-semibold" title={l?.nome}>{l?.nome ?? 'Concorrente'}</span>{l?.nota != null && <span className="text-xs text-faint">★ {n(l.nota)} · {n(l.avaliacoes)} avaliações</span>}</span>
                        <span className="shrink-0 rounded bg-subtle px-2 py-0.5 text-xs font-semibold tabular-nums" title="Pontos em que aparece no top 3">{c.vezes}/{atual.metricas.pontos}</span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>
          </Grid>
        </>
      )}
      {monitores.length > 0 && (
        <Card title="Acompanhamento semanal">
          <p className="mb-2 text-xs text-muted">Toda segunda-feira a plataforma roda estas palavras e avisa no sino se a posição piorar</p>
          <ul className="divide-y divide-line">
            {monitores.map((m) => (
              <li key={m.palavra} className="flex flex-wrap items-center gap-3 py-1.5">
                <span className="min-w-0 flex-1 font-semibold">&quot;{m.palavra}&quot;</span>
                <span className="text-xs text-faint">{m.grade}×{m.grade} · {n(m.raioKm)} km</span>
                <BotaoMonitor clienteId={cliente.id} palavra={m.palavra} grade={m.grade} raioKm={m.raioKm} ligado />
              </li>
            ))}
          </ul>
        </Card>
      )}
      {lista.length > 0 && (
        <Card title="Varreduras anteriores">
          <Tabela rotulo="Varreduras anteriores" cabecalho={['Palavra (toque para abrir)', 'Quando', 'Grade', 'Raio', 'Posição média', 'Pontos no top 3']} linhas={lista.map((v) => ({ id: v.id, celulas: [
            <Link key="l" href={`${base}&varredura=${v.id}`} className={v.id === atual?.id ? 'font-semibold text-link' : 'hover:text-link hover:underline'}>&quot;{v.palavra}&quot;</Link>,
            dia(v.em), `${v.grade}×${v.grade}`, `${n(v.raioKm)} km`, `${n(v.metricas.posicaoMediaTotal)}º`, `${n(v.metricas.top3)}%`,
          ] }))} />
        </Card>
      )}
    </>
  )
}

async function Panorama({ clientes }: { clientes: Cliente[] }) {
  const sb = await criarClienteServidor()
  const hoje = dataDeHoje(new Date())
  const ligados = clientes.filter((c) => c.googlePlaceId)
  const linhas = await Promise.all(ligados.map(async (c) => {
    try {
      const d = await places.detalhesDoLugar(sb, c.googlePlaceId!)
      const ultima = (await places.varreduras(sb, c.id, 1))[0]
      return { c, d, saude: analisarSaude(d.perfil, hoje).nota, ultima }
    } catch (e) {
      return { c, erro: e instanceof Error ? e.message : 'erro' }
    }
  }))
  const sem = clientes.filter((c) => !c.googlePlaceId)
  const notas = linhas.flatMap((l) => ('erro' in l ? [] : [l.saude]))
  return (
    <>
      <Numeros itens={[
        { rotulo: 'Perfis ligados', valor: String(linhas.length) },
        { rotulo: 'Saúde média', valor: notas.length ? `${Math.round(notas.reduce((a, b) => a + b, 0) / notas.length)}%` : '—' },
        { rotulo: 'Sem perfil ligado', valor: String(sem.length) },
      ]} />
      {linhas.length === 0 ? <Card><EmptyState title="Nenhum perfil ligado" text="Escolha um cliente na caixa seletora para ligar o perfil do Google." /></Card> : (
        <Tabela rotulo="Perfis de todos os clientes" cabecalho={['Cliente', 'Nota', 'Avaliações', 'Saúde do perfil', 'Último geogrid']} linhas={linhas.map((l) => ({
          id: l.c.id,
          ordem: 'erro' in l ? [l.c.nome, 0, 0, 0] : [l.c.nome, l.d.nota ?? 0, l.d.avaliacoes, l.saude],
          celulas: [<NomeCliente key="c" nome={l.c.nome} href={`/gmn?cliente=${l.c.id}`} />, ...('erro' in l ? [<span key="e" className="text-bad">{l.erro}</span>, '', '', ''] : [
            l.d.nota === null ? '—' : `★ ${n(l.d.nota)}`, n(l.d.avaliacoes), <Selo key="s" nota={l.saude} />,
            l.ultima ? <Link key="g" href={`/gmn?cliente=${l.c.id}&aba=geogrid`} className="hover:underline">&quot;{l.ultima.palavra}&quot; · média {n(l.ultima.metricas.posicaoMediaTotal)}º · top 3 em {n(l.ultima.metricas.top3)}%</Link> : '—',
          ])],
        }))} />
      )}
      {sem.length > 0 && <p className="text-xs text-faint">Sem perfil do Google ligado: {sem.map((c, i) => <span key={c.id}>{i > 0 && ', '}<NomeCliente nome={c.nome} href={`/gmn?cliente=${c.id}`} /></span>)}.</p>}
    </>
  )
}

async function Prospeccao({ busca, lugar, base }: { busca: string; lugar: string; base: string }) {
  const sb = await criarClienteServidor()
  let lista: places.LugarResumo[] = []
  let erro: unknown = null
  if (busca.trim().length >= 3) lista = await places.buscarLugares(busca.trim().slice(0, 120)).catch((e) => { erro = e; return [] })
  let analise: { d: places.Detalhes; nota: number; itens: ItemSaude[] } | null = null
  if (lugar) {
    try {
      const d = await places.detalhesDoLugar(sb, lugar)
      analise = { d, ...analisarSaude(d.perfil, dataDeHoje(new Date())) }
    } catch (e) {
      erro = e
    }
  }
  const comBusca = `${base}&busca=${encodeURIComponent(busca)}`
  return (
    <>
      <Card title="Buscar leads no Google">
        <p className="mb-2 text-xs text-muted">Negócios de um segmento numa cidade, com nota e avaliações: os de perfil fraco são oportunidade</p>
        <form action="/gmn" className="flex flex-wrap gap-2">
          {base.includes('cliente=') && <input type="hidden" name="cliente" value={new URLSearchParams(base.split('?')[1]).get('cliente') ?? ''} />}
          <input type="hidden" name="aba" value="prospeccao" />
          <input name="busca" defaultValue={busca} className="h-8 min-w-60 flex-1 rounded-lg border border-line-strong bg-surface px-2.5" placeholder="ex.: clínica odontológica em Belém" aria-label="Segmento e cidade" />
          <button type="submit" className="h-8 rounded-lg border border-action bg-action px-3 font-medium text-white">Buscar</button>
        </form>
      </Card>
      {erro ? <Erro e={erro} /> : null}
      {analise && (
        <Grid min="24rem">
          <Card title={`Pré-análise: ${analise.d.nome}`}>
            <div className="flex flex-col gap-3">
              <p className="text-xs text-muted">Pelo que o Google mostra publicamente</p>
              <Placar nota={analise.nota} itens={analise.itens} />
              <ItensSaude itens={analise.itens} />
              <div className="rounded-lg border border-line bg-subtle p-3">
                <div className="flex items-center justify-between gap-2"><p className="font-semibold">Texto para a abordagem</p><CopiarTexto texto={textoProposta(analise.d.nome, analise)} rotulo="Copiar" /></div>
                <pre className="mt-1 whitespace-pre-wrap font-sans text-xs text-muted">{textoProposta(analise.d.nome, analise)}</pre>
              </div>
            </div>
          </Card>
          <CartaoLugar d={analise.d} />
        </Grid>
      )}
      {lista.length > 0 && (
        <Card title={`${lista.length} negócios encontrados`}>
          <p className="mb-2 text-xs text-muted">&quot;{busca}&quot; · os de nota mais baixa e menos avaliações primeiro</p>
          <Tabela rotulo="Negócios encontrados" cabecalho={['Negócio', 'Nota', 'Avaliações', 'Contato', 'Ação']} linhas={[...lista].sort((a, b) => (a.nota ?? 0) * Math.log10(a.avaliacoes + 10) - (b.nota ?? 0) * Math.log10(b.avaliacoes + 10)).map((l) => ({
            id: l.id, ordem: [l.nome, l.nota ?? 0, l.avaliacoes],
            celulas: [
              <span key="n" className="block max-w-80"><strong className="block truncate">{l.nome}</strong><span className="block truncate text-xs text-faint" title={l.endereco}>{l.categoria ? `${l.categoria} · ` : ''}{l.endereco}</span></span>,
              <span key="t" className={l.nota !== null && l.nota < 4 ? 'font-semibold text-bad' : ''}>{l.nota === null ? '—' : `★ ${n(l.nota)}`}</span>,
              <span key="a" className={l.avaliacoes < 30 ? 'font-semibold text-warn' : ''}>{n(l.avaliacoes)}</span>,
              <span key="c">{l.telefone ?? '—'}{!l.site && <span className="ml-1 text-warn">· sem site</span>}</span>,
              <Link key="p" href={`${comBusca}&lugar=${encodeURIComponent(l.id)}`} className="font-medium text-link hover:underline">Pré-análise</Link>,
            ],
          }))} />
        </Card>
      )}
    </>
  )
}
