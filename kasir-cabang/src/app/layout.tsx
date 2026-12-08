import type { Metadata, Viewport } from 'next'
import { Archivo, Big_Shoulders } from 'next/font/google'
import { SwRegister } from '@/components/sw-register'
import './globals.css'

const archivo = Archivo({ variable: '--font-archivo', subsets: ['latin'] })
const display = Big_Shoulders({ variable: '--font-display-face', subsets: ['latin'], weight: ['700', '800'], adjustFontFallback: false })

export const metadata: Metadata = {
  title: { default: 'Kasir Kios Pomade', template: '%s · Kasir Kios Pomade' },
  description: 'Kasir dan pembukuan untuk cabang Aceh dan Jakarta',
  applicationName: 'Kasir Kios Pomade',
  appleWebApp: { capable: true, title: 'Kasir Pomade', statusBarStyle: 'default' },
  icons: { icon: '/icons/icon-192.png', apple: '/icons/apple-touch-icon.png' },
}

export const viewport: Viewport = {
  themeColor: '#c8102e',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="id" className={`${archivo.variable} ${display.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {children}
        <SwRegister />
      </body>
    </html>
  )
}
