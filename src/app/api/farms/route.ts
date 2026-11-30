import { NextRequest, NextResponse } from 'next/server'
import { getUser } from '@/lib/auth'
import { serverError } from '@/lib/api-error'

export async function GET() {
  try {
    const { user, supabase } = await getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { data, error } = await supabase
      .from('farms')
      .select('*, crop_cycles(*)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })

    if (error) throw error
    return NextResponse.json(data)
  } catch (err: unknown) {
    return serverError('/api/farms', err)
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, supabase } = await getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const body = await req.json()
    const { name, total_area_acres, lat, lng, soil_type, water_source } = body

    if (!name) return NextResponse.json({ error: 'Farm name is required' }, { status: 400 })

    const toNullIfBlank = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v)
    const toNumOrNull = (v: unknown) => {
      if (v === '' || v === null || v === undefined) return null
      const n = Number(v)
      return Number.isFinite(n) ? n : null
    }

    const la = toNumOrNull(lat), lo = toNumOrNull(lng)
    if ((la !== null && (la < -90 || la > 90)) || (lo !== null && (lo < -180 || lo > 180))) {
      return NextResponse.json({ error: 'Latitude must be between -90 and 90, longitude between -180 and 180' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('farms')
      .insert({
        user_id: user.id,
        name: name.trim(),
        total_area_acres: toNumOrNull(total_area_acres),
        lat: toNumOrNull(lat),
        lng: toNumOrNull(lng),
        soil_type: toNullIfBlank(soil_type),
        water_source: toNullIfBlank(water_source),
      })
      .select('*')
      .single()

    if (error) {
      console.error('[/api/farms POST] insert error:', error)
      return serverError('/api/farms', error)
    }
    return NextResponse.json(data, { status: 201 })
  } catch (err: unknown) {
    return serverError('/api/farms', err)
  }
}
