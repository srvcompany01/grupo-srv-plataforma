'use client'

import { formatarContaGoogleAds } from '@/dominio/google'
import { useActionState } from 'react'
import { Campo } from '@/componentes/tarefas/tela/Campo'
import type { Resultado } from '@/servicos/acao'
import type { Cliente } from '@/servicos/clientes-plataforma'

type Acao = (estado: Resultado, form: FormData) => Promise<Resultado>

/** Cadastro do cliente: o mesmo formulário serve para criar (galeria) e editar (aba Cadastro). */
export function FormCliente({ acao, cliente, podeEditar }: { acao: Acao; cliente?: Cliente; podeEditar: boolean }) {
  const [estado, enviar, enviando] = useActionState(acao, null)
  const c = (rotulo: string, nome: string, valor?: string | null, extra?: { tipo?: string; dica?: string; exemplo?: string; largo?: boolean }) => (
    <Campo rotulo={rotulo} dica={extra?.dica} className={extra?.largo ? 'sm:col-span-2' : undefined}>
      <input name={nome} type={extra?.tipo ?? 'text'} inputMode={extra?.tipo === 'tel' ? 'tel' : undefined} defaultValue={valor ?? ''} disabled={!podeEditar} placeholder={extra?.exemplo} />
    </Campo>
  )
  return (
    <form action={enviar} className="grid gap-3 sm:grid-cols-2">
      {c('Nome', 'nome', cliente?.nome)}
      {c('Razão social', 'razaoSocial', cliente?.razaoSocial)}
      {c('CNPJ / CPF', 'documento', cliente?.documento)}
      {c('E-mail', 'email', cliente?.email, { tipo: 'email' })}
      {c('WhatsApp do cliente', 'whatsapp', cliente?.whatsapp, { tipo: 'tel', exemplo: '91 99999-9999', dica: 'O contato dele com a agência. É para onde enviamos os relatórios.' })}
      {c('WhatsApp de atendimento', 'whatsappAtendimento', cliente?.whatsappAtendimento, { tipo: 'tel', exemplo: '91 99999-9999', dica: 'Onde chegam os leads do cliente. É o botão do WhatsApp da página da bio.' })}
      <Campo rotulo="Situação">
        <select name="status" defaultValue={cliente?.status ?? 'ativo'} disabled={!podeEditar}>
          <option value="ativo">Ativo</option>
          <option value="pausado">Pausado</option>
          <option value="encerrado">Encerrado</option>
        </select>
      </Campo>
      {c('Conta do Google Ads', 'googleAds', cliente?.googleAdsId ? formatarContaGoogleAds(cliente.googleAdsId) : '', { exemplo: '123-456-7890', dica: 'O número no topo do Google Ads do cliente. A conta precisa estar ligada à MCC da agência.' })}
      {c('Biblioteca de anúncios do Meta', 'metaPagina', cliente?.metaPaginaId, { largo: true, exemplo: 'Cole o link da Biblioteca de Anúncios do cliente ou o ID da página', dica: 'Em facebook.com/ads/library, busque a página do cliente e copie o link (ele tem view_all_page_id=...).' })}
      {c('Conta de anúncios do Meta', 'metaConta', cliente?.metaContaId ? `act_${cliente.metaContaId}` : '', { largo: true, exemplo: 'act_123456789 ou o link do Gerenciador de Anúncios', dica: 'Mostra os anúncios ativos com impressões, cliques, CTR e visualizações aqui e no portal do cliente. A conta precisa estar liberada para o usuário do sistema do Meta.' })}
      {estado?.erro && <p role="alert" className="text-bad sm:col-span-2">{estado.erro}</p>}
      {estado?.ok && <p role="status" className="text-ok sm:col-span-2">{estado.ok}</p>}
      {podeEditar && <button disabled={enviando} className="botao botao-primario justify-self-start">{enviando ? 'Salvando…' : cliente ? 'Salvar cadastro' : 'Cadastrar cliente'}</button>}
    </form>
  )
}
