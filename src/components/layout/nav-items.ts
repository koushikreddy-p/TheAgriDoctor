import {
  Trees, Sprout, Cloud, Home, MessageCircle, BarChart3, Users, History, Settings, Bell, Cpu, Map as MapIcon,
  type LucideIcon,
} from 'lucide-react'

export type NavItem = { name: string; short?: string; href: string; icon: LucideIcon }

/** Sidebar groups (desktop) and the "More" sheet (phone) share this list. */
export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: 'Crop care',
    items: [
      { name: 'Home', href: '/', icon: Home },
      { name: 'Diagnose a crop', short: 'Diagnose', href: '/diagnose', icon: Sprout },
      { name: 'Diagnosis history', short: 'History', href: '/diagnose/history', icon: History },
      { name: 'Disease map', href: '/diagnose/heatmap', icon: MapIcon },
      { name: 'AI advisor', short: 'Advisor', href: '/advisor', icon: MessageCircle },
    ],
  },
  {
    label: 'Farm',
    items: [
      { name: 'My farms', short: 'Farms', href: '/farms', icon: Trees },
      { name: 'Weather', href: '/weather', icon: Cloud },
      { name: 'Mandi prices', href: '/market', icon: BarChart3 },
      { name: 'Community', href: '/community', icon: Users },
    ],
  },
  {
    label: 'Account',
    items: [
      { name: 'Alerts', href: '/alerts', icon: Bell },
      { name: 'Profile', href: '/profile', icon: Settings },
      { name: 'AI engine status', href: '/ai-status', icon: Cpu },
    ],
  },
]

export const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items)

/** The four tabs always visible at the bottom of the phone screen; everything else lives under "More". */
export const MOBILE_TABS = ['/', '/diagnose', '/advisor', '/farms']

/** Highlight only the most specific matching item (e.g. /diagnose/history ≠ /diagnose). */
export function activeHref(pathname: string, hrefs: string[] = ALL_NAV_ITEMS.map((i) => i.href)) {
  const matches = (href: string) => (href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(href + '/'))
  return hrefs.filter(matches).sort((a, b) => b.length - a.length)[0]
}
