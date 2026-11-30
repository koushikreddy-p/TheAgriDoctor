import { Sidebar } from "@/components/layout/sidebar";
import { Navbar } from "@/components/layout/navbar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { requireUser } from "@/lib/auth";

function initialsOf(name: string, email: string) {
  const src = (name || email || '').trim()
  if (!src) return 'U'
  const parts = src.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return src.slice(0, 2).toUpperCase()
}

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, supabase } = await requireUser()
  const { data: profile } = await supabase
    .from('users')
    .select('full_name')
    .eq('id', user.id)
    .maybeSingle()

  const name = profile?.full_name || (user.user_metadata?.full_name as string | undefined) || user.email?.split('@')[0] || 'Farmer'
  const email = user.email || ''
  const profileInfo = { name, email, initials: initialsOf(name, email) }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop: fixed sidebar. Phone: bottom tab bar. */}
      <Sidebar profile={profileInfo} />
      <MobileNav profile={profileInfo} />

      <div className="flex-1 min-w-0 md:ml-60 flex flex-col min-h-screen">
        <Navbar profile={profileInfo} />
        {/* Bottom padding keeps content clear of the phone tab bar. */}
        <main className="flex-1 px-4 pt-4 pb-28 sm:px-6 sm:pt-6 md:pb-10 lg:px-10 lg:pt-8">
          <div className="max-w-6xl mx-auto">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
