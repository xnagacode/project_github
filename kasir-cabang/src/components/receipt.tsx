import { rupiah, tanggalJam } from '@/lib/format'

export type ReceiptSale = {
  no: string
  created_at: string
  subtotal: number
  discount: number
  total: number
  payment_method: string
  paid: number
  change: number
  status: string
  branch: { name: string; address: string | null } | null
  cashier: { full_name: string } | null
  items: { product_name: string; qty: number; price_tier: string; unit_price: number; line_total: number }[]
}

const METODE: Record<string, string> = { tunai: 'Tunai', qris: 'QRIS', transfer: 'Transfer' }

/** Struk untuk printer thermal 58 mm (juga tampil di layar). */
export function Receipt({ sale }: { sale: ReceiptSale }) {
  return (
    <div className="receipt print-area mx-auto w-full max-w-[320px] rounded-md border border-line p-4">
      <div className="text-center">
        <div className="text-base font-bold">Kios Pomade</div>
        <div>{sale.branch?.name}</div>
        {sale.branch?.address && <div>{sale.branch.address}</div>}
      </div>
      <hr className="my-2 border-dashed border-ink/40" />
      <div className="flex justify-between gap-2"><span>{sale.no}</span></div>
      <div className="flex justify-between gap-2">
        <span>{tanggalJam(sale.created_at)}</span>
        <span>{sale.cashier?.full_name}</span>
      </div>
      <hr className="my-2 border-dashed border-ink/40" />
      {sale.items.map((it, i) => (
        <div key={i} className="mb-1">
          <div>{it.product_name}</div>
          <div className="flex justify-between gap-2">
            <span>
              {it.qty} × {rupiah(it.unit_price)}
              {it.price_tier === 'grosir' ? ' (grosir)' : ''}
            </span>
            <span>{rupiah(it.line_total)}</span>
          </div>
        </div>
      ))}
      <hr className="my-2 border-dashed border-ink/40" />
      <Row a="Subtotal" b={rupiah(sale.subtotal)} />
      {Number(sale.discount) > 0 && <Row a="Diskon" b={'-' + rupiah(sale.discount)} />}
      <Row a="TOTAL" b={rupiah(sale.total)} bold />
      <Row a={METODE[sale.payment_method] ?? sale.payment_method} b={rupiah(sale.paid)} />
      {sale.payment_method === 'tunai' && <Row a="Kembali" b={rupiah(sale.change)} />}
      <hr className="my-2 border-dashed border-ink/40" />
      {sale.status === 'batal' && <div className="text-center font-bold">*** DIBATALKAN ***</div>}
      <div className="text-center">Terima kasih, tetap rapi!</div>
    </div>
  )
}

function Row({ a, b, bold }: { a: string; b: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between gap-2 ${bold ? 'text-base font-bold' : ''}`}>
      <span>{a}</span>
      <span>{b}</span>
    </div>
  )
}
