/** Form GET rentang tanggal (bekerja tanpa JavaScript). Field tersembunyi mempertahankan parameter lain. */
export function DateRange({ from, to, keep = {} }: { from: string; to: string; keep?: Record<string, string | undefined> }) {
  return (
    <form className="flex flex-wrap items-end gap-2">
      {Object.entries(keep).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      <label className="label">
        Dari
        <input className="input" type="date" name="dari" defaultValue={from} />
      </label>
      <label className="label">
        Sampai
        <input className="input" type="date" name="sampai" defaultValue={to} />
      </label>
      <button className="btn">Tampilkan</button>
    </form>
  )
}
