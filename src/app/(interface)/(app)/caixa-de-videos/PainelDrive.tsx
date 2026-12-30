'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox, Input, Select } from '@/components/ui/field'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/states'
import { avisar } from '@/componentes/tarefas/avisar'
import { useConfirmar } from '@/componentes/ConfirmarProvider'
import { avisoDeVideoGrande, formatarTamanho, ROTULO_TIPO_VIDEO, type TipoDoVideo } from '@/dominio/caixa-de-entrada'
import type { ArquivoDrive } from '@/servicos/google-drive'
import { buscarDriveAcao, importarDriveAcao } from '@/acoes/caixa-de-entrada'

/** Procura vídeos na pasta do cliente no Google Drive e copia os escolhidos para a caixa de entrada. */
export function PainelDrive({ clienteId, configurado, emailDaConta }: { clienteId: string; configurado: boolean; emailDaConta: string | null }) {
  const confirmar = useConfirmar()
  const [busca, setBusca] = useState('')
  const [tipo, setTipo] = useState<'todos' | 'organico' | 'anuncio'>('todos')
  const [achados, setAchados] = useState<ArquivoDrive[] | null>(null)
  const [erro, setErro] = useState('')
  const [pendente, iniciar] = useTransition()
  const [enviados, setEnviados] = useState<Set<string>>(new Set())

  const procurar = () => iniciar(async () => {
    setErro('')
    const r = await buscarDriveAcao(clienteId, busca, tipo)
    if ('erro' in r) { setErro(r.erro); setAchados(null); return }
    setAchados(r.arquivos)
  })
  const [marcados, setMarcados] = useState<string[]>([])
  const importar = async () => {
    const escolhidos = (achados ?? []).filter((a) => marcados.includes(a.id) && !enviados.has(a.id))
    const lista: ArquivoDrive[] = []
    for (const a of escolhidos) {
      const aviso = avisoDeVideoGrande(a.tamanho, a.nome)
      if (!aviso || (await confirmar({ titulo: 'Vídeo acima de 1 GB', descricao: aviso, confirmar: 'Importar mesmo assim' }))) lista.push(a)
    }
    setMarcados([])
    iniciar(async () => {
      for (const a of lista) if (avisar(await importarDriveAcao(clienteId, a.id, a.tipo, true), true)) setEnviados((s) => new Set(s).add(a.id))
    })
  }

  return (
    <Card title="Google Drive">
      {!configurado ? (
        <p className="text-muted">A integração com o Google Drive ainda não foi ligada. Falta cadastrar a chave da conta de serviço (<code>GOOGLE_DRIVE_SA_JSON</code>) no servidor. {emailDaConta}</p>
      ) : (
        <div className="flex flex-col gap-2">
          <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); procurar() }}>
            <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome do vídeo (opcional)" aria-label="Nome do vídeo" className="!w-60" />
            <Select value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)} aria-label="Tipo" className="!w-40"><option value="todos">Todos</option><option value="organico">Conteúdo</option><option value="anuncio">Criativo</option></Select>
            <Button type="submit" disabled={pendente} icon={Search}>{pendente ? 'Buscando…' : 'Buscar no Drive'}</Button>
            <Button variant="primary" className="ml-auto" disabled={pendente || !marcados.length} onClick={() => void importar()}>Importar {marcados.length || ''}</Button>
          </form>
          {erro && <p className="text-bad">{erro} {erro.includes('pasta do Google Drive') && <Link href="/caixa-de-videos/configuracoes" className="underline">Abrir configurações</Link>}</p>}
          {achados && achados.length === 0 && <p className="text-muted">Nenhum vídeo encontrado.</p>}
          {achados && achados.length > 0 && (
            <ul className="max-h-80 overflow-y-auto">
              {achados.map((a) => (
                <li key={a.id} className="flex min-h-10 items-center gap-2 border-b border-line last:border-0">
                  <Checkbox label={a.nome} checked={marcados.includes(a.id)} onChange={(v) => setMarcados((m) => (v ? [...m, a.id] : m.filter((x) => x !== a.id)))} />
                  <span className="min-w-0 truncate text-xs text-faint">{a.caminho || 'pasta do cliente'}</span>
                  <span className="ml-auto">{enviados.has(a.id) ? <Badge tone="warn">Importando…</Badge> : <Badge>{ROTULO_TIPO_VIDEO[a.tipo as TipoDoVideo]}</Badge>}</span>
                  <span className="w-20 text-right text-xs tabular-nums text-faint">{formatarTamanho(a.tamanho)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Card>
  )
}
