'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Plus, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Farm, CropCycle } from '@/types/farm'

type FarmWithCrops = Farm & { crop_cycles: CropCycle[] }

export default function FarmsPage() {
  const [farms, setFarms] = useState<FarmWithCrops[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/farms')
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) setFarms(data)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <div className="h-7 w-48 bg-slate-200 rounded animate-pulse" />
            <div className="h-4 w-64 bg-slate-100 rounded animate-pulse mt-2" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-52 rounded-xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[1.75rem] md:text-3xl font-semibold text-slate-900 leading-tight">My farms</h1>
          <p className="text-slate-600 mt-1.5">{farms.length} farm{farms.length !== 1 ? 's' : ''} registered</p>
        </div>
        <Link href="/farms/new">
          <Button>
            <Plus className="w-4 h-4" />
            Add farm
          </Button>
        </Link>
      </div>

      {farms.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 px-5 py-10 text-center">
          <h2 className="text-xl font-semibold text-slate-800">No farms yet</h2>
          <p className="text-slate-600 mt-1 mb-5">Add a farm to track crops, plan tasks and watch the field by satellite.</p>
          <Link href="/farms/new">
            <Button>
              <Plus className="w-4 h-4" />
              Add a farm
            </Button>
          </Link>
        </div>
      ) : (
        <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
          {farms.map(farm => {
            const activeCrops = farm.crop_cycles?.filter(c => c.status === 'active') ?? []
            const facts = [
              farm.total_area_acres ? `${farm.total_area_acres} acres` : null,
              farm.soil_type ? `${farm.soil_type} soil` : null,
              farm.water_source,
            ].filter(Boolean)
            return (
              <li key={farm.id}>
                <Link href={`/farms/${farm.id}`} className="group flex h-full flex-col rounded-xl border border-slate-200 bg-white p-4 md:p-5 hover:border-slate-400">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-xl font-semibold text-slate-900">{farm.name}</h2>
                    <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-slate-700 mt-1 shrink-0" />
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{facts.length ? facts.join(' · ') : 'Details not set'}</p>
                  <div className="mt-4 pt-3 border-t border-slate-200">
                    {activeCrops.length === 0 ? (
                      <p className="text-sm text-slate-500">No crops growing</p>
                    ) : (
                      <p className="text-sm text-slate-800">
                        <span className="text-slate-500">Growing </span>
                        {activeCrops.slice(0, 4).map(c => c.crop_name).join(', ')}
                        {activeCrops.length > 4 ? ` +${activeCrops.length - 4} more` : ''}
                      </p>
                    )}
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
