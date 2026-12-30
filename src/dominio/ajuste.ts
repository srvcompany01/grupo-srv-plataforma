// Motivos prontos do pedido de ajuste do cliente. Vão junto no texto do pedido (sem mudança no banco).
export const MOTIVOS_DE_AJUSTE = ['Trocar mídia', 'Revisar texto', 'Ajustar tom da mensagem', 'Revisar gramática', 'Campos não preenchidos']

export function textoDoAjuste(motivos: string[], comentario: string): string {
  const texto = comentario.trim()
  if (!motivos.length) return texto
  const lista = `Motivos: ${motivos.join(', ')}.`
  return texto ? `${lista} ${texto}` : lista
}
