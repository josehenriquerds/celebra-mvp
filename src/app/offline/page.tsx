import { WifiOff } from 'lucide-react'

export const metadata = { title: 'Sem conexão | Celebre' }

export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-[#faf7f4] p-6 text-center text-[#2a221f]">
      <WifiOff className="size-12 text-[#863f44]" aria-hidden />
      <h1 className="text-2xl font-semibold">Você está sem conexão</h1>
      <p className="max-w-sm text-sm text-[#8e7b73]">
        Assim que a internet voltar, é só tentar de novo. Convites que você já abriu continuam disponíveis.
      </p>
    </main>
  )
}
