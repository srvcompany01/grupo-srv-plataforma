/** A mesma hora de Belém usada nos indicadores, sem trocar a saudação após a página aparecer. */
export function saudacao(nome: string, agora: string): string {
  const hora = Number(new Intl.DateTimeFormat('pt-BR', { hour: 'numeric', hour12: false, timeZone: 'America/Belem' }).format(new Date(agora))) % 24
  return `${hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'}, ${nome.trim().split(/\s+/)[0]}`
}
