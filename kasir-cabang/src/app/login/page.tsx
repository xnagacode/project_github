import { LoginForm } from './login-form'

export const metadata = { title: 'Masuk' }

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh md:grid-cols-2">
      <section className="relative flex flex-col justify-between bg-brand p-8 text-white md:p-12">
        <div>
          <h1 className="text-5xl font-extrabold md:text-6xl">Kios Pomade</h1>
          <p className="mt-2 text-lg opacity-90">Kasir &amp; pembukuan · Aceh dan Jakarta</p>
        </div>
        <svg viewBox="0 0 340 200" className="mx-auto my-8 w-full max-w-xs" aria-hidden="true">
          <ellipse cx="170" cy="150" rx="150" ry="40" fill="#7a0a1b" />
          <rect x="20" y="60" width="300" height="90" fill="#fff" />
          <rect x="20" y="92" width="300" height="22" fill="#1f4fd1" />
          <ellipse cx="170" cy="60" rx="150" ry="40" fill="#fff" />
          <ellipse cx="170" cy="60" rx="88" ry="20" fill="none" stroke="#c8102e" strokeWidth="8" />
        </svg>
        <p className="text-sm opacity-80">Akun karyawan dibuat oleh owner di menu Karyawan.</p>
      </section>
      <section className="flex items-center justify-center p-6 md:p-12">
        <div className="w-full max-w-sm">
          <h2 className="mb-6 text-4xl font-extrabold">Masuk</h2>
          <LoginForm />
        </div>
      </section>
    </main>
  )
}
