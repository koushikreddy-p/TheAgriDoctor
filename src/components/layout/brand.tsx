import Link from 'next/link'
import { Sprout } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Wordmark: a plain leaf glyph and the name set in the serif face. */
export function Brand({ tone = 'dark', className, onClick }: { tone?: 'dark' | 'light'; className?: string; onClick?: () => void }) {
  return (
    <Link href="/" onClick={onClick} className={cn('flex items-center gap-2', className)} aria-label="AgriDoctor home">
      <Sprout className={cn('w-5 h-5', tone === 'light' ? 'text-amber-300' : 'text-emerald-700')} strokeWidth={2.25} />
      <span className={cn('font-display text-[1.35rem] font-semibold tracking-tight leading-none', tone === 'light' ? 'text-slate-50' : 'text-slate-900')}>
        AgriDoctor
      </span>
    </Link>
  )
}
