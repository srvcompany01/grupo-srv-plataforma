'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { ehCampoDeTexto, ESPERA_DO_G, rotaDoAtalho } from '@/dominio/paleta'
import { alternarTemaGlobal } from './tema-cliente'

type Acoes = { aoBuscar: () => void; aoAbrirAjuda: () => void; aoCriarTarefa: () => void; aoAlternarPainel: () => void; /** null = a pessoa não usa a Emma. */ aoAlternarEmma: (() => void) | null }

/**
 * Teclado global. Com Ctrl/⌘: K busca, \ painel lateral, J Emma. Teclas soltas (só fora de campos, janelas e menus):
 * C cria tarefa, E Emma, [ painel, Shift+D tema, ? ajuda e G + letra para navegar.
 */
export function AtalhosGlobais(acoes: Acoes) {
  const router = useRouter()
  const atuais = useRef(acoes)
  useEffect(() => { atuais.current = acoes })
  useEffect(() => {
    let limiteDoG = 0
    const aoTeclar = (e: KeyboardEvent) => {
      const a = atuais.current
      const tecla = e.key.toLowerCase()
      const usar = (acao: () => void) => { e.preventDefault(); acao() }
      if (e.metaKey || e.ctrlKey) {
        if (tecla === 'k') usar(a.aoBuscar)
        else if (tecla === '\\') usar(a.aoAlternarPainel)
        else if (tecla === 'j' && a.aoAlternarEmma) usar(a.aoAlternarEmma)
        return
      }
      if (e.altKey || e.repeat || e.defaultPrevented || ehCampoDeTexto(e.target as HTMLElement | null) || document.querySelector('[role="dialog"], [role="menu"], dialog[open]')) return
      if (Date.now() < limiteDoG) {
        limiteDoG = 0
        const rota = rotaDoAtalho(tecla)
        if (rota) return usar(() => router.push(rota))
      }
      if (e.key === '?') usar(a.aoAbrirAjuda)
      else if (tecla === '[') usar(a.aoAlternarPainel)
      else if (tecla === 'd' && e.shiftKey) usar(alternarTemaGlobal)
      else if (e.shiftKey) return
      else if (tecla === 'g') limiteDoG = Date.now() + ESPERA_DO_G
      else if (tecla === 'c') usar(a.aoCriarTarefa)
      else if (tecla === 'e' && a.aoAlternarEmma) usar(a.aoAlternarEmma)
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [router])
  return null
}
