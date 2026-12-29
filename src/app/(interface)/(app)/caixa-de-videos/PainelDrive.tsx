'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { FileVideo, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/field'
import { Card } from '@/components/ui/states'
import { SELO, TONS } from './pecas'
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
  const importar = async (a: ArquivoDrive) => {
    const aviso = avisoDeVideoGrande(a.tamanho, a.nome)
    if (aviso && !(await confirmar({ titulo: 'Vídeo acima de 1 GB', descricao: aviso, confirmar: 'Importar mesmo assim' }))) return
    iniciar(async () => {
      if (avisar(await importarDriveAcao(clienteId, a.id, a.tipo, true), true)) setEnviados((s) => new Set(s).add(a.id))
    })
  }

  return (
    <Card title="Google Drive">
      {!configurado ? (
        <p className="text-muted">A integração com o Google Drive ainda não foi ligada. Falta cadastrar a chave da conta de serviço (<code>GOOGLE_DRIVE_SA_JSON</code>) no servidor. {emailDaConta}</p>
      ) : (
        <div className="flex flex-col gap-2">
          <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); procurar() }}>
            <span className="min-w-48 flex-1"><Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome do vídeo (opcional)" aria-label="Nome do vídeo" /></span>
            <span className="w-40"><Select value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)} aria-label="Tipo"><option value="todos">Todos</option><option value="organico">Conteúdo</option><option value="anuncio">Criativo</option></Select></span>
            <Button type="submit" variant="primary" disabled={pendente}><Search className="h-4 w-4" aria-hidden />{pendente ? 'Buscando…' : 'Buscar no Drive'}</Button>
          </form>
          {erro && <p className="text-bad">{erro} {erro.includes('pasta do Google Drive') && <Link href="/caixa-de-videos/configuracoes" className="underline">Abrir configurações</Link>}</p>}
          {achados && achados.length === 0 && <p className="text-muted">Nenhum vídeo encontrado.</p>}
          {achados && achados.length > 0 && (
            <ul className="max-h-80 divide-y divide-line overflow-y-auto rounded-lg border border-line">
              {achados.map((a) => (
                <li key={a.id} className="flex min-h-10 items-center gap-2 px-3 py-1.5">
                  <FileVideo className="shrink-0 text-muted" aria-hidden />
                  <span className="min-w-0 flex-1"><span className="block truncate">{a.nome}</span><span className="block truncate text-xs text-faint">{a.caminho || 'pasta do cliente'}</span></span>
                  <span className={`${SELO} ${TONS.neutro}`}>{ROTULO_TIPO_VIDEO[a.tipo as TipoDoVideo]}</span>
                  <span className="w-20 text-right text-xs tabular-nums text-faint">{formatarTamanho(a.tamanho)}</span>
                  <Button size="sm" disabled={pendente || enviados.has(a.id)} onClick={() => importar(a)}>{enviados.has(a.id) ? 'Importando…' : 'Importar'}</Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Card>
  )
}
