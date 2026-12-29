'use client'

import { ChipCliente } from '@/componentes/NomeCliente'
import { Check, ChevronLeft, Settings2, Tag } from 'lucide-react'
import { SeletorDeCor } from '@/components/ui/seletor-cor'
import { definirAparenciaAcao } from '@/acoes/aparencia'
import { estiloPreenchido, type Aparencia } from '@/dominio/aparencia'
import { aparenciaDe, guardarAparencia } from '@/lib/aparencia'
import { useState, useTransition } from 'react'
import { atualizarTagCliente, definirTagClienteDaTarefa } from '@/acoes/tags-clientes'
import { Popover, PopoverContent, PopoverTrigger } from '@/componentes/ui/popover'
import { avisar } from './avisar'
import styles from './SeletorTagCliente.module.css'

export type TagCliente = { id: string; nome: string; cor: string }

const COR_HEX = /^#[0-9a-f]{6}$/i

function Chip({ tag, efeito }: { tag: TagCliente; compacto?: boolean; efeito?: Aparencia | null }) {
  // Redesign 2026: cliente = bolinha (iniciais sobre a cor da tag) + pílula com o nome em negrito azul.
  const cor = COR_HEX.test(tag.cor) ? tag.cor : undefined
  const aparencia = efeito === undefined ? aparenciaDe(`cliente:${tag.id}`) : efeito
  return <ChipCliente nome={tag.nome} cor={cor} estilo={cor && aparencia ? estiloPreenchido(cor, aparencia, false) : undefined} />
}

/** Tag de cliente da tarefa (opcional). Alterar em qualquer linha atualiza a mãe e todas as subtarefas. */
export function SeletorTagCliente({ tarefaId, atual: atualOuNulo, opcoes = [], podeGerir = false, compacto = false }: {
  tarefaId: string
  atual: TagCliente | null
  opcoes?: TagCliente[]
  podeGerir?: boolean
  /** Aparência enxuta das linhas da Lista. */
  compacto?: boolean
}) {
  const atual: TagCliente = atualOuNulo ?? { id: '', nome: 'Sem cliente', cor: '#87909e' }
  const [aberto, setAberto] = useState(false)
  const [configurando, setConfigurando] = useState(false)
  const [nome, setNome] = useState(atual.nome)
  const [cor, setCor] = useState(atual.cor)
  const [efeito, setEfeito] = useState<Aparencia | null>(null)
  const [pendente, iniciar] = useTransition()
  const editavel = podeGerir && opcoes.length > 0

  if (!editavel) return atualOuNulo ? <Chip tag={atual} compacto={compacto} /> : <span>—</span>

  const abrirConfiguracao = () => {
    setNome(atual.nome)
    setCor(atual.cor)
    setEfeito(aparenciaDe(`cliente:${atual.id}`) ?? null)
    setConfigurando(true)
  }

  const selecionar = (clienteId: string | null) => {
    if ((clienteId ?? '') === atual.id) return
    iniciar(async () => {
      if (avisar(await definirTagClienteDaTarefa(tarefaId, clienteId), true)) setAberto(false)
    })
  }

  const salvar = () => {
    iniciar(async () => {
      if (!avisar(await atualizarTagCliente(atual.id, nome, cor), true)) return
      const chave = `cliente:${atual.id}`
      if (JSON.stringify(aparenciaDe(chave) ?? null) !== JSON.stringify(efeito)) {
        if (avisar(await definirAparenciaAcao(chave, efeito), true)) guardarAparencia(chave, efeito)
      }
      setConfigurando(false)
      setAberto(false)
    })
  }

  return (
    <Popover open={aberto} onOpenChange={(valor) => { setAberto(valor); if (!valor) setConfigurando(false) }}>
      <PopoverTrigger asChild>
        <button type="button" className={styles.trigger} aria-label={`Tag do cliente: ${atual.nome}`} title={`${atual.nome} · Alterar tag de cliente`}>
          {atualOuNulo ? <Chip tag={atual} compacto={compacto} /> : <span><Tag /> Cliente</span>}
        </button>
      </PopoverTrigger>
      <PopoverContent className={styles.panel} align="start" sideOffset={7}>
        {configurando ? (
          <div>
            <div className={styles.header}>
              <button type="button" onClick={() => setConfigurando(false)} aria-label="Voltar para as tags"><ChevronLeft /></button>
              <div><p>Configurar tag</p><p>A alteração vale em toda a plataforma</p></div>
              <Chip tag={{ ...atual, nome: nome || atual.nome, cor: COR_HEX.test(cor) ? cor : atual.cor }} efeito={efeito} />
            </div>
            <div>
              <label>
                Nome da tag
                <input value={nome} onChange={(evento) => setNome(evento.target.value)} maxLength={80} />
              </label>
              <SeletorDeCor cor={COR_HEX.test(cor) ? cor : atual.cor} aparencia={efeito} aoMudar={(c, a) => { setCor(c); setEfeito(a) }} />
              <button className={styles.save} type="button" onClick={salvar} disabled={pendente || !nome.trim() || !COR_HEX.test(cor)}>{pendente ? 'Salvando…' : 'Salvar configuração'}</button>
            </div>
          </div>
        ) : (
          <div>
            <div className={styles.header}>
              <div><p>Tag do cliente</p><p>Atualiza a tarefa-mãe e todas as subtarefas</p></div>
              {atualOuNulo && <button type="button" onClick={abrirConfiguracao} aria-label="Configurar nome e cor da tag" title="Configurar tag"><Settings2 /></button>}
            </div>
            <div className={styles.options}>
              <button type="button" disabled={pendente || !atualOuNulo} onClick={() => selecionar(null)}>
                <span />
                <span>Sem cliente</span>
                {!atualOuNulo && <Check />}
              </button>
              {opcoes.map((tag) => (
                <button key={tag.id} type="button" disabled={pendente} onClick={() => selecionar(tag.id)}>
                  <span style={{ backgroundColor: tag.cor, boxShadow: `0 0 0 1px ${tag.cor}55` }} />
                  <span>{tag.nome}</span>
                  {tag.id === atual.id && <Check style={{ color: tag.cor }} />}
                </button>
              ))}
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
