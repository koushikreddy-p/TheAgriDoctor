'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { NAV_GROUPS, activeHref } from './nav-items'
import { Brand } from './brand'

/** Desktop sidebar (md and up). Phones use the bottom tab bar in mobile-nav.tsx instead. */
export function SidebarNav({ profile }: { profile: { name: string; email: string; initials: string } }) {
  const pathname = usePathname()
  const active = activeHref(pathname)

  return (
    <aside className="fixed inset-y-0 left-0 z-20 hidden md:flex w-60 flex-col bg-emerald-950 text-slate-200">
      <div className="h-16 px-5 flex items-center border-b border-white/10">
        <Brand tone="light" />
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6" aria-label="Main">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-emerald-300/70">{group.label}</p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const on = item.href === active
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={on ? 'page' : undefined}
                      className={cn(
                        'relative flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors',
                        on ? 'bg-white/10 text-white font-semibold' : 'text-slate-300 hover:text-white hover:bg-white/5'
                      )}
                    >
                      {on && <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-amber-400" aria-hidden />}
                      <item.icon className={cn('w-[18px] h-[18px]', on ? 'text-amber-300' : 'text-slate-400')} />
                      <span>{item.name}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>

      <Link href="/profile" className="m-3 flex items-center gap-3 rounded-md px-3 py-3 hover:bg-white/5 border-t border-white/10">
        <span className="w-9 h-9 shrink-0 rounded-full bg-amber-400 text-emerald-950 flex items-center justify-center text-sm font-bold">
          {profile.initials}
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-white truncate">{profile.name}</span>
          <span className="block text-xs text-slate-400 truncate">{profile.email}</span>
        </span>
      </Link>
    </aside>
  )
}
