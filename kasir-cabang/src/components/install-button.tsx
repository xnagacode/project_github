'use client'

import { useEffect, useState } from 'react'

type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

/** Tombol "Pasang aplikasi" untuk Android/Chrome (muncul bila browser mengizinkan instalasi). */
export function InstallButton() {
  const [evt, setEvt] = useState<BeforeInstallPromptEvent | null>(null)
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setEvt(e as BeforeInstallPromptEvent)
    }
    const onInstalled = () => setEvt(null)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])
  if (!evt) return null
  return (
    <button
      className="rounded-full bg-white px-3 py-2 text-sm font-semibold text-brand"
      onClick={async () => {
        await evt.prompt()
        await evt.userChoice
        setEvt(null)
      }}
    >
      Pasang aplikasi
    </button>
  )
}
