import Link from 'next/link'
import { requireUser } from '@/lib/auth'
import { Sprout, ArrowRight, MessageCircle } from 'lucide-react'
import { computeAlerts, alertToneClasses, type MonitorSnapshot, ndviMean } from '@/lib/alerts'
import { WeatherRadar } from '@/components/farm/weather-radar'
import { formatDate, indiaHour } from '@/lib/format'

export const dynamic = 'force-dynamic'

export default async function DashboardPage() {
  const { user, supabase } = await requireUser()

  const [
    { count: farmCount },
    { data: crops },
    { data: diagnoses },
    { data: profile },
    { data: monitoredFarms },
  ] = await Promise.all([
    supabase.from('farms').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
    supabase
      .from('crop_cycles')
      .select('id,status,growth_stage,farm_id,farms!inner(user_id)')
      .eq('farms.user_id', user.id),
    supabase
      .from('diagnoses')
      .select('id,disease_name,severity,status,crop_type,created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(5),
    supabase.from('users').select('full_name').eq('id', user.id).maybeSingle(),
    supabase
      .from('farms')
      .select('id,name,lat,lng,last_scan_at,polygon_area_ha,latest_monitor_snapshot')
      .eq('user_id', user.id)
      .not('agro_polygon_id', 'is', null)
      .order('last_scan_at', { ascending: false }),
  ])

  // Pick any farm with coords as fallback radar centre (first monitored farm, else any farm with lat/lng)
  const { data: anyFarmWithCoords } = (monitoredFarms && monitoredFarms.length > 0)
    ? { data: null }
    : await supabase
        .from('farms')
        .select('id,name,lat,lng')
        .eq('user_id', user.id)
        .not('lat', 'is', null)
        .not('lng', 'is', null)
        .limit(1)
        .maybeSingle()
        .then((r) => ({ data: r.data ? [r.data] : null }))

  const radarTarget =
    monitoredFarms?.find((f) => typeof f.lat === 'number' && typeof f.lng === 'number')
      ?? anyFarmWithCoords?.[0]
      ?? null

  const activeCrops = (crops ?? []).filter((c) => c.status === 'active').length
  const openIssues = (diagnoses ?? []).filter(
    (d) => d.status === 'open' && (d.severity === 'high' || d.severity === 'critical')
  ).length

  const healthScore = (() => {
    const total = diagnoses?.length ?? 0
    if (total === 0) return activeCrops > 0 ? 100 : null
    const criticalWeight = (diagnoses ?? []).reduce((acc, d) => {
      if (d.status === 'resolved') return acc
      switch (d.severity) {
        case 'critical': return acc + 25
        case 'high': return acc + 15
        case 'medium': return acc + 8
        case 'low': return acc + 3
        default: return acc
      }
    }, 0)
    return Math.max(10, 100 - criticalWeight)
  })()

  const displayName = profile?.full_name || user.email?.split('@')[0] || 'Farmer'

  // — Per-farm field health (only farms with Agro monitoring enabled)
  type MonitoredFarm = {
    id: string
    name: string
    last_scan_at: string | null
    polygon_area_ha: number | null
    latest_monitor_snapshot: MonitorSnapshot
  }
  const fieldHealth = (monitoredFarms ?? []).map((f) => {
    const farm = f as unknown as MonitoredFarm
    const alerts = computeAlerts(farm.latest_monitor_snapshot)
    const critical = alerts.filter((a) => a.level === 'critical').length
    const warning = alerts.filter((a) => a.level === 'warning').length
    const snap = farm.latest_monitor_snapshot
    const ndvi = ndviMean(snap) ?? null
    const moisture = snap?.soil?.moisture ?? null
    const tempK = snap?.weather?.main?.temp ?? null
    return {
      id: farm.id,
      name: farm.name,
      last_scan_at: farm.last_scan_at,
      area_ha: farm.polygon_area_ha,
      ndvi,
      moisture,
      tempC: typeof tempK === 'number' ? tempK - 273.15 : null,
      critical,
      warning,
    }
  })
  const totalCritical = fieldHealth.reduce((s, f) => s + f.critical, 0)
  const totalWarning = fieldHealth.reduce((s, f) => s + f.warning, 0)

  // Upcoming pending tasks across all user's crops (next 14 days)
  const in14d = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)
  const { data: upcomingTasks } = await supabase
    .from('crop_tasks')
    .select('id,task_name,category,priority,due_date,crop_cycle_id,crop_cycles!inner(crop_name,farm_id,farms!inner(user_id,name))')
    .eq('status', 'pending')
    .eq('crop_cycles.farms.user_id', user.id)
    .lte('due_date', in14d)
    .order('due_date', { ascending: true, nullsFirst: false })
    .limit(6)

  type UpcomingTask = {
    id: string
    task_name: string
    category: string | null
    priority: string | null
    due_date: string | null
    crop_cycles: { crop_name: string; farms: { name: string } }
  }
  const tasks = (upcomingTasks ?? []) as unknown as UpcomingTask[]

  const today = new Date()
  const greeting = (() => {
    const h = indiaHour(today) // server runs in UTC; greet by Indian time
    if (h < 12) return 'Good morning'
    if (h < 17) return 'Good afternoon'
    return 'Good evening'
  })()
  const dateLabel = formatDate(today, { weekday: 'long', month: 'long', day: 'numeric' })

  const firstName = displayName.split(/\s+/)[0]
  const statusLine =
    openIssues > 0
      ? `${openIssues} crop problem${openIssues > 1 ? 's need' : ' needs'} attention.`
      : totalCritical > 0
      ? `${totalCritical} critical field alert${totalCritical > 1 ? 's' : ''} from satellite monitoring.`
      : tasks.length > 0
      ? `${tasks.length} task${tasks.length > 1 ? 's' : ''} planned for the next two weeks.`
      : 'Nothing urgent on your farms today.'

  const healthWord = healthScore === null ? 'No data yet' : healthScore >= 80 ? 'Good' : healthScore >= 50 ? 'Watch closely' : 'Needs attention'

  const stats = [
    { label: 'Farm health', value: healthScore !== null ? `${healthScore}` : '—', unit: healthScore !== null ? '/100' : '', note: healthWord, tone: healthScore !== null && healthScore < 50 ? 'text-red-700' : 'text-slate-900' },
    { label: 'Active crops', value: String(activeCrops), unit: '', note: `on ${farmCount ?? 0} farm${farmCount === 1 ? '' : 's'}`, tone: 'text-slate-900' },
    { label: 'Open problems', value: String(openIssues), unit: '', note: `${diagnoses?.length ?? 0} recent diagnoses`, tone: openIssues > 0 ? 'text-red-700' : 'text-slate-900' },
    { label: 'Field alerts', value: String(totalCritical + totalWarning), unit: '', note: fieldHealth.length ? `${totalCritical} critical` : 'monitoring off', tone: totalCritical > 0 ? 'text-red-700' : 'text-slate-900' },
  ]

  const dueLabel = (due: string | null) => {
    if (!due) return { text: 'No date', tone: 'text-slate-500' }
    const d = Math.ceil((new Date(due).getTime() - Date.now()) / 86400000)
    if (d < 0) return { text: `${Math.abs(d)} day${d === -1 ? '' : 's'} late`, tone: 'text-red-700 font-semibold' }
    if (d === 0) return { text: 'Today', tone: 'text-amber-800 font-semibold' }
    if (d === 1) return { text: 'Tomorrow', tone: 'text-amber-800 font-semibold' }
    return { text: `In ${d} days`, tone: 'text-slate-600' }
  }

  const severityLabel = (s: string | null, name: string | null) => {
    if (/healthy/i.test(name ?? '')) return { text: 'Healthy', dot: 'bg-emerald-600', tone: 'text-emerald-800' }
    switch (s) {
      case 'critical': return { text: 'Critical', dot: 'bg-red-600', tone: 'text-red-800' }
      case 'high': return { text: 'High', dot: 'bg-red-500', tone: 'text-red-700' }
      case 'medium': return { text: 'Medium', dot: 'bg-amber-500', tone: 'text-amber-800' }
      case 'low': return { text: 'Low', dot: 'bg-slate-400', tone: 'text-slate-600' }
      default: return { text: 'Unknown', dot: 'bg-slate-300', tone: 'text-slate-500' }
    }
  }

  const scanAgo = (iso: string | null) => {
    if (!iso) return 'never scanned'
    const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
    if (mins < 1) return 'scanned just now'
    if (mins < 60) return `scanned ${mins} min ago`
    const hrs = Math.floor(mins / 60)
    if (hrs < 24) return `scanned ${hrs} h ago`
    return `scanned ${Math.floor(hrs / 24)} d ago`
  }

  return (
    <div className="space-y-8 md:space-y-10">
      {/* Greeting */}
      <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-5">
        <div>
          <p className="text-sm text-slate-500">{dateLabel}</p>
          <h1 className="mt-1 text-[1.9rem] md:text-4xl font-semibold text-slate-900 leading-tight">
            {greeting}, {firstName}
          </h1>
          <p className={`mt-2 text-base ${openIssues > 0 || totalCritical > 0 ? 'text-red-700 font-medium' : 'text-slate-600'}`}>{statusLine}</p>
        </div>
        <div className="grid grid-cols-2 md:flex gap-2">
          <Link href="/diagnose" className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800">
            <Sprout className="w-4 h-4" /> Diagnose a crop
          </Link>
          <Link href="/advisor" className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-100">
            <MessageCircle className="w-4 h-4" /> Ask the advisor
          </Link>
        </div>
      </header>

      {/* At a glance */}
      <section aria-label="At a glance" className="grid grid-cols-2 lg:grid-cols-4 rounded-xl border border-slate-200 bg-white overflow-hidden divide-slate-200 [&>*]:border-slate-200 [&>*:nth-child(odd)]:border-r [&>*:nth-child(-n+2)]:border-b lg:[&>*]:border-b-0 lg:[&>*:not(:last-child)]:border-r">
        {stats.map((s) => (
          <div key={s.label} className="p-4 md:p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">{s.label}</p>
            <p className={`mt-2 font-display text-3xl md:text-4xl font-semibold tabular leading-none ${s.tone}`}>
              {s.value}<span className="text-base font-sans font-normal text-slate-500">{s.unit}</span>
            </p>
            <p className="mt-2 text-sm text-slate-600">{s.note}</p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 lg:gap-10">
        {/* Tasks */}
        <section className="lg:col-span-3">
          <SectionHead title="Next two weeks" link={{ href: '/farms', label: 'All farms' }} />
          {tasks.length === 0 ? (
            <Empty text="No tasks due in the next 14 days." action={{ href: '/farms', label: 'Plan tasks for a crop' }} />
          ) : (
            <ul className="divide-y divide-slate-200 border-y border-slate-200">
              {tasks.slice(0, 6).map((t) => {
                const due = dueLabel(t.due_date)
                const prio = (t.priority ?? '').toLowerCase()
                return (
                  <li key={t.id} className="flex items-start gap-3 py-3">
                    <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${prio === 'high' ? 'bg-red-600' : prio === 'low' ? 'bg-slate-300' : 'bg-amber-500'}`} aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-medium text-slate-900">{t.task_name}</p>
                      <p className="text-sm text-slate-500 truncate">
                        {t.crop_cycles?.crop_name} · {t.crop_cycles?.farms?.name}{prio === 'high' ? ' · high priority' : ''}
                      </p>
                    </div>
                    <span className={`text-sm whitespace-nowrap ${due.tone}`}>{due.text}</span>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        {/* Field health */}
        <section className="lg:col-span-2">
          <SectionHead title="Field health" link={fieldHealth.length ? undefined : { href: '/farms', label: 'Turn on' }} />
          {fieldHealth.length === 0 ? (
            <Empty text="Turn on satellite monitoring for a farm to see crop health, soil moisture and temperature here." action={{ href: '/farms', label: 'Choose a farm' }} />
          ) : (
            <ul className="space-y-3">
              {fieldHealth.map((f) => {
                const sev: 'critical' | 'warning' | 'info' = f.critical > 0 ? 'critical' : f.warning > 0 ? 'warning' : 'info'
                const tone = alertToneClasses(sev)
                return (
                  <li key={f.id}>
                    <Link href={`/farms/${f.id}`} className="block rounded-xl border border-slate-200 bg-white p-4 hover:border-slate-400">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate">{f.name}</p>
                          <p className="text-sm text-slate-500">{f.area_ha ? `${f.area_ha.toFixed(1)} ha · ` : ''}{scanAgo(f.last_scan_at)}</p>
                        </div>
                        {(f.critical > 0 || f.warning > 0) && (
                          <span className={`text-xs font-semibold px-2 py-0.5 rounded-md whitespace-nowrap ${tone.chip}`}>
                            {f.critical > 0 ? `${f.critical} critical` : `${f.warning} warning${f.warning > 1 ? 's' : ''}`}
                          </span>
                        )}
                      </div>
                      <dl className="mt-3 grid grid-cols-3 gap-2">
                        <Reading label="Crop health" value={f.ndvi !== null ? f.ndvi.toFixed(2) : '—'} hint={f.ndvi === null ? '' : f.ndvi >= 0.6 ? 'dense' : f.ndvi >= 0.4 ? 'moderate' : f.ndvi >= 0.2 ? 'stressed' : 'poor'} />
                        <Reading label="Soil moisture" value={f.moisture !== null ? `${(f.moisture * 100).toFixed(0)}%` : '—'} />
                        <Reading label="Air temp" value={f.tempC !== null ? `${f.tempC.toFixed(0)}°C` : '—'} />
                      </dl>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Recent diagnoses */}
      <section>
        <SectionHead title="Recent diagnoses" link={{ href: '/diagnose/history', label: 'View all' }} />
        {(!diagnoses || diagnoses.length === 0) ? (
          <Empty text="No diagnoses yet. Photograph a leaf to get your first report." action={{ href: '/diagnose', label: 'Diagnose a crop' }} />
        ) : (
          <ul className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-200 overflow-hidden">
            {diagnoses.map((d) => {
              const sev = severityLabel(d.severity, d.disease_name)
              return (
                <li key={d.id}>
                  <Link href={`/diagnose/${d.id}`} className="flex items-center gap-4 px-4 py-3.5 hover:bg-slate-50">
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-semibold text-slate-900 truncate">{d.disease_name || 'Unknown condition'}</p>
                      <p className="text-sm text-slate-500 capitalize">{d.crop_type} · {formatDate(d.created_at)}{d.status === 'resolved' ? ' · resolved' : ''}</p>
                    </div>
                    <span className={`inline-flex items-center gap-1.5 text-sm font-medium ${sev.tone}`}>
                      <span className={`w-2 h-2 rounded-full ${sev.dot}`} aria-hidden />{sev.text}
                    </span>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden />
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {/* Radar */}
      <section>
        <SectionHead
          title="Rain radar"
          sub={radarTarget ? radarTarget.name : undefined}
          link={radarTarget ? { href: `/farms/${radarTarget.id}`, label: 'Open farm' } : undefined}
        />
        {radarTarget && typeof radarTarget.lat === 'number' && typeof radarTarget.lng === 'number' ? (
          <div className="rounded-xl border border-slate-200 bg-white p-2 md:p-3">
            <WeatherRadar lat={radarTarget.lat} lng={radarTarget.lng} height={360} />
          </div>
        ) : (
          <Empty text="Set a farm’s location to see live rain over your fields." action={{ href: '/farms', label: 'Go to my farms' }} />
        )}
      </section>
    </div>
  )
}

function SectionHead({ title, sub, link }: { title: string; sub?: string; link?: { href: string; label: string } }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h2 className="text-xl md:text-[1.4rem] font-semibold text-slate-900">
        {title}
        {sub && <span className="ml-2 font-sans text-sm font-normal text-slate-500">{sub}</span>}
      </h2>
      {link && (
        <Link href={link.href} className="text-sm font-semibold text-emerald-800 hover:underline underline-offset-4 whitespace-nowrap">
          {link.label}
        </Link>
      )}
    </div>
  )
}

function Empty({ text, action }: { text: string; action?: { href: string; label: string } }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 px-5 py-6">
      <p className="text-[15px] text-slate-600">{text}</p>
      {action && (
        <Link href={action.href} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-emerald-800 hover:underline underline-offset-4">
          {action.label} <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      )}
    </div>
  )
}

function Reading({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="font-display text-xl font-semibold text-slate-900 tabular leading-tight">{value}</dd>
      {hint ? <dd className="text-xs text-slate-500">{hint}</dd> : null}
    </div>
  )
}
