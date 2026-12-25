'use client'

import { createContext, useContext } from 'react'

/** Estado da casca que as telas podem precisar (o botão de mostrar o painel fica ao lado do título de cada tela). */
export const ContextoCasca = createContext<{ painelAberto: boolean; alternarPainel: () => void }>({ painelAberto: true, alternarPainel: () => {} })
export const useCasca = () => useContext(ContextoCasca)
