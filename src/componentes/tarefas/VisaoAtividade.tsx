import Link from 'next/link'
import { Cartao, Vazio } from '@/componentes/ui/blocos'
import { descreverAtividade, type NomesAtividade } from '@/dominio/atividade'
import { formatarDataAtividade } from '@/dominio/formatar'
import type { ItemAtividadeLista } from '@/servicos/tarefas'

/** Atividade: o que mudou nas tarefas desta lista, do mais recente para o mais antigo (últimos 200 eventos). */
export function VisaoAtividade({ itens, nomes }: { itens: ItemAtividadeLista[]; nomes: NomesAtividade }) {
  return (
    <Cartao titulo="Atividade da lista">
      {itens.length === 0 ? <Vazio titulo="Nenhuma atividade ainda" texto="O que mudar nas tarefas desta lista aparece aqui." /> : (
        <ol className="-my-2 divide-y divide-line">
          {itens.map((a) => (
            <li key={a.id} className="flex items-start gap-2 py-2">
              <span className="min-w-0 flex-1">{descreverAtividade(a, nomes)} em <Link href={`/tarefas/${a.tarefaId}`} scroll={false} className="text-link hover:underline">{a.tarefaTitulo}</Link></span>
              <span className="shrink-0 text-xs text-faint">{formatarDataAtividade(new Date(a.criadoEm))}</span>
            </li>
          ))}
        </ol>
      )}
    </Cartao>
  )
}
