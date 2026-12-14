const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const BRL_ROUND = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

export function formatCents(cents: number | null | undefined, round = false) {
  if (cents === null || cents === undefined) return '—'
  return (round ? BRL_ROUND : BRL).format(cents / 100)
}

/** "1.234,56" / "1234,5" / "1234" -> centavos. Devolve null se não for número. */
export function parseReaisToCents(value: string): number | null {
  const clean = value.replace(/[^\d,.-]/g, '').trim()
  if (!clean) return null
  // "15.000" e "1.234.567" usam ponto como milhar (padrão brasileiro); "12.5" segue decimal
  const normalized = clean.includes(',')
    ? clean.replace(/\./g, '').replace(',', '.')
    : /^\d{1,3}(\.\d{3})+$/.test(clean)
      ? clean.replace(/\./g, '')
      : clean
  const number = Number(normalized)
  if (!Number.isFinite(number) || number < 0) return null
  return Math.round(number * 100)
}

export function formatDateBR(iso: string | Date) {
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
}
