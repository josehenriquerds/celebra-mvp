import {
  BarChart3,
  CalendarDays,
  ClipboardCheck,
  Clock,
  FileDown,
  Filter,
  Gift,
  Inbox,
  MessageCircle,
  LayoutDashboard,
  LibraryBig,
  ListChecks,
  Settings,
  Store,
  Ticket,
  UserCog,
  Users,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react'

export type EventNavBadgeKey = 'pendingRsvp' | 'openTasks'

export interface EventNavItem {
  name: string
  /** Caminho relativo a /events/:id ('' = visão geral) */
  href: string
  icon: LucideIcon
  /** Palavras extras para a busca rápida */
  keywords?: string
  badge?: EventNavBadgeKey
}

export interface EventNavGroup {
  label: string
  items: EventNavItem[]
}

export const EVENT_NAV: EventNavGroup[] = [
  {
    label: 'Planejamento',
    items: [
      { name: 'Visão geral', href: '', icon: LayoutDashboard, keywords: 'inicio painel dashboard' },
      { name: 'Calendário', href: '/calendar', icon: CalendarDays, keywords: 'agenda datas' },
      { name: 'Tarefas', href: '/tasks', icon: ListChecks, keywords: 'checklist pendencias', badge: 'openTasks' },
      { name: 'Fornecedores', href: '/vendors', icon: Store, keywords: 'buffet contratos' },
      {
        name: 'Catálogo',
        href: '/vendors/marketplace',
        icon: LibraryBig,
        keywords: 'buscar buffet espaco local decoracao fotografo google maps',
      },
      { name: 'Orçamentos', href: '/vendors/quotes', icon: Inbox, keywords: 'propostas fornecedores avaliacoes' },
    ],
  },
  {
    label: 'Convidados',
    items: [
      { name: 'Convidados', href: '/guests', icon: Users, keywords: 'lista rsvp convites', badge: 'pendingRsvp' },
      { name: 'Segmentos', href: '/segments', icon: Filter, keywords: 'grupos recados filtros' },
      { name: 'Mesas', href: '/tables', icon: UtensilsCrossed, keywords: 'assentos mapa' },
      { name: 'Presentes', href: '/gifts', icon: Gift, keywords: 'lista de presentes' },
    ],
  },
  {
    label: 'Dia do evento',
    items: [
      { name: 'Check-in', href: '/checkin', icon: ClipboardCheck, keywords: 'entrada qr presença' },
      { name: 'Cartelas de bingo', href: '/bingo', icon: Ticket, keywords: 'jogo sorteio' },
    ],
  },
  {
    label: 'Equipe e comunicação',
    items: [
      { name: 'Equipe', href: '/team', icon: UserCog, keywords: 'cerimonialista co-organizador convidar acesso' },
      { name: 'WhatsApp', href: '/whatsapp', icon: MessageCircle, keywords: 'convites mensagens envio oficial' },
    ],
  },
  {
    label: 'Análise',
    items: [
      { name: 'Relatórios', href: '/reports', icon: BarChart3, keywords: 'graficos metricas' },
      { name: 'Exportações', href: '/exports', icon: FileDown, keywords: 'pdf excel etiquetas' },
      { name: 'Timeline', href: '/timeline', icon: Clock, keywords: 'historico atividades' },
    ],
  },
]

export const EVENT_SETTINGS_ITEM: EventNavItem = {
  name: 'Configurações',
  href: '/settings',
  icon: Settings,
  keywords: 'evento preferencias lgpd marca',
}

/** Atalhos da barra inferior no celular */
export const MOBILE_TABS: EventNavItem[] = [
  EVENT_NAV[0]!.items[0]!,
  EVENT_NAV[1]!.items[0]!,
  EVENT_NAV[2]!.items[0]!,
  EVENT_NAV[0]!.items[2]!,
]

export const ALL_EVENT_NAV_ITEMS: EventNavItem[] = [
  ...EVENT_NAV.flatMap((group) => group.items),
  EVENT_SETTINGS_ITEM,
]
