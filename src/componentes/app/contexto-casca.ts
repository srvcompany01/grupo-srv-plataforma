'use client'

import { createContext, useContext } from 'react'
import type { Navegacao } from '@/dominio/arvore-espacos'

/** Estado da casca que as telas podem precisar: o botão do painel (ao lado do título), a árvore de espaços já carregada e a janela "Nova tarefa". */
export const ContextoCasca = createContext<{ painelAberto: boolean; alternarPainel: () => void; navegacao: Navegacao; criarTarefa: () => void }>({ painelAberto: true, alternarPainel: () => {}, navegacao: { espacos: [], pastasRaiz: [], listasRaiz: [] }, criarTarefa: () => {} })
export const useCasca = () => useContext(ContextoCasca)
