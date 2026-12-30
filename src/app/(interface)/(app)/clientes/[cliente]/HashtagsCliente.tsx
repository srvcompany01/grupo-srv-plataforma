'use client'

import { useState, useTransition } from 'react'
import { avisar } from '@/componentes/tarefas/avisar'
import { lerHashtags, PLATAFORMAS_HASHTAGS, type PlataformaHashtags } from '@/dominio/hashtags'
import { Copy } from 'lucide-react'
import { Grid } from '@/components/blocks'
import { Badge } from '@/components/ui/badge'
import { Button, IconButton } from '@/components/ui/button'
import { Textarea } from '@/components/ui/field'
import { Card } from '@/components/ui/states'
import { Segmented } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/toast'
import { copyText } from '@/screens/cliente'
import { salvarHashtagsClienteAcao } from '@/acoes/clientes'

/** Hashtags fixas do cliente, uma aba por plataforma. Todo post do cliente publicado nela recebe essas hashtags sozinho. */
export function HashtagsCliente({ clienteId, iniciais }: { clienteId: string; iniciais: Record<PlataformaHashtags, string> }) {
  const [plataforma, setPlataforma] = useState<PlataformaHashtags>(PLATAFORMAS_HASHTAGS[0].id)
  const [textos, setTextos] = useState(iniciais)
  const [pendente, iniciar] = useTransition()
  const atual = PLATAFORMAS_HASHTAGS.find((p) => p.id === plataforma)!
  const lista = lerHashtags(textos[plataforma], atual.limite)
  const toast = useToast()
  return (
    <>
      {PLATAFORMAS_HASHTAGS.length > 1 ? <Segmented label="Plataforma" value={plataforma} onChange={(p) => setPlataforma(p as PlataformaHashtags)} items={PLATAFORMAS_HASHTAGS.map((p) => ({ id: p.id, name: p.rotulo }))} /> : null}
      <Grid min="18rem">
        <Card title={`Hashtags fixas do ${atual.rotulo}`} action={<IconButton icon={Copy} label="Copiar hashtags" onClick={() => copyText(textos[plataforma], toast)} />}>
          <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); iniciar(async () => void avisar(await salvarHashtagsClienteAcao(clienteId, plataforma, textos[plataforma]), true)) }}>
            <Textarea aria-label={`Hashtags fixas do ${atual.rotulo}`} value={textos[plataforma]} onChange={(e) => setTextos((t) => ({ ...t, [plataforma]: e.target.value }))} maxLength={2000} placeholder="#marca #cidade #nicho (separe por espaço, vírgula ou linha)" />
            <p className="text-xs text-faint">{lista.length} de {atual.limite} hashtags. Ao publicar no {atual.rotulo}, as que ainda não estão na legenda são acrescentadas no fim, depois de uma linha em branco. As que você já escreveu na legenda não se repetem.</p>
            {lista.length > 0 ? <p className="flex flex-wrap gap-1">{lista.map((h) => <Badge key={h}>{h}</Badge>)}</p> : null}
            <Button type="submit" variant="primary" loading={pendente} className="self-start">Salvar hashtags</Button>
          </form>
        </Card>
      </Grid>
    </>
  )
}
