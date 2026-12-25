'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Sheet, SheetContent, SheetTitle } from '@/componentes/ui/sheet'
import type { Navegacao } from '@/dominio/arvore-espacos'
import { linkComCliente, moduloDoCaminho, modulosDoPapel, telaDoCaminho, type IdModulo } from '@/dominio/modulos'
import { alternarFixado, COOKIE_FIXADOS, COOKIE_MODO_LATERAL, escreverOrdem, type ModoLateral } from '@/dominio/tema-lateral'
import { AtalhosDialog } from './AtalhosDialog'
import { AtalhosGlobais } from './AtalhosGlobais'
import { ContextoCasca } from './contexto-casca'
import { CriarTarefaDialog } from './CriarTarefaDialog'
import { BarraDeBaixo, Faixa } from './Faixa'
import { PainelIA } from './PainelIA'
import { PainelModulo, type CanalPainel } from './PainelModulo'
import { PainelRedimensionavel } from './PainelRedimensionavel'
import { PaletaComandos } from './PaletaComandos'
import { gravarPreferencia } from './pecas'
import { useClienteAtual } from './SeletorClienteTopo'
import { aplicarTema, seguirAparelho } from './tema-cliente'
import { Topo, type PropsTopo } from './Topo'

type Props = PropsTopo & {
  navegacao: Navegacao
  canais: CanalPainel[]
  favoritas: { id: string; nome: string }[]
  chatNaoLidas: number
  fechados: string[]
  ordem: string[]
  fixadosIniciais: string[]
  modoInicial: ModoLateral
  larguraInicial: number
  usaEmma: boolean
  children: ReactNode
}

/** Moldura de todas as telas internas: faixa de módulos, painel lateral, topo, conteúdo e a Emma ao lado. */
export function Casca({ navegacao, canais, favoritas, chatNaoLidas, fechados, ordem, fixadosIniciais, modoInicial, larguraInicial, usaEmma, children, ...topo }: Props) {
  const { papel, tema, clientes } = topo
  const caminho = usePathname()
  const cliente = useClienteAtual()
  const modulos = useMemo(() => modulosDoPapel(papel), [papel])
  // O módulo escolhido na faixa vale até a pessoa mudar de tela; daí em diante manda o endereço.
  const [escolha, setEscolha] = useState<{ caminho: string; id: IdModulo } | null>(null)
  const escolhido = escolha?.caminho === caminho ? escolha.id : null
  const modulo = modulos.find((m) => m.id === (escolhido ?? moduloDoCaminho(caminho))) ?? modulos[0]
  const emInsights = !escolhido && telaDoCaminho(caminho)?.id === 'insights'
  const [modo, setModo] = useState(modoInicial)
  const [gaveta, setGaveta] = useState<string | null>(null)
  const [paleta, setPaleta] = useState(false)
  const [ajuda, setAjuda] = useState(false)
  const [criando, setCriando] = useState(false)
  const [emma, setEmma] = useState(false)
  const [fixados, setFixados] = useState(fixadosIniciais)

  useEffect(() => { aplicarTema(tema); return seguirAparelho() }, [tema])

  const trocarModo = (novo: ModoLateral) => { setModo(novo); gravarPreferencia(COOKIE_MODO_LATERAL, novo) }
  const alternarPainel = () => trocarModo(modo === 'fixa' ? 'recolhida' : 'fixa')
  const alternarEmma = () => setEmma((v) => !v)
  const fixar = (id: string) => {
    const novos = alternarFixado(fixados, id)
    setFixados(novos)
    gravarPreferencia(COOKIE_FIXADOS, escreverOrdem(novos))
  }
  const abrirBusca = () => { setGaveta(null); setPaleta(true) }
  const faixa = { modulos, ativo: modulo.id, emInsights, insights: linkComCliente('/insights', cliente) }
  const painel = <PainelModulo modulo={modulo} modulos={modulos} navegacao={navegacao} canais={canais} favoritas={favoritas} papel={papel} fechados={fechados} ordem={ordem} chatNaoLidas={chatNaoLidas} fixados={fixados} aoFixar={fixar} cliente={cliente} aoBuscar={abrirBusca} />
  const ladoEmma = usaEmma ? { aberta: emma, alternar: alternarEmma } : null

  return (
    <ContextoCasca value={{ painelAberto: modo === 'fixa', alternarPainel, navegacao, criarTarefa: () => setCriando(true) }}>
      <a href="#conteudo" onClick={(e) => { e.preventDefault(); document.getElementById('conteudo')?.focus() }} className="sr-only z-50 rounded-lg bg-action px-3 py-2 text-white focus:not-sr-only focus:fixed focus:left-16 focus:top-2">Pular para o conteúdo</a>
      <div className="cs-moldura flex h-dvh flex-col overflow-hidden">
        <div className="flex min-h-0 flex-1">
          <Faixa {...faixa} aoEscolher={(id) => { setEscolha({ caminho, id }); if (modo !== 'fixa') trocarModo('fixa') }} emma={ladoEmma} aoAbrirAjuda={() => setAjuda(true)} />
          <PainelRedimensionavel oculto={modo === 'recolhida'} larguraInicial={larguraInicial}>{painel}</PainelRedimensionavel>
          <div className="flex min-w-0 flex-1 flex-col">
            <Topo {...topo} emma={ladoEmma} aoAbrirMenu={() => setGaveta(caminho)} aoBuscar={abrirBusca} aoCriarTarefa={() => setCriando(true)} aoAbrirAjuda={() => setAjuda(true)} />
            <div className="flex min-h-0 flex-1">
              <main id="conteudo" tabIndex={-1} className="cs-conteudo relative min-w-0 flex-1 overflow-y-auto focus-visible:-outline-offset-2">{children}</main>
              {usaEmma && <PainelIA aberto={emma} aoFechar={() => setEmma(false)} />}
            </div>
          </div>
        </div>
        <BarraDeBaixo {...faixa} aoEscolher={(id) => { setEscolha({ caminho, id }); setGaveta(caminho) }} />
      </div>

      {/* A gaveta do celular vale para o endereço em que foi aberta: tocar num link muda de tela e ela se fecha. */}
      <Sheet open={gaveta === caminho} onOpenChange={(v) => setGaveta(v ? caminho : null)}>
        <SheetContent side="left" aria-describedby={undefined}>
          <SheetTitle>Menu</SheetTitle>
          <div className="-mx-4 -mb-4 min-h-0 flex-1" onClick={(e) => { if ((e.target as HTMLElement).closest('a')) setGaveta(null) }}>{painel}</div>
        </SheetContent>
      </Sheet>
      <AtalhosGlobais aoBuscar={abrirBusca} aoAbrirAjuda={() => setAjuda(true)} aoCriarTarefa={() => setCriando(true)} aoAlternarPainel={alternarPainel} aoAlternarEmma={usaEmma ? alternarEmma : null} />
      <PaletaComandos aberta={paleta} aoMudar={setPaleta} modulos={modulos} navegacao={navegacao} clientes={clientes} aoAbrirAjuda={() => setAjuda(true)} />
      <AtalhosDialog aberto={ajuda} aoMudar={setAjuda} comEmma={usaEmma} />
      <CriarTarefaDialog aberto={criando} aoMudar={setCriando} navegacao={navegacao} clientes={clientes} clienteAtual={cliente} />
    </ContextoCasca>
  )
}
