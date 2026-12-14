/**
 * Categorias do catálogo de fornecedores.
 *
 * Cada categoria vira uma busca de texto no Google Places ("<query> em <cidade>") e
 * corresponde a uma categoria de fornecedor do evento (vendorCategories). Para criar
 * uma categoria nova basta acrescentar um item aqui.
 */
export interface CatalogCategory {
  slug: string
  label: string
  /** Categoria usada no fornecedor do evento e no cadastro de parceiros */
  vendorCategory: string
  /** Termo de busca enviado ao Google Places, em português */
  query: string
  /** Categorias de parceiros (VendorPartner.categories) que entram nesta aba */
  partnerCategories: string[]
}

export const CATALOG_CATEGORIES: CatalogCategory[] = [
  {
    slug: 'buffet',
    label: 'Buffets',
    vendorCategory: 'Buffet',
    query: 'buffet para casamentos e festas',
    partnerCategories: ['Buffet', 'Bebidas'],
  },
  {
    slug: 'espaco',
    label: 'Espaços e locais',
    vendorCategory: 'Espaço',
    query: 'espaço para eventos e casamentos',
    partnerCategories: ['Espaço'],
  },
  {
    slug: 'decoracao',
    label: 'Decoração',
    vendorCategory: 'Decoração',
    query: 'decoração de casamentos e festas',
    partnerCategories: ['Decoração', 'Flores', 'Iluminação'],
  },
  {
    slug: 'fotografia',
    label: 'Fotografia e filmagem',
    vendorCategory: 'Fotografia',
    query: 'fotógrafo de casamento',
    partnerCategories: ['Fotografia', 'Filmagem'],
  },
  {
    slug: 'doces',
    label: 'Doces e bolos',
    vendorCategory: 'Doces',
    query: 'doces finos e bolo de casamento',
    partnerCategories: ['Doces', 'Bolo'],
  },
  {
    slug: 'som',
    label: 'DJ, som e música',
    vendorCategory: 'DJ',
    query: 'DJ e banda para casamentos',
    partnerCategories: ['DJ', 'Som', 'Música ao vivo'],
  },
  {
    slug: 'cerimonial',
    label: 'Cerimonial e assessoria',
    vendorCategory: 'Cerimonial',
    query: 'cerimonialista e assessoria de casamento',
    partnerCategories: ['Cerimonial'],
  },
]

export function getCatalogCategory(slug: string | null | undefined): CatalogCategory | undefined {
  if (!slug) return undefined
  return CATALOG_CATEGORIES.find((category) => category.slug === slug)
}

const UF_REGEX = /\b([A-Z]{2})\b/

/**
 * Tenta extrair "Cidade - UF" de um endereço livre, para sugerir a cidade da busca.
 * Ex.: "Rua das Flores, 100 - Centro, Vitória - ES, 29000-000" -> "Vitória - ES".
 */
export function guessCityFromAddress(address: string | null | undefined): string {
  if (!address) return ''
  const withoutCep = address.replace(/\b\d{5}-?\d{3}\b/g, '').replace(/\bBrasil\b/gi, '')
  // Trechos separados por vírgula, quebra de linha ou " - "
  const parts = withoutCep
    .split(/,|\n|\s+-\s+/)
    .map((part) => part.trim())
    .filter(Boolean)

  for (let index = parts.length - 1; index >= 0; index -= 1) {
    const part = parts[index] ?? ''
    // "Cidade/UF" ou "Cidade-UF"
    const match = part.match(/^(.+?)\s*[-/]\s*([A-Z]{2})$/)
    const name = match?.[1]
    if (match && name && !/\d/.test(name)) return `${name.trim()} - ${match[2]}`
    // "Cidade, UF" ou "Cidade - UF"
    const previous = parts[index - 1]
    if (UF_REGEX.test(part) && part.length === 2 && previous && !/\d/.test(previous)) {
      return `${previous} - ${part}`
    }
  }

  // Sem padrão reconhecível: devolve o último trecho sem números
  return [...parts].reverse().find((part) => !/\d/.test(part)) ?? ''
}

/** Normaliza a cidade para guardar/indexar (minúsculas, sem acento, espaços simples). */
export function normalizeCity(city: string): string {
  return city
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}
