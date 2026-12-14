'use client'

import { Download, Share } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

function isIos() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent)
}

/**
 * Botão "Instalar app". No Android/desktop usa o prompt nativo do navegador;
 * no iPhone mostra a instrução de "Adicionar à Tela de Início".
 */
export function InstallAppButton({ className, label = 'Instalar app' }: { className?: string; label?: string }) {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(false)
  const [ios, setIos] = useState(false)
  const [showIosHelp, setShowIosHelp] = useState(false)

  useEffect(() => {
    setInstalled(isStandalone())
    setIos(isIos())
    const onPrompt = (event: Event) => {
      event.preventDefault()
      setDeferred(event as BeforeInstallPromptEvent)
    }
    const onInstalled = () => {
      setInstalled(true)
      setDeferred(null)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  if (installed) return null

  if (ios) {
    return (
      <div className="flex flex-col items-center gap-2">
        <Button variant="outline" className={className} onClick={() => setShowIosHelp((v) => !v)}>
          <Download className="mr-2 size-4" /> {label}
        </Button>
        {showIosHelp && (
          <p className="max-w-xs text-sm text-muted-foreground">
            Toque em <Share className="inline size-4 align-text-bottom" aria-label="Compartilhar" /> e depois em
            <strong> Adicionar à Tela de Início</strong>.
          </p>
        )}
      </div>
    )
  }

  if (!deferred) return null

  return (
    <Button
      variant="outline"
      className={className}
      onClick={async () => {
        await deferred.prompt()
        await deferred.userChoice
        setDeferred(null)
      }}
    >
      <Download className="mr-2 size-4" /> {label}
    </Button>
  )
}
