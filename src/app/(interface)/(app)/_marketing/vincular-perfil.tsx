'use client'

import { MapPin } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { perfisGoogleAcao, vincularPerfilGoogleAcao } from '@/acoes/clientes'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/field'
import { avisar } from '@/componentes/tarefas/avisar'

/** Escolher o perfil do Google Meu Negócio do cliente entre os que a conta da agência gerencia. */
export function VincularPerfilGoogle({ clienteId, ligado }: { clienteId: string; ligado: boolean }) {
  const router = useRouter()
  const [perfis, setPerfis] = useState<{ id: string; nome: string }[] | null>(null)
  const [escolhido, setEscolhido] = useState('')
  const [pendente, iniciar] = useTransition()
  const carregar = () =>
    iniciar(async () => {
      const r = await perfisGoogleAcao()
      if ('erro' in r) return void avisar(r)
      setPerfis(r)
      setEscolhido(r[0]?.id ?? '')
    })
  const salvar = (id: string | null) => iniciar(async () => { if (avisar(await vincularPerfilGoogleAcao(clienteId, id), true)) { setPerfis(null); router.refresh() } })

  if (!perfis) {
    return (
      <div className="flex flex-wrap gap-2">
        <Button icon={MapPin} variant={ligado ? 'ghost' : 'secondary'} onClick={carregar} disabled={pendente}>{pendente ? 'Buscando perfis…' : ligado ? 'Trocar perfil' : 'Ligar perfil do Google'}</Button>
        {ligado && <Button variant="ghost" onClick={() => salvar(null)} disabled={pendente}>Desligar</Button>}
      </div>
    )
  }
  if (!perfis.length) return <p className="text-muted">A conta Google da agência não gerencia nenhum perfil do Meu Negócio. Peça ao cliente para adicionar o e-mail da agência como gerente do perfil.</p>
  return (
    <div className="flex flex-wrap gap-2">
      <span className="min-w-0 flex-1">
        <Select aria-label="Perfil do Google" value={escolhido} onChange={(e) => setEscolhido(e.target.value)}>
          {perfis.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </Select>
      </span>
      <Button variant="primary" onClick={() => salvar(escolhido)} disabled={pendente || !escolhido}>Ligar</Button>
      <Button onClick={() => setPerfis(null)}>Cancelar</Button>
    </div>
  )
}
