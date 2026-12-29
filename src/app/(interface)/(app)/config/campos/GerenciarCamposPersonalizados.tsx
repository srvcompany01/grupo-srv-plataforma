'use client'

import { GerenciadorDeCampos } from '@/components/campos/GerenciadorDeCampos'
import type { DadosGestaoCampos } from '@/servicos/campos-gestao'

export function GerenciarCamposPersonalizados(dados: DadosGestaoCampos) {
  return <GerenciadorDeCampos {...dados} />
}
