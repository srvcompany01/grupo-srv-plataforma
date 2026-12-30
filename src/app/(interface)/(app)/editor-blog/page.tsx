import { ContextoMarca } from '@/componentes/blog/ContextoMarca'
import { GerenciarAutores } from '@/componentes/blog/GerenciarAutores'
import { somarDias } from '@/dominio/agenda'
import { dataDeHoje } from '@/dominio/filtros'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { CAMPOS_MARCA, autores, contextoMarca, desempenho, inscritos, postsDaEquipe } from '@/servicos/blog'
import { Card, EmptyState } from '@/components/ui/states'
import { TelaBlog } from './TelaBlog'

const quando = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Belem' })

/** Área da equipe para o blog público (www.gruposrv.com.br/blog): artigos, autores e inscritos da newsletter. */
export default async function EditorBlog() {
  await exigirEquipe()
  const sb = await criarClienteServidor()
  const agora = new Date()
  const hoje = dataDeHoje(agora)
  const [posts, listaAutores, lista, marca, numeros] = await Promise.all([postsDaEquipe(sb), autores(sb), inscritos(sb), contextoMarca(), desempenho(sb, somarDias(hoje, -90))])
  const situacao = (p: (typeof posts)[number]) => (p.status === 'rascunho' ? 'Rascunho' : p.status === 'revisao' ? 'Em revisão' : p.publicadoEmBruto && new Date(p.publicadoEmBruto) > agora ? 'Agendado' : 'Publicado')
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '—')
  const publicados = posts.filter((p) => situacao(p) === 'Publicado')
  const linhas = posts.map((p) => {
    const s = situacao(p)
    const d = numeros.get(p.id)
    const atrasada = !!p.revisarEm && p.revisarEm <= hoje
    return {
      id: p.id, titulo: p.titulo, atrasada, categoria: p.categoria ? { nome: p.categoria.nome, cor: p.categoria.cor } : null, situacao: s,
      detalhe: `${p.palavraChave ? `Palavra-chave: ${p.palavraChave}` : 'Sem palavra-chave'}${p.pilar ? ' · Guia completo' : ''}${p.revisado ? ' · ✓ revisado' : ''}${atrasada || !p.revisarEm ? '' : ` · revisar em ${p.revisarEm.split('-').reverse().join('/')}`}`,
      data: p.publicadoEmBruto && s !== 'Rascunho' ? quando.format(new Date(p.publicadoEmBruto)) : '—', ordem: p.publicadoEmBruto ?? '',
      visitas: p.visitas, leitura: d ? pct(d.rolagem['50'], d.visitas) : '—', taxa: d ? pct(d.cliquesCta + d.cliquesCta2, d.visitas) : '—',
    }
  })
  const n = (v: number) => v.toLocaleString('pt-BR')
  const resumo = `${n(publicados.length)} publicados · ${n(posts.length - publicados.length)} rascunhos e agendados · ${n(publicados.reduce((s, p) => s + p.visitas, 0))} visitas · ${n([...numeros.values()].reduce((s, d) => s + d.cliquesCta + d.cliquesCta2, 0))} cliques no CTA (90 dias) · ${n(lista.length)} inscritos na newsletter. Publicado com data futura = agendado.`
  return (
    <div className="page-shell">
      <TelaBlog
        linhas={linhas}
        resumo={resumo}
        autores={<Card title="Autores"><p className="mb-2 text-xs text-muted">Quem assina os artigos: nome, cargo e uma bio curta mostram experiência (o Google valoriza)</p><GerenciarAutores autores={listaAutores} /></Card>}
        marca={<Card title="Contexto da marca"><p className="mb-2 text-xs text-muted">Usado pela IA ao escrever e nos dados da empresa que o Google e as IAs leem. Também define se robôs que só treinam IA podem ler o blog.</p><ContextoMarca inicial={marca} campos={CAMPOS_MARCA} /></Card>}
        news={
          <Card title="Newsletter" action={lista.length > 0 ? <a href="/editor-blog/inscritos.csv" className="font-medium text-link hover:underline">Baixar CSV</a> : undefined}>
            {lista.length === 0 ? <EmptyState title="Ninguém se inscreveu ainda" text="Os inscritos pelo blog aparecem aqui." /> : (
              <ul className="max-h-96 divide-y divide-line overflow-y-auto">
                {lista.slice(0, 100).map((i) => <li key={i.email} className="flex justify-between gap-2 py-1.5"><span className="truncate">{i.nome ? `${i.nome} · ` : ''}{i.email}</span><span className="shrink-0 text-xs text-faint">{quando.format(new Date(i.em)).slice(0, 8)}</span></li>)}
              </ul>
            )}
          </Card>
        }
      />
    </div>
  )
}
