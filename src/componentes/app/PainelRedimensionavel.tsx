'use client'

import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { COOKIE_LARGURA_LATERAL, LARGURA_LATERAL, limitarLargura } from '@/dominio/tema-lateral'
import { gravarPreferencia } from './pecas'

/**
 * Moldura do painel lateral no computador: arrastar a borda muda a largura (duplo clique volta ao padrão) e, quando está
 * oculto, ele aparece por cima do conteúdo ao passar o mouse na faixa de ícones.
 */
export function PainelRedimensionavel({ oculto, larguraInicial, children }: { oculto: boolean; larguraInicial: number; children: ReactNode }) {
  const [largura, setLargura] = useState(larguraInicial)
  const [espiando, setEspiando] = useState(false)
  const painel = useRef<HTMLElement>(null)
  const arrasto = useRef<{ x: number; largura: number } | null>(null)
  const atraso = useRef<ReturnType<typeof setTimeout> | null>(null)

  const abrir = useCallback(() => {
    if (atraso.current) clearTimeout(atraso.current)
    setEspiando(true)
  }, [])
  const fecharComAtraso = useCallback(() => {
    if (atraso.current) clearTimeout(atraso.current)
    atraso.current = setTimeout(() => {
      // Continua aberto enquanto um menu ou janela aberto a partir dele estiver na tela.
      if (!painel.current?.querySelector('[aria-haspopup][aria-expanded="true"]')) setEspiando(false)
    }, 250)
  }, [])
  useEffect(() => {
    const faixa = oculto ? document.querySelector('.cs-faixa.dock') : null
    if (!faixa) return
    faixa.addEventListener('mouseenter', abrir)
    faixa.addEventListener('mouseleave', fecharComAtraso)
    return () => {
      faixa.removeEventListener('mouseenter', abrir)
      faixa.removeEventListener('mouseleave', fecharComAtraso)
      if (atraso.current) clearTimeout(atraso.current)
      setEspiando(false)
    }
  }, [oculto, abrir, fecharComAtraso])

  const aplicarLargura = (valor: number) => {
    const nova = limitarLargura(valor)
    painel.current?.style.setProperty('--lat-w', `${nova}px`)
    setLargura(nova)
    gravarPreferencia(COOKIE_LARGURA_LATERAL, String(nova))
  }
  const iniciarArrasto = (e: PointerEvent<HTMLDivElement>) => {
    arrasto.current = { x: e.clientX, largura: painel.current?.offsetWidth ?? largura }
    e.currentTarget.setPointerCapture(e.pointerId)
    e.preventDefault()
  }
  // Durante o arrasto só a variável CSS muda (a árvore não redesenha); a preferência é gravada ao soltar.
  const moverArrasto = (e: PointerEvent<HTMLDivElement>) => {
    if (arrasto.current) painel.current?.style.setProperty('--lat-w', `${limitarLargura(arrasto.current.largura + e.clientX - arrasto.current.x)}px`)
  }
  const soltarArrasto = () => {
    if (!arrasto.current) return
    arrasto.current = null
    if (painel.current) aplicarLargura(painel.current.offsetWidth)
  }
  const comTeclado = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    aplicarLargura(largura + (e.key === 'ArrowRight' ? 16 : -16))
  }

  return (
    <aside
      ref={painel}
      aria-label="Painel do módulo"
      className="cs-painel no-print"
      data-solto={oculto || undefined}
      data-aberta={espiando || undefined}
      style={{ '--lat-w': `${largura}px` } as CSSProperties}
      onMouseEnter={oculto ? abrir : undefined}
      onMouseLeave={oculto ? fecharComAtraso : undefined}
    >
      {children}
      {!oculto && (
        <div
          role="separator"
          tabIndex={0}
          aria-orientation="vertical"
          aria-label="Largura do painel lateral"
          aria-valuenow={largura}
          aria-valuemin={LARGURA_LATERAL.minima}
          aria-valuemax={LARGURA_LATERAL.maxima}
          title="Arraste para ajustar. Duplo clique volta ao padrão."
          className="cs-alca"
          onPointerDown={iniciarArrasto}
          onPointerMove={moverArrasto}
          onPointerUp={soltarArrasto}
          onPointerCancel={soltarArrasto}
          onDoubleClick={() => aplicarLargura(LARGURA_LATERAL.padrao)}
          onKeyDown={comTeclado}
        />
      )}
    </aside>
  )
}
