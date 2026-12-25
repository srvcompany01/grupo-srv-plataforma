import Link from 'next/link'
import { EtiquetaCliente } from './ui/blocos'

/** Azul das @menções do chat: o nome do cliente usa a mesma cor, para chamar atenção em qualquer tela. */
export const COR_CLIENTE = '#1d6fe0'

/**
 * Nome do cliente em destaque (negrito e azul), em toda a plataforma onde ele aparece como texto.
 * Tags de cliente (chips coloridos) continuam com a cor da tag, também em negrito. `href` vira link.
 */
export function NomeCliente({ nome, href, arroba, className = '' }: { nome: string; href?: string; arroba?: boolean; className?: string }) {
  const texto = `${arroba ? '@' : ''}${nome}`
  return href ? <Link href={href}>{texto}</Link> : <span>{texto}</span>
}

/** Cliente como etiqueta: contorno fino e a cor dele no ponto. `chip-cliente` é só o gancho para o CSS de algumas telas. */
export function ChipCliente({ nome, cor = '#7c828d', className = '' }: { nome: string; cor?: string; className?: string }) {
  return <EtiquetaCliente nome={nome} cor={cor} className={`chip-cliente ${className}`} />
}
