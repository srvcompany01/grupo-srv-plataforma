import { criarClienteAdmin } from '@/infra/supabase/admin'
import { dataDeHoje } from '@/dominio/filtros'

/** Vercel Cron (vercel.json). A Vercel envia `Authorization: Bearer $CRON_SECRET`. */
export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET
  if (!segredo || req.headers.get('authorization') !== `Bearer ${segredo}`) return new Response('Não autorizado', { status: 401 })
  const admin = criarClienteAdmin()
  const { data, error } = await admin.rpc('gerar_recorrencias', { p_hoje: dataDeHoje(new Date()) })
  // Automações do tipo "o vencimento for hoje". Antes da migração 94 a função não existe: só registra.
  const automacoes = await (admin as unknown as import('@supabase/supabase-js').SupabaseClient).rpc('automacoes_do_dia', { p_hoje: dataDeHoje(new Date()) })
  if (automacoes.error) console.warn('Automações do dia:', automacoes.error.message)
  if (error) {
    console.error(error)
    return Response.json({ erro: 'Falha ao gerar' }, { status: 500 })
  }
  return Response.json({ criadas: data })
}
