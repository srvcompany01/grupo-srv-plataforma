/** Cores das etiquetas, todas escuras o bastante para texto branco por cima. */
export const CORES_ETIQUETA = ['#00796b', '#3949ab', '#ad1457', '#2e7d32', '#e65100', '#a67c00', '#6a1b9a', '#1565c0', '#c62828', '#4e342e', '#455a64']

/** A mesma etiqueta nasce sempre com a mesma cor, na tela e no banco. */
export function corDaEtiquetaNova(nome: string): string {
  let n = 0
  for (const c of nome.trim().toLocaleLowerCase('pt-BR')) n = (n * 31 + c.codePointAt(0)!) % 9973
  return CORES_ETIQUETA[n % CORES_ETIQUETA.length]
}
