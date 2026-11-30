'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { X, Loader2, Sprout, AlertCircle, CheckCircle2, ImageDown, ShieldCheck, Cpu, Camera, ImagePlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { compressImage, uploadDiagnosisImage } from '@/lib/upload'
import { createClient } from '@/lib/supabase/client'

const CROP_OPTIONS = [
  'Rice', 'Wheat', 'Tomato', 'Potato', 'Sugarcane',
  'Cotton', 'Maize', 'Chili', 'Onion', 'Soybean',
  'Groundnut', 'Mango', 'Banana', 'Grapes', 'Other'
]

type UIState = 'idle' | 'compressing' | 'uploading' | 'analyzing' | 'done' | 'error'

const STEPS: { key: UIState; label: string; icon: React.ElementType }[] = [
  { key: 'compressing', label: 'Optimising photos', icon: ImageDown },
  { key: 'uploading', label: 'Uploading securely', icon: ShieldCheck },
  { key: 'analyzing', label: 'AI analysis', icon: Cpu },
]

function ProgressCard({ state, seconds }: { state: UIState; seconds: number }) {
  const order = ['compressing', 'uploading', 'analyzing', 'done']
  const current = order.indexOf(state)
  return (
    <Card className="border-emerald-200" aria-live="polite">
      <CardContent className="p-5">
        <ol className="grid grid-cols-3 gap-2">
          {STEPS.map((s, i) => {
            const done = current > i
            const active = current === i
            const Icon = s.icon
            return (
              <li key={s.key} className="flex flex-col items-center text-center gap-1.5">
                <span className={`w-9 h-9 rounded-full flex items-center justify-center ${done ? 'bg-emerald-600 text-white' : active ? 'bg-emerald-100 text-emerald-700 ring-2 ring-emerald-300' : 'bg-slate-100 text-slate-400'}`}>
                  {done ? <CheckCircle2 className="w-5 h-5" /> : active ? <Loader2 className="w-5 h-5 animate-spin" /> : <Icon className="w-4 h-4" />}
                </span>
                <span className={`text-xs font-medium ${done || active ? 'text-slate-800' : 'text-slate-400'}`}>{s.label}</span>
              </li>
            )
          })}
        </ol>
        <p className="text-center text-xs text-slate-500 mt-4">
          {state === 'done' ? 'Report ready — opening it now…' : `Working… ${seconds}s`}
        </p>
        {state === 'analyzing' && seconds >= 10 && (
          <p className="text-center text-xs text-amber-700 mt-1">
            Taking longer than usual — AgriDoctor automatically tries backup AI models. This can take up to a minute.
          </p>
        )}
      </CardContent>
    </Card>
  )
}

