'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { LayoutGrid, LogOut, Loader2, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { createClient } from '@/lib/supabase/client'
import { ALL_NAV_ITEMS, MOBILE_TABS, NAV_GROUPS, activeHref } from './nav-items'

/** Phone navigation: four fixed tabs plus "More", which opens a sheet with every other page. */
export function MobileNav({ profile }: { profile: { name: string; email: string; initials: string } }) {
  const pathname = usePathname()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const active = activeHref(pathname)
  const tabs = MOBILE_TABS.map((h) => ALL_NAV_ITEMS.find((i) => i.href === h)!)
  const moreActive = !!active && !MOBILE_TABS.includes(active)

  // Close the sheet when navigating, and stop the page behind it from scrolling.
  useEffect(() => { setOpen(false) }, [pathname])
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [open])

  const signOut = async () => {
    setSigningOut(true)
    await createClient().auth.signOut()
    router.replace('/login')
    router.refresh()
  }

  return (
    <>
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 pb-safe"
        aria-label="Main"
      >
        <ul className="grid grid-cols-5">
          {tabs.map((item) => {
            const on = item.href === active
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={on ? 'page' : undefined}
                  className={cn('flex flex-col items-center gap-1 pt-2.5 pb-2 text-[11px] font-medium', on ? 'text-emerald-800' : 'text-slate-500')}
                >
                  <span className={cn('flex items-center justify-center h-7 w-12 rounded-full', on && 'bg-emerald-100')}>
                    <item.icon className="w-[20px] h-[20px]" strokeWidth={on ? 2.25 : 1.75} />
                  </span>
                  {item.short ?? item.name}
                </Link>
              </li>
            )
          })}
          <li>
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-expanded={open}
              className={cn('w-full flex flex-col items-center gap-1 pt-2.5 pb-2 text-[11px] font-medium', moreActive ? 'text-emerald-800' : 'text-slate-500')}
            >
              <span className={cn('flex items-center justify-center h-7 w-12 rounded-full', moreActive && 'bg-emerald-100')}>
                <LayoutGrid className="w-[20px] h-[20px]" strokeWidth={moreActive ? 2.25 : 1.75} />
              </span>
              More
            </button>
          </li>
        </ul>
      </nav>

      {open && (
        <div className="md:hidden fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="All pages">
          <button type="button" className="absolute inset-0 bg-slate-950/40" onClick={() => setOpen(false)} aria-label="Close" />
          <div className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-2xl bg-slate-50 pb-safe">
            <div className="sticky top-0 bg-slate-50 px-5 pt-3 pb-2 flex items-center justify-between border-b border-slate-200">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 shrink-0 rounded-full bg-emerald-900 text-amber-300 flex items-center justify-center text-sm font-bold">{profile.initials}</span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-900 truncate">{profile.name}</span>
                  <span className="block text-xs text-slate-500 truncate">{profile.email}</span>
                </span>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="w-10 h-10 -mr-2 flex items-center justify-center rounded-full text-slate-600" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-5 py-4 space-y-5">
              {NAV_GROUPS.map((group) => (
                <section key={group.label}>
                  <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">{group.label}</h3>
                  <ul className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-200 overflow-hidden">
                    {group.items.map((item) => {
                      const on = item.href === active
                      return (
                        <li key={item.href}>
                          <Link href={item.href} className={cn('flex items-center gap-3 px-4 py-3.5 text-[15px]', on ? 'text-emerald-800 font-semibold bg-emerald-50' : 'text-slate-800')}>
                            <item.icon className={cn('w-5 h-5', on ? 'text-emerald-700' : 'text-slate-500')} />
                            {item.name}
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              ))}
              <button
                type="button"
                onClick={signOut}
                disabled={signingOut}
                className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-3.5 text-[15px] font-semibold text-red-700"
              >
                {signingOut ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
                Log out
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
