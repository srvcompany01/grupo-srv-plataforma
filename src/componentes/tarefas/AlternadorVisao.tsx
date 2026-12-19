import { Plus } from 'lucide-react'
import Link from 'next/link'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/componentes/ui/dropdown-menu'
import { type Filtros, type VisaoTarefas } from '@/dominio/filtros'
import { enderecoDaVisao } from '@/dominio/visao-salva'
import { IconeVisao } from './IconesVisao'

const OPCOES: Record<VisaoTarefas, { rotulo: string }> = {
  lista: { rotulo: 'Lista' },
  calendario: { rotulo: 'Calendário' },
  kanban: { rotulo: 'Quadro' },
  tabela: { rotulo: 'Tabela' },
  galeria: { rotulo: 'Galeria' },
  cronograma: { rotulo: 'Linha do tempo' },
  carga: { rotulo: 'Carga de trabalho' },
  atividade: { rotulo: 'Atividade' },
  painel: { rotulo: 'Painel' },
  documentos: { rotulo: 'Documentos' },
}

export function AlternadorVisao({
  caminho,
  filtros,
  visoes = ['lista', 'kanban'],
  abas = false,
}: {
  caminho: string
  filtros: Filtros
  visoes?: VisaoTarefas[]
  abas?: boolean
}) {
  const href = (visao: VisaoTarefas) => enderecoDaVisao(caminho, { ...filtros, visao })
  const aba = (visao: VisaoTarefas) => {
    const { rotulo } = OPCOES[visao]
    return (
    <Link
      key={visao}
      href={href(visao)}
      scroll={false}
      aria-current={filtros.visao === visao ? 'page' : undefined}
      className={abas ? 'aba' : undefined}
    >
      <IconeVisao visao={visao} />
      {rotulo}
    </Link>
    )
  }
  // O Canal é o chat da própria lista (a rota cria o canal na primeira vez). Uma barrinha separa o Canal dos tipos de visualização.
  const listaId = caminho.startsWith('/listas/') ? caminho.split('/')[2] : null
  return (
    <nav role="tablist" className={abas ? 'abas min-w-0 px-2.5' : 'segmentos'}>
      {abas && listaId && (
        <>
          <Link href={`/listas/${listaId}/canal`} className="aba"><IconeVisao visao="canal" />Canal</Link>
          <div aria-hidden="true" style={{ width: 1, height: 16, background: 'var(--border)', margin: '10px 4px', flex: 'none' }} />
        </>
      )}
      {visoes.map(aba)}
      {abas && <div aria-hidden="true" style={{ width: 1, height: 16, background: 'var(--border)', margin: '10px 4px', flex: 'none' }} />}
      {abas && (
        <DropdownMenu>
          <DropdownMenuTrigger className="botao botao-fantasma botao-mini self-center">
            <Plus className="h-4 w-4" /> Visualização
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-44">
            {(Object.keys(OPCOES) as VisaoTarefas[]).map((visao) => {
              const { rotulo } = OPCOES[visao]
              return <DropdownMenuItem key={visao} asChild><Link href={href(visao)} scroll={false}><IconeVisao visao={visao} />{rotulo}</Link></DropdownMenuItem>
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </nav>
  )
}