export default function DiagnosePage() {
  const router = useRouter()
  const supabase = createClient()

  const [files, setFiles] = useState<File[]>([])
  const [previews, setPreviews] = useState<string[]>([])
  const [cropType, setCropType] = useState('')
  const [uiState, setUiState] = useState<UIState>('idle')
  const [errorMsg, setErrorMsg] = useState('')
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)

  const addFiles = useCallback((newFiles: File[]) => {
    const imageFiles = newFiles.filter(f => f.type.startsWith('image/'))
    const combined = [...files, ...imageFiles].slice(0, 5)
    setFiles(combined)
    const newPreviews = combined.map(f => URL.createObjectURL(f))
    setPreviews(newPreviews)
  }, [files])

  const removeFile = (idx: number) => {
    setFiles(prev => prev.filter((_, i) => i !== idx))
    setPreviews(prev => prev.filter((_, i) => i !== idx))
  }

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    addFiles(Array.from(e.dataTransfer.files))
  }, [addFiles])

  const handleDiagnose = async () => {
    if (!files.length || !cropType) return

    setErrorMsg('')
    setUiState('compressing')

    try {
      // Get current user
      const { data: { user: authUser } } = await supabase.auth.getUser()
      if (!authUser) {
        router.push('/login?redirect=/diagnose')
        return
      }
      const user = { id: authUser.id }

      // Compress photos in the browser (≈1280 px JPEG) — faster uploads and stays under request limits
      // One at a time: keeps memory low on budget phones (12 MP photos decode to ~48 MB each)
      const compressed: { blob: Blob; dataUrl: string }[] = []
      for (const f of files) {
        try {
          compressed.push(await compressImage(f))
        } catch {
          throw new Error(`Could not read "${f.name}". Please use a JPG or PNG photo.`)
        }
      }
      const base64Array = compressed.map(c => c.dataUrl)

      // Store the compressed images in Supabase Storage (non-fatal if it fails)
      setUiState('uploading')
      let imagePaths: string[] = []
      try {
        imagePaths = await Promise.all(compressed.map(c => uploadDiagnosisImage(c.blob, user.id)))
      } catch (uploadErr) {
        console.warn('Storage upload failed, proceeding without stored images:', uploadErr)
      }

      setUiState('analyzing')

      const res = await fetch('/api/diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64Array: base64Array, imagePaths, cropType }),
      })

      const json = await res.json()

      if (!res.ok) {
        throw new Error(json.error || 'AI analysis failed')
      }

      setUiState('done')

      // Redirect to result page
      if (json.diagnosisId) {
        router.push(`/diagnose/${json.diagnosisId}`)
      } else {
        // Store result in sessionStorage as fallback if DB save failed
        sessionStorage.setItem('pending_diagnosis', JSON.stringify({ report: json.report, cropType }))
        router.push('/diagnose/pending')
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unexpected error'
      setErrorMsg(msg)
      setUiState('error')
    }
  }

  const busy = uiState === 'compressing' || uiState === 'uploading' || uiState === 'analyzing' || uiState === 'done'
  const isDisabled = !files.length || !cropType || busy

  // Elapsed-time counter while working
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    if (!busy) return
    setSeconds(0)
    const started = Date.now()
    const id = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000)
    return () => clearInterval(id)
  }, [busy])

  const stepLabel = 'text-xs font-semibold uppercase tracking-[0.1em] text-slate-500'

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div>
        <h1 className="text-[1.75rem] md:text-3xl font-semibold text-slate-900 leading-tight">Diagnose a crop</h1>
        <p className="text-slate-600 mt-1.5">Photograph the sick leaf or stem. You’ll get the likely disease, treatment and how soon to act.</p>
      </div>

      {/* 1 — crop */}
      <section aria-labelledby="crop-label">
        <p id="crop-label" className={stepLabel}>1 · Which crop?</p>
        <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-labelledby="crop-label">
          {CROP_OPTIONS.map((c) => {
            const on = cropType === c
            return (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setCropType(c)}
                className={`h-10 px-4 rounded-full border text-sm font-medium transition-colors ${
                  on ? 'bg-emerald-800 border-emerald-800 text-white' : 'bg-white border-slate-300 text-slate-800 hover:border-slate-500'
                }`}
              >
                {c}
              </button>
            )
          })}
        </div>
      </section>

      {/* 2 — photos */}
      <section aria-labelledby="photo-label">
        <p id="photo-label" className={stepLabel}>2 · Photos of the problem</p>
        <p className="mt-2 text-sm text-slate-600">Up to 5 photos in daylight. Get close to the spots, and keep the leaf in focus.</p>

        <div
          onDrop={handleDrop}
          onDragOver={e => { e.preventDefault(); setIsDragging(true) }}
          onDragLeave={() => setIsDragging(false)}
          className={`mt-3 rounded-xl border-2 border-dashed p-4 sm:p-6 transition-colors ${isDragging ? 'border-emerald-600 bg-emerald-50' : 'border-slate-300 bg-white'}`}
        >
          {previews.length > 0 && (
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 mb-4">
              {previews.map((src, idx) => (
                <div key={idx} className="relative aspect-square rounded-lg overflow-hidden border border-slate-200">
                  <Image src={src} alt={`Photo ${idx + 1}`} fill className="object-cover" unoptimized />
                  <button
                    type="button"
                    onClick={() => removeFile(idx)}
                    className="absolute top-1 right-1 w-7 h-7 rounded-full bg-slate-950/70 text-white flex items-center justify-center"
                    aria-label={`Remove photo ${idx + 1}`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {previews.length < 5 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Button type="button" variant="outline" className="h-12" onClick={() => cameraInputRef.current?.click()}>
                <Camera className="w-5 h-5" /> Take a photo
              </Button>
              <Button type="button" variant="outline" className="h-12" onClick={() => fileInputRef.current?.click()}>
                <ImagePlus className="w-5 h-5" /> Choose from gallery
              </Button>
            </div>
          )}
          <p className="mt-3 text-xs text-slate-500 text-center">
            {previews.length}/5 photos{previews.length < 5 ? ' · on a computer you can also drag photos here' : ''}
          </p>
          <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden"
            onChange={e => { addFiles(Array.from(e.target.files ?? [])); e.target.value = '' }} />
          <input ref={fileInputRef} type="file" accept="image/*" multiple className="hidden"
            onChange={e => { addFiles(Array.from(e.target.files ?? [])); e.target.value = '' }} />
        </div>
      </section>

      {uiState === 'error' && (
        <div role="alert" className="flex items-start gap-3 p-4 rounded-xl border border-red-200 bg-red-50">
          <AlertCircle className="w-5 h-5 text-red-700 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-red-900">The analysis didn’t finish</p>
            <p className="text-sm text-red-800 mt-0.5">{errorMsg}</p>
          </div>
        </div>
      )}

      {busy && <ProgressCard state={uiState} seconds={seconds} />}

      <div className="space-y-2">
        <Button onClick={handleDiagnose} disabled={isDisabled} className="w-full h-12 text-base">
          {(uiState === 'compressing' || uiState === 'uploading' || uiState === 'analyzing') && (
            <><Loader2 className="w-5 h-5 animate-spin" /> Checking your crop…</>
          )}
          {uiState === 'done' && (<><CheckCircle2 className="w-5 h-5" /> Done, opening the report…</>)}
          {(uiState === 'idle' || uiState === 'error') && (<><Sprout className="w-5 h-5" /> Get diagnosis</>)}
        </Button>
        {!busy && (!cropType || files.length === 0) && (
          <p className="text-center text-sm text-slate-500">
            {!cropType && files.length === 0 ? 'Choose a crop and add a photo to continue.' : !cropType ? 'Choose the crop to continue.' : 'Add at least one photo to continue.'}
          </p>
        )}
      </div>
    </div>
  )
}
