'use client'

import '@/app/(app)/listas/lista.css'
import { PainelCampos } from './PainelCampos'
import { EVENTO_ABRIR_COLUNAS } from '@/dominio/eventos-lista'
import { useConfirmar } from '@/componentes/ConfirmarProvider'
import { Archive, ArrowLeftToLine, ArrowRightToLine, ChevronDown, ChevronRight, Copy, EyeOff, MoveHorizontal, Plus, Settings2, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, useTransition, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { arquivarCampoGestaoAcao } from '@/app/(app)/config/campos/acoes'
import { arquivarTarefasAcao, duplicarTarefasAcao } from '@/app/(app)/tarefas/acoes'
import { IconeVisual } from '@/componentes/IconeVisual'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/componentes/ui/dropdown-menu'
import { Vazio } from '@/componentes/ui/blocos'
import type { GrupoTarefas } from '@/dominio/agrupamento'
import {
  COLUNAS_BASE, COLUNAS_PADRAO, colunasVisiveis, CONFIG_COLUNAS_VAZIA, idBruto, LIMITE_CAMPO, mostrarColuna, moverColuna, ocultarColuna, visivel,
  type ConfigColunas, type LimiteColuna,
} from '@/dominio/colunas-lista'
import type { DefinicaoCampo } from '@/dominio/personalizacao'
import { campoDaFaixa, interpretarColagem, planejarColagem, textoParaValor, valorParaTexto } from '@/dominio/faixa-celulas'
import { ROTULO_PRIORIDADE, type No, type TarefaResumo } from '@/dominio/tarefas'
import { salvarCelulasAcao } from '@/app/(app)/acoes-campos'
import { AlterarColunaEmLote } from './AlterarColunaEmLote'
import { avisar } from './avisar'
import { linhasVisiveis, useFaixaDeCelulas } from './usarFaixaDeCelulas'
import { ConfigurarCampo } from './ConfigurarCampo'
import { EditarCamposEmLote } from './EditarCamposEmLote'
import { EtiquetaGrupo } from './EtiquetaGrupo'
import { LinhaTarefa, gradeDaLista, larguraDaColuna, type Contexto } from './LinhaTarefa'
import { NovaTarefa } from './NovaTarefa'

export type Grupo = GrupoTarefas

type Arraste = { id: string; inicioX: number; larguraInicial: number; minima: number; maxima: number; pointerId: number }

const limitar = (valor: number, minima: number, maxima: number) => Math.min(maxima, Math.max(minima, Math.round(valor)))

function tarefasEmProfundidade(tarefas: No<TarefaResumo>[]): No<TarefaResumo>[] {
  return tarefas.flatMap((tarefa) => [tarefa, ...tarefasEmProfundidade(tarefa.filhos)])
}

function limiteDaColuna(id: string, campos: DefinicaoCampo[]): LimiteColuna {
  const base = COLUNAS_BASE.find((coluna) => coluna.id === id)
  if (base) return base
  return campos.some((campo) => `campo:${campo.id}` === id) ? LIMITE_CAMPO : { ...LIMITE_CAMPO, minima: 100 }
}

function CabecalhoColuna({ children, colunaId, onPointerDown, onPointerMove, onPointerUp, onKeyDown, onReset }: {
  children: ReactNode
  colunaId: string
  onPointerDown: (id: string, evento: PointerEvent<HTMLButtonElement>) => void
  onPointerMove: (evento: PointerEvent<HTMLButtonElement>) => void
  onPointerUp: (evento: PointerEvent<HTMLButtonElement>) => void
  onKeyDown: (id: string, evento: KeyboardEvent<HTMLButtonElement>) => void
  onReset: (id: string) => void
}) {
  return (
    <span className="ls-cab-col">
      <span>{children}</span>
      <button
        type="button"
        role="separator"
        className="ls-redim"
        aria-orientation="vertical"
        aria-label={`Redimensionar coluna ${typeof children === 'string' ? children : colunaId}`}
        title="Arraste para redimensionar. Duplo clique restaura a largura."
        onPointerDown={(evento) => onPointerDown(colunaId, evento)}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={() => onReset(colunaId)}
        onKeyDown={(evento) => onKeyDown(colunaId, evento)}
      />
    </span>
  )
}

export function VisaoLista({ grupos, ctx, criarEm, euId, chaveLarguras }: { grupos: Grupo[]; ctx: Contexto; criarEm?: string; euId: string; chaveLarguras?: string }) {
  const [fechados, setFechados] = useState<Set<string>>(new Set())
  /** Grupo em que o "+" abriu a criação rápida. */
  const [criandoEm, setCriandoEm] = useState<string | null>(null)
  const [selecionadas, setSelecionadas] = useState<Set<string>>(new Set())
  const [excluindo, iniciarExclusao] = useTransition()
  const confirmar = useConfirmar()
  const [larguras, setLarguras] = useState<Record<string, number>>({})
  const largurasRef = useRef(larguras)
  const raiz = useRef<HTMLDivElement>(null)
  const ultimaMarcada = useRef<string | null>(null)
  const arrasteRef = useRef<Arraste | null>(null)
  const [configurando, setConfigurando] = useState<string | null>(null)
  const [novoCampo, setNovoCampo] = useState(false)
  useEffect(() => {
    const abrir = () => setNovoCampo(true)
    window.addEventListener(EVENTO_ABRIR_COLUNAS, abrir)
    return () => window.removeEventListener(EVENTO_ABRIR_COLUNAS, abrir)
  }, [])
  const [config, setConfig] = useState<ConfigColunas>(CONFIG_COLUNAS_VAZIA)
  const campos = useMemo(() => ctx.camposPersonalizados ?? [], [ctx.camposPersonalizados])
  const chaveStorage = chaveLarguras ? `srv:list-columns:v1:${chaveLarguras}` : null
  const chaveCampos = chaveLarguras ? `srv:list-fields:v1:${chaveLarguras}` : null
  // A visibilidade na lista é independente da tarefa: ocultar aqui não remove o campo da tarefa.
  const colunas = useMemo(() => colunasVisiveis(campos.map((campo) => campo.id), config), [campos, config])
  const camposPorColuna = useMemo(() => new Map(campos.map((campo) => [`campo:${campo.id}`, campo])), [campos])
  /** Colunas que a pessoa ocultou. As nativas opcionais ficam no painel Colunas. */
  const colunasFora = [
    ...COLUNAS_PADRAO.filter((c) => c.padrao && !visivel(c.id, config)).map((c) => ({ id: c.id, nome: c.nome, campo: undefined })),
    ...campos.filter((campo) => !visivel(campo.id, config)).map((campo) => ({ id: campo.id, nome: campo.nome, campo })),
  ]
  const tarefas = useMemo(() => grupos.flatMap((grupo) => tarefasEmProfundidade(grupo.tarefas)), [grupos])
  const idsTarefas = useMemo(() => tarefas.map((tarefa) => tarefa.id), [tarefas])
  const todasSelecionadas = idsTarefas.length > 0 && idsTarefas.every((id) => selecionadas.has(id))

  useEffect(() => {
    if (!chaveStorage) return
    let quadro = 0
    try {
      const salvas = JSON.parse(localStorage.getItem(chaveStorage) ?? '{}') as Record<string, unknown>
      const validas = Object.fromEntries(Object.entries(salvas).filter(([, valor]) => typeof valor === 'number' && Number.isFinite(valor))) as Record<string, number>
      quadro = requestAnimationFrame(() => {
        largurasRef.current = validas
        setLarguras(validas)
      })
    } catch {
      localStorage.removeItem(chaveStorage)
    }
    return () => cancelAnimationFrame(quadro)
  }, [chaveStorage])

  useEffect(() => {
    if (!chaveCampos) return
    let quadro = 0
    try {
      const salva = JSON.parse(localStorage.getItem(chaveCampos) ?? 'null') as Partial<ConfigColunas> | null
      const lista = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
      if (salva) quadro = requestAnimationFrame(() => setConfig({ ocultas: lista(salva.ocultas), mostrar: lista(salva.mostrar), ordem: lista(salva.ordem) }))
    } catch {
      localStorage.removeItem(chaveCampos)
    }
    return () => cancelAnimationFrame(quadro)
  }, [chaveCampos])

  const atualizarColunas = (proxima: ConfigColunas) => {
    setConfig(proxima)
    if (chaveCampos) localStorage.setItem(chaveCampos, JSON.stringify(proxima))
  }
  /** Os `id` abaixo são ids brutos: o da coluna nativa ou o do campo, sem o prefixo `campo:`. */
  const ocultarCampo = (id: string) => atualizarColunas(ocultarColuna(config, id))
  const mostrarCampo = (id: string) => atualizarColunas(mostrarColuna(config, id))
  const moverCampo = (id: string, para: 'inicio' | 'final') => atualizarColunas(moverColuna(config, colunas, id, para))
  const alternarColuna = (id: string) => (visivel(id, config) ? ocultarCampo(id) : mostrarCampo(id))

  const arquivarCampo = async (id: string, nome: string) => {
    if (!(await confirmar({ titulo: `Arquivar "${nome}"?`, descricao: 'Ele some das listas, mas os valores já preenchidos nas tarefas são preservados.', confirmar: 'Arquivar', perigo: true }))) return
    void arquivarCampoGestaoAcao(id).then((r) => avisar(r, true))
  }

  const aplicarLargura = (id: string, largura: number) => {
    const limite = limiteDaColuna(id, campos)
    const proximas = { ...largurasRef.current, [id]: limitar(largura, limite.minima, limite.maxima) }
    largurasRef.current = proximas
    setLarguras(proximas)
  }

  const persistir = () => {
    if (chaveStorage) localStorage.setItem(chaveStorage, JSON.stringify(largurasRef.current))
  }

  const iniciarRedimensionamento = (id: string, evento: PointerEvent<HTMLButtonElement>) => {
    const limite = limiteDaColuna(id, campos)
    // Nome começa flexível: o ponto de partida do arrasto é a largura que ele tem na tela agora.
    const medida = id === 'nome' && largurasRef.current.nome == null ? evento.currentTarget.parentElement?.getBoundingClientRect().width : undefined
    arrasteRef.current = { id, inicioX: evento.clientX, larguraInicial: medida ? Math.round(medida) : larguraDaColuna(id, largurasRef.current), minima: limite.minima, maxima: limite.maxima, pointerId: evento.pointerId }
    evento.currentTarget.setPointerCapture(evento.pointerId)
    evento.preventDefault()
  }

  const moverRedimensionamento = (evento: PointerEvent<HTMLButtonElement>) => {
    const arraste = arrasteRef.current
    if (!arraste || arraste.pointerId !== evento.pointerId) return
    aplicarLargura(arraste.id, limitar(arraste.larguraInicial + evento.clientX - arraste.inicioX, arraste.minima, arraste.maxima))
  }

  const finalizarRedimensionamento = (evento: PointerEvent<HTMLButtonElement>) => {
    if (arrasteRef.current?.pointerId !== evento.pointerId) return
    arrasteRef.current = null
    if (evento.currentTarget.hasPointerCapture(evento.pointerId)) evento.currentTarget.releasePointerCapture(evento.pointerId)
    persistir()
  }

  const redimensionarComTeclado = (id: string, evento: KeyboardEvent<HTMLButtonElement>) => {
    if (evento.key !== 'ArrowLeft' && evento.key !== 'ArrowRight') return
    evento.preventDefault()
    aplicarLargura(id, larguraDaColuna(id, largurasRef.current) + (evento.key === 'ArrowRight' ? 16 : -16))
    persistir()
  }

  const restaurarLargura = (id: string) => {
    const proximas = { ...largurasRef.current }
    delete proximas[id]
    largurasRef.current = proximas
    setLarguras(proximas)
    if (chaveStorage) localStorage.setItem(chaveStorage, JSON.stringify(proximas))
  }

  const alternar = (id: string) => {
    const novo = new Set(fechados)
    if (novo.has(id)) novo.delete(id)
    else novo.add(id)
    setFechados(novo)
  }
  const alternarSelecao = (id: string, selecionada: boolean, intervalo = false) => {
    const ancora = ultimaMarcada.current
    ultimaMarcada.current = id
    // Shift: usa a ordem em que as linhas aparecem na tela (só as visíveis), de um clique ao outro.
    const visiveis = intervalo && ancora ? [...(raiz.current?.querySelectorAll<HTMLInputElement>('input[data-tarefa-id]') ?? [])].map((c) => c.dataset.tarefaId as string) : []
    const de = visiveis.indexOf(ancora ?? '')
    const ate = visiveis.indexOf(id)
    const afetadas = de >= 0 && ate >= 0 ? visiveis.slice(Math.min(de, ate), Math.max(de, ate) + 1) : [id]
    setSelecionadas((atuais) => {
      const proximas = new Set(atuais)
      for (const alvo of afetadas) {
        if (selecionada) proximas.add(alvo)
        else proximas.delete(alvo)
      }
      return proximas
    })
  }
  const alternarTodas = () => setSelecionadas(todasSelecionadas ? new Set() : new Set(idsTarefas))
  const alternarGrupo = (ids: string[], marcar: boolean) =>
    setSelecionadas((atuais) => {
      const proximas = new Set(atuais)
      for (const id of ids) if (marcar) proximas.add(id); else proximas.delete(id)
      return proximas
    })
  const idsRaizSelecionados = () => {
    const paiPorId = new Map(tarefas.map((tarefa) => [tarefa.id, tarefa.paiId]))
    return [...selecionadas].filter((id) => {
      let pai = paiPorId.get(id)
      while (pai) {
        if (selecionadas.has(pai)) return false
        pai = paiPorId.get(pai)
      }
      return true
    })
  }
  const duplicarSelecionadas = () =>
    iniciarExclusao(async () => {
      if (avisar(await duplicarTarefasAcao(idsRaizSelecionados()), true)) setSelecionadas(new Set())
    })
  const excluirSelecionadas = async () => {
    const quantidade = selecionadas.size
    if (!quantidade || !(await confirmar({ titulo: `Excluir ${quantidade} ${quantidade === 1 ? 'tarefa' : 'tarefas'}?`, descricao: 'As subtarefas relacionadas também serão removidas da visualização.', confirmar: 'Excluir', perigo: true }))) return
    iniciarExclusao(async () => {
      if (!avisar(await arquivarTarefasAcao(idsRaizSelecionados()), true)) return
      setSelecionadas(new Set())
    })
  }
  // ---- Seleção de células por arrasto (como planilha) ----
  const colunasDaFaixa = useMemo(() => ['nome', ...colunas], [colunas])
  const { definirRaiz, faixa, setFaixa } = useFaixaDeCelulas(colunasDaFaixa)
  const [alterandoColuna, setAlterandoColuna] = useState(false)
  const [gravandoFaixa, iniciarFaixa] = useTransition()
  const tarefaPorId = useMemo(() => new Map(tarefas.map((t) => [t.id, t])), [tarefas])
  const faixaSets = useMemo(() => (faixa ? { linhas: new Set(faixa.linhas), colunas: new Set(faixa.colunas) } : null), [faixa])
  const campoDaColuna = (coluna: string) => camposPorColuna.get(coluna)
  const uniaColuna = faixa && faixa.colunas.length === 1 ? campoDaColuna(faixa.colunas[0]) : undefined
  const camposNaFaixa = faixa ? faixa.colunas.filter((c) => { const d = campoDaColuna(c); return d && campoDaFaixa(d) }) : []

  const textoDaCelula = (tarefaId: string, coluna: string): string => {
    const t = tarefaPorId.get(tarefaId)
    if (!t) return ''
    const def = campoDaColuna(coluna)
    if (def) return valorParaTexto(def, t.camposPersonalizados?.[def.id], ctx.equipe)
    switch (coluna) {
      case 'nome': return t.titulo
      case 'prazo': return t.prazo ? t.prazo.split('-').reverse().join('/') : ''
      case 'prioridade': return ROTULO_PRIORIDADE[t.prioridade]
      case 'responsavel': return t.responsaveis.map((p) => p.nome).join(', ')
      case 'status': return ctx.statusPorLista[t.listaId]?.find((x) => x.id === t.statusId)?.nome ?? ''
      case 'tagcliente': return t.clienteNome ?? ''
      case 'etiquetas': return t.tags.map((x) => x.nome).join(', ')
      default: return ''
    }
  }
  const copiarFaixa = (evento?: ClipboardEvent) => {
    if (!faixa) return
    const texto = faixa.linhas.map((l) => faixa.colunas.map((c) => textoDaCelula(l, c).replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\n')
    if (evento?.clipboardData) {
      evento.clipboardData.setData('text/plain', texto)
      evento.preventDefault()
    } else void navigator.clipboard?.writeText(texto)
    avisar({ ok: 'Células copiadas.' }, true)
  }
  const limparFaixa = async () => {
    if (!faixa) return
    const itens = faixa.linhas.flatMap((tarefaId) => camposNaFaixa.map((c) => ({ tarefaId, campoId: campoDaColuna(c)!.id, valor: null })))
    if (itens.length === 0) return void avisar({ erro: 'Selecione células de campos personalizados para limpar.' })
    if (!(await confirmar({ titulo: `Limpar ${itens.length} ${itens.length === 1 ? 'célula' : 'células'}?`, descricao: 'Os valores dos campos selecionados são apagados. A tarefa e o nome dela continuam.', confirmar: 'Limpar', perigo: true }))) return
    iniciarFaixa(async () => void avisar(await salvarCelulasAcao(itens, 'Células limpas.'), true))
  }
  const colarNaFaixa = (texto: string) => {
    if (!faixa || !raiz.current) return
    const plano = planejarColagem(faixa, interpretarColagem(texto), linhasVisiveis(raiz.current), colunasDaFaixa)
    const itens: { tarefaId: string; campoId: string; valor: import('@/infra/supabase/tipos').Json | null }[] = []
    let ignoradas = 0
    for (const p of plano) {
      const def = campoDaColuna(p.coluna)
      const r = def && campoDaFaixa(def) ? textoParaValor(def, p.texto, ctx.equipe) : null
      if (def && r?.ok) itens.push({ tarefaId: p.linha, campoId: def.id, valor: r.valor })
      else ignoradas++
    }
    if (itens.length === 0) return void avisar({ erro: 'Nada para colar: o texto não combina com os campos selecionados.' })
    iniciarFaixa(async () => {
      const r = await salvarCelulasAcao(itens, ignoradas ? `${itens.length} coladas; ${ignoradas} ignoradas (valor que o campo não aceita).` : `${itens.length} ${itens.length === 1 ? 'célula colada' : 'células coladas'}.`)
      avisar(r, true)
    })
  }

  useEffect(() => {
    if (!faixa) return
    const emCampo = (alvo: EventTarget | null) => !!(alvo as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable="true"], [role="dialog"], [role="menu"], [role="listbox"]')
    const teclado = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && !emCampo(e.target)) setFaixa(null)
      if ((e.key === 'Delete' || e.key === 'Backspace') && !emCampo(e.target)) {
        e.preventDefault()
        void limparFaixa()
      }
    }
    const copiar = (e: ClipboardEvent) => { if (!emCampo(e.target)) copiarFaixa(e) }
    const colar = (e: ClipboardEvent) => {
      if (emCampo(e.target)) return
      e.preventDefault()
      colarNaFaixa(e.clipboardData?.getData('text/plain') ?? '')
    }
    document.addEventListener('keydown', teclado)
    document.addEventListener('copy', copiar)
    document.addEventListener('paste', colar)
    return () => {
      document.removeEventListener('keydown', teclado)
      document.removeEventListener('copy', copiar)
      document.removeEventListener('paste', colar)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- os tratadores leem a faixa e os dados atuais a cada render
  }, [faixa, tarefaPorId, camposPorColuna, ctx.equipe])

  const contexto = { ...ctx, camposPersonalizados: campos, colunas, largurasColunas: larguras, selecionadas, alternarSelecao, faixa: faixaSets }

  const menuDaColuna = (colunaId: string, gatilho: ReactNode, titulo: string) => {
    const bruto = idBruto(colunaId)
    const campo = camposPorColuna.get(colunaId)
    return (
      <DropdownMenu>
        <DropdownMenuTrigger title={titulo}>
          {gatilho}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem onSelect={() => ocultarCampo(bruto)}><EyeOff />Ocultar coluna</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => moverCampo(bruto, 'inicio')}><ArrowLeftToLine />Mover para o início</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => moverCampo(bruto, 'final')}><ArrowRightToLine />Mover para o final</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => restaurarLargura(colunaId)}><MoveHorizontal />Restaurar largura</DropdownMenuItem>
          {campo && ctx.podeEditarCampos && (
            <>
              <DropdownMenuItem onSelect={() => setConfigurando(campo.id)}><Settings2 />Configurar campo…</DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onSelect={() => arquivarCampo(campo.id, campo.nome)}><Archive />Arquivar campo</DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }
  const propsRedimensionamento = {
    onPointerDown: iniciarRedimensionamento,
    onPointerMove: moverRedimensionamento,
    onPointerUp: finalizarRedimensionamento,
    onKeyDown: redimensionarComTeclado,
    onReset: restaurarLargura,
  }
  const colunasOcultas = colunasFora.length > 0 ? (
    <DropdownMenu>
      <DropdownMenuTrigger className="botao botao-fantasma botao-mini"><EyeOff aria-hidden="true" />{colunasFora.length} {colunasFora.length === 1 ? 'coluna oculta' : 'colunas ocultas'}</DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {colunasFora.map((coluna) => (
          <DropdownMenuItem key={coluna.id} onSelect={() => mostrarCampo(coluna.id)}>
            {coluna.campo && coluna.campo.icone !== 'nenhum' && <span style={{ color: coluna.campo.cor }}><IconeVisual icone={coluna.campo.icone} /></span>}
            Mostrar {coluna.nome}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  ) : null

  const grade = gradeDaLista(colunas, larguras)
  const larguraMinima = grade.match(/\d+(?=px)/g)!.reduce((total, parte) => total + Number(parte), 0)
  /** Cada grupo é uma tabela com o próprio cabeçalho; larguras, ordem e visibilidade das colunas valem para todas. */
  const cabecalho = (g: Grupo) => {
    const ids = tarefasEmProfundidade(g.tarefas).map((t) => t.id)
    const marcadas = ids.filter((id) => selecionadas.has(id)).length
    return (
      <div className="ls-cab" style={{ gridTemplateColumns: grade }}>
        <span className="flex justify-center">
          <input
            type="checkbox"
            checked={marcadas === ids.length}
            ref={(el) => { if (el) el.indeterminate = marcadas > 0 && marcadas < ids.length }}
            onChange={(e) => alternarGrupo(ids, e.target.checked)}
            aria-label={g.semCabecalho ? 'Selecionar todas as tarefas' : `Selecionar as tarefas de ${g.nome}`}
          />
        </span>
        <CabecalhoColuna colunaId="nome" {...propsRedimensionamento}>Tarefa</CabecalhoColuna>
        {colunas.map((colunaId) => {
          const definicao = camposPorColuna.get(colunaId)
          const nome = definicao?.nome ?? COLUNAS_PADRAO.find((c) => c.id === colunaId)?.nome ?? colunaId
          return (
            <CabecalhoColuna key={colunaId} colunaId={colunaId} {...propsRedimensionamento}>
              {menuDaColuna(colunaId, <span className="truncate">{nome}</span>, nome)}
            </CabecalhoColuna>
          )
        })}
      </div>
    )
  }

  return (
    <div ref={(el) => { raiz.current = el; definirRaiz(el) }} className="ls">
      {faixa && !selecionadas.size && (
        <div role="toolbar" aria-label="Células selecionadas" data-sem-faixa className="ls-faixa">
          <strong className="px-1 text-tint-ink">
            {faixa.linhas.length * faixa.colunas.length} {faixa.linhas.length * faixa.colunas.length === 1 ? 'célula' : 'células'} · {faixa.linhas.length} {faixa.linhas.length === 1 ? 'tarefa' : 'tarefas'}
          </strong>
          {uniaColuna && campoDaFaixa(uniaColuna) && (
            <button type="button" className="botao" onClick={() => setAlterandoColuna(true)}>Alterar valor…</button>
          )}
          <button type="button" className="botao" onClick={() => copiarFaixa()}><Copy aria-hidden="true" />Copiar</button>
          {camposNaFaixa.length > 0 && (
            <button type="button" className="botao" disabled={gravandoFaixa} onClick={() => void limparFaixa()}><Trash2 aria-hidden="true" />Limpar</button>
          )}
          <span className="hidden text-xs text-muted md:inline">Ctrl+V cola · Delete limpa · Esc sai</span>
          <button type="button" className="botao botao-fantasma botao-icone" aria-label="Fechar seleção" onClick={() => setFaixa(null)}><X aria-hidden="true" /></button>
        </div>
      )}
      {alterandoColuna && uniaColuna && faixa && <AlterarColunaEmLote ids={faixa.linhas} campo={uniaColuna} equipe={ctx.equipe} aoFechar={() => setAlterandoColuna(false)} />}
      {selecionadas.size > 0 && (
        <div role="region" aria-label="Edição em lote" className="ls-lote">
          <strong className="px-1 text-tint-ink">{selecionadas.size} {selecionadas.size === 1 ? 'selecionada' : 'selecionadas'}</strong>
          {selecionadas.size >= 2 && <EditarCamposEmLote ids={[...selecionadas]} campos={campos} equipe={ctx.equipe} />}
          <button type="button" className="botao" disabled={excluindo} onClick={duplicarSelecionadas}><Copy aria-hidden="true" />Duplicar</button>
          <button type="button" className="botao botao-perigo" disabled={excluindo} onClick={excluirSelecionadas}>{excluindo ? 'Excluindo…' : 'Excluir'}</button>
          {!todasSelecionadas && <button type="button" className="botao botao-fantasma" onClick={alternarTodas}>Selecionar todas ({idsTarefas.length})</button>}
          <button type="button" className="botao botao-fantasma" disabled={excluindo} onClick={() => setSelecionadas(new Set())}>Limpar seleção</button>
        </div>
      )}
      <PainelCampos
        aberto={novoCampo}
        aoFechar={() => setNovoCampo(false)}
        listaId={ctx.gerirCampos?.listaId ?? ''}
        espacoId={ctx.gerirCampos?.espacoId ?? null}
        camposDaLista={campos}
        camposDoEspaco={ctx.gerirCampos?.camposDoEspaco ?? []}
        podeGerir={!!ctx.gerirCampos}
        colunas={colunas}
        alternar={alternarColuna}
        reordenar={(ids) => atualizarColunas({ ...config, ordem: ids })}
        aoConfigurar={(id) => setConfigurando(id)}
      />
      {configurando && <ConfigurarCampo campoId={configurando} aoFechar={() => setConfigurando(null)} />}
      {colunasOcultas && grupos[0]?.semCabecalho && <div className="flex justify-end">{colunasOcultas}</div>}
      {idsTarefas.length === 0 && !criarEm && <div className="rounded-xl border border-line bg-surface"><Vazio titulo="Nenhuma tarefa" texto="Mude os filtros ou crie uma tarefa." /></div>}
      {grupos.map((g, indice) => {
        const aberto = g.semCabecalho || !fechados.has(g.id)
        const criando = criandoEm === g.id
        return (
          <section key={g.id} aria-label={g.semCabecalho ? 'Tarefas' : `Tarefas: ${g.nome}`}>
            {!g.semCabecalho && (
              <div className="mb-1.5 flex min-h-8 items-center gap-2">
                <button type="button" aria-expanded={aberto} onClick={() => alternar(g.id)} className="flex min-w-0 items-center gap-1.5 rounded-lg py-1 pr-1.5">
                  {aberto ? <ChevronDown size={14} aria-hidden="true" className="shrink-0 text-faint" /> : <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-faint" />}
                  <EtiquetaGrupo nome={g.nome} cor={g.cor} icone={g.icone} contagem={g.tarefas.length} />
                </button>
                {criarEm && (
                  <button
                    type="button"
                    className="botao botao-fantasma botao-icone botao-mini"
                    aria-label={`Adicionar tarefa em ${g.nome}`}
                    title="Adicionar tarefa"
                    onClick={() => { if (!aberto) alternar(g.id); setCriandoEm(g.id) }}
                  >
                    <Plus aria-hidden="true" />
                  </button>
                )}
                {/* "Colunas ocultas" mora na linha do primeiro grupo, sempre visível à direita. */}
                {indice === 0 && colunasOcultas && <div className="ml-auto">{colunasOcultas}</div>}
              </div>
            )}
            {aberto && (g.tarefas.length > 0 || criando || (g.semCabecalho && criarEm)) && (
              <div className="ls-caixa">
                <div style={{ minWidth: larguraMinima }}>
                  {g.tarefas.length > 0 && cabecalho(g)}
                  {g.tarefas.map((t) => (
                    <LinhaTarefa key={`${t.id}-${ctx.subtarefasAbertas ? 'a' : 'f'}`} tarefa={t} nivel={0} ctx={contexto} euId={euId} />
                  ))}
                  {criarEm && (criando ? <NovaTarefa listaId={criarEm} statusId={g.statusId} euId={euId} abertaInicial onFechar={() => setCriandoEm(null)} /> : g.semCabecalho && <NovaTarefa listaId={criarEm} statusId={g.statusId} euId={euId} />)}
                </div>
              </div>
            )}
          </section>
        )
      })}
    </div>
  )
}
