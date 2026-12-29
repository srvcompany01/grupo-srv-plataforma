import type { Formato, Status } from '@/dominio/tipos'

// Um botão e um campo para a plataforma inteira: o desenho fica em src/componentes/ui/base.css.
// Acrescente `botao-mini` em barras de ferramentas, `botao-grande` em telas de entrada e `botao-icone` quando só há ícone.
export const botao = 'botao'
export const botaoPrimario = 'botao botao-primario'
export const botaoSecundario = 'botao'
export const botaoPerigo = 'botao botao-perigo'
export const botaoFantasma = 'botao botao-fantasma'
export const campo = 'campo'
export const rotulo = 'rotulo'

export const COR_STATUS: Record<Status, string> = {
  rascunho: 'bg-st-rascunho',
  aguardando: 'bg-st-aguardando',
  aprovado: 'bg-st-aprovado',
  ajuste: 'bg-st-ajuste',
}

export const COR_FORMATO: Record<Formato, string> = {
  feed: 'bg-marca-fundo text-marca-escura',
  reels: 'bg-marca-fundo text-marca-escura',
  stories: 'bg-aviso-fundo text-aviso-forte',
  tiktok: 'bg-marca-fundo text-marca-escura',
}

const CORES_AVATAR = ['bg-marca', 'bg-cliente', 'bg-st-aguardando', 'bg-aviso', 'bg-sucesso', 'bg-ink', 'bg-marca']

export function corAvatar(nome: string): string {
  let h = 0
  for (const c of nome) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return CORES_AVATAR[h % CORES_AVATAR.length]
}
