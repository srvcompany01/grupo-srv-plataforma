'use client'

import { Star } from 'lucide-react'
import { useOptimistic, useTransition } from 'react'
import { favoritarAcao } from '@/acoes/documentos'
import { avisar } from '@/componentes/tarefas/avisar'
import { IconButton } from '@/components/ui/button'

export function EstrelaDocumento({ id, favorito }: { id: string; favorito: boolean }) {
  const [exibido, definir] = useOptimistic(favorito)
  const [, iniciar] = useTransition()
  return (
    <IconButton
      icon={Star}
      size={15}
      label={exibido ? 'Tirar dos favoritos' : 'Favoritar'}
      onClick={() => iniciar(async () => { definir(!exibido); avisar(await favoritarAcao(id, !exibido)) })}
      className={`!size-7 ${exibido ? '!text-warn [&_svg]:fill-current' : ''}`}
    />
  )
}
