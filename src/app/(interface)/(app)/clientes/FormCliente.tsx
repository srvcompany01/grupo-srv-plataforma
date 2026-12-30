'use client'

import { formatarContaGoogleAds } from '@/dominio/google'
import { useActionState } from 'react'
import { Button } from '@/components/ui/button'
import { Field, Input, Select } from '@/components/ui/field'
import type { Resultado } from '@/servicos/acao'
import type { Cliente } from '@/servicos/clientes-plataforma'

type Acao = (estado: Resultado, form: FormData) => Promise<Resultado>

/** Sem moldura própria: quem usa o coloca num cartão ou numa janela. */
export function FormCliente({ acao, cliente, podeEditar }: { acao: Acao; cliente?: Cliente; podeEditar: boolean }) {
  const [estado, enviar, enviando] = useActionState(acao, null)
  const c = (rotulo: string, nome: string, valor?: string | null, tipo = 'text', dica?: string, exemplo?: string) => (
    <Field label={rotulo} hint={dica}>{(p) => <Input {...p} name={nome} type={tipo} defaultValue={valor ?? ''} disabled={!podeEditar} placeholder={exemplo} />}</Field>
  )
  return (
    <form action={enviar} className="grid gap-3 sm:grid-cols-2">
      {c('Nome', 'nome', cliente?.nome)}
      <Field label="Status">{(p) => (
        <Select {...p} name="status" defaultValue={cliente?.status ?? 'ativo'} disabled={!podeEditar}>
          <option value="ativo">Ativo</option>
          <option value="pausado">Pausado</option>
          <option value="encerrado">Encerrado</option>
        </Select>
      )}</Field>
      {c('Razão social', 'razaoSocial', cliente?.razaoSocial)}
      {c('CNPJ / CPF', 'documento', cliente?.documento)}
      {c('E-mail', 'email', cliente?.email, 'email')}
      {c('WhatsApp do cliente', 'whatsapp', cliente?.whatsapp, 'tel', 'O número do próprio cliente, o contato dele com a agência. Para onde enviamos os relatórios.', '91 99999-9999')}
      {c('WhatsApp de atendimento', 'whatsappAtendimento', cliente?.whatsappAtendimento, 'tel', 'Onde chegam os leads do cliente (a equipe de atendimento dele). É o botão do WhatsApp da página da bio, com a mensagem pronta.', '91 99999-9999')}
      {c('Biblioteca de anúncios do Meta', 'metaPagina', cliente?.metaPaginaId, 'text', 'Em facebook.com/ads/library, busque a página do cliente e copie o link (ele tem view_all_page_id=...).', 'Cole o link da Biblioteca de Anúncios ou o ID da página')}
      {c('Conta de anúncios do Meta', 'metaConta', cliente?.metaContaId ? `act_${cliente.metaContaId}` : '', 'text', 'Mostra os anúncios ativos com impressões, cliques, CTR e visualizações aqui e no portal do cliente. A conta precisa estar liberada para o usuário do sistema do Meta.', 'act_123456789 ou o link do Gerenciador de Anúncios')}
      {c('Conta do Google Ads', 'googleAds', cliente?.googleAdsId ? formatarContaGoogleAds(cliente.googleAdsId) : '', 'text', 'O número que aparece no topo do Google Ads do cliente. A conta precisa estar ligada à MCC da agência.', '123-456-7890')}
      {estado?.erro && <p role="alert" className="text-bad sm:col-span-2">{estado.erro}</p>}
      {estado?.ok && <p role="status" className="text-ok sm:col-span-2">{estado.ok}</p>}
      {podeEditar && (
        <Button type="submit" variant="primary" loading={enviando} className="justify-self-start sm:col-span-2">
          {cliente ? 'Salvar cadastro' : 'Cadastrar cliente'}
        </Button>
      )}
    </form>
  )
}
