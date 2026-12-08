'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> }
type DetectorCtor = new (opts: { formats: string[] }) => Detector

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf', 'qr_code']

function beep() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new Ctx()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.value = 1400
    g.gain.value = 0.08
    o.connect(g).connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + 0.08)
    o.onended = () => ctx.close()
  } catch {}
  navigator.vibrate?.(40)
}

/**
 * Tombol + dialog kamera untuk scan barcode.
 * Memakai BarcodeDetector bawaan Chrome Android; fallback ke ZXing di browser lain.
 * Mode `continuous` tetap terbuka agar kasir bisa scan banyak barang berturut-turut.
 */
export function ScannerButton({
  onCode, continuous = false, label = 'Scan kamera', className = 'btn',
}: { onCode: (code: string) => void; continuous?: boolean; label?: string; className?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)} aria-label={label}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 8v8M10 8v8M13 8v8M17 8v8" />
        </svg>
        <span>{label}</span>
      </button>
      {open && (
        <ScannerDialog
          continuous={continuous}
          onClose={() => setOpen(false)}
          onCode={(c) => {
            onCode(c)
            if (!continuous) setOpen(false)
          }}
        />
      )}
    </>
  )
}

function ScannerDialog({ onCode, onClose, continuous }: { onCode: (c: string) => void; onClose: () => void; continuous: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState('')
  const [last, setLast] = useState('')
  const lastHit = useRef({ code: '', t: 0 })
  const cb = useRef(onCode)
  useEffect(() => {
    cb.current = onCode
  }, [onCode])

  const hit = useCallback((code: string) => {
    const now = Date.now()
    if (code === lastHit.current.code && now - lastHit.current.t < 1500) return
    lastHit.current = { code, t: now }
    beep()
    setLast(code)
    cb.current(code)
  }, [])

  useEffect(() => {
    ref.current?.showModal()
    let stopped = false
    let stream: MediaStream | null = null
    let stopZxing: (() => void) | null = null
    let timer = 0

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Kamera tidak tersedia. Pastikan aplikasi dibuka lewat HTTPS.')
        return
      }
      const Native = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector
      try {
        if (Native) {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
          if (stopped) return
          const v = video.current!
          v.srcObject = stream
          await v.play()
          const det = new Native({ formats: FORMATS })
          const loop = async () => {
            if (stopped) return
            try {
              const res = await det.detect(v)
              if (res[0]?.rawValue) hit(res[0].rawValue)
            } catch {}
            timer = window.setTimeout(loop, 150)
          }
          loop()
        } else {
          const { BrowserMultiFormatReader } = await import('@zxing/browser')
          const reader = new BrowserMultiFormatReader()
          const controls = await reader.decodeFromConstraints(
            { video: { facingMode: { ideal: 'environment' } } },
            video.current!,
            (result) => {
              if (result) hit(result.getText())
            },
          )
          if (stopped) controls.stop()
          else stopZxing = () => controls.stop()
        }
      } catch (e) {
        const name = (e as Error).name
        setError(
          name === 'NotAllowedError'
            ? 'Izin kamera ditolak. Izinkan kamera di pengaturan browser lalu coba lagi.'
            : 'Kamera tidak bisa dibuka.',
        )
      }
    }
    start()
    return () => {
      stopped = true
      clearTimeout(timer)
      stopZxing?.()
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [hit])

  return (
    <dialog ref={ref} className="sheet" onClose={onClose} onCancel={onClose}>
      <div className="grid gap-3 p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-extrabold">Scan barcode</h2>
          <button type="button" className="btn btn-sm" onClick={() => ref.current?.close()}>
            {continuous ? 'Selesai' : 'Tutup'}
          </button>
        </div>
        <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-black">
          <video ref={video} className="h-full w-full object-cover" playsInline muted />
          <div className="pointer-events-none absolute inset-x-[12%] top-1/2 h-0.5 -translate-y-1/2 bg-brand shadow-[0_0_12px_#c8102e]" />
        </div>
        {error ? (
          <p className="alert text-sm">{error}</p>
        ) : (
          <p className="text-sm text-mute">
            Arahkan garis merah ke barcode. {last ? <>Terakhir: <b className="text-ink">{last}</b></> : null}
          </p>
        )}
      </div>
    </dialog>
  )
}
