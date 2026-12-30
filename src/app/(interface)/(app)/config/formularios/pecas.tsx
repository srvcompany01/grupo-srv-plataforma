'use client'

import type { ReactNode } from 'react'
import { Switch } from '@/components/ui/field'
import { Card } from '@/components/ui/states'

export const linkBotao = 'inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-surface px-3 font-medium text-ink hover:bg-hover max-md:min-h-10'
export const ajuda = 'text-xs leading-relaxed text-faint [overflow-wrap:anywhere]'
export const Rotulo = ({ nome, children }: { nome: ReactNode; children: ReactNode }) => <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-muted"><span>{nome}</span>{children}</label>
export const Chave = ({ nome, valor, mudar, desabilitado }: { nome: string; valor: boolean; mudar: (v: boolean) => void; desabilitado?: boolean }) => <fieldset disabled={desabilitado} className="min-w-0 disabled:opacity-55"><Switch label={nome} checked={valor} onChange={mudar} /></fieldset>
export const Bloco = ({ titulo, children }: { titulo: string; children: ReactNode }) => <Card title={titulo}><div className="flex flex-col gap-3">{children}</div></Card>
export const Recolhivel = ({ titulo, aberto, children }: { titulo: string; aberto?: boolean; children: ReactNode }) => <details className="rounded-lg border border-line p-2 [&>:not(summary)]:mt-3" open={aberto}><summary className="cursor-pointer text-xs font-medium">{titulo}</summary>{children}</details>
