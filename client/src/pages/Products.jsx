import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { clearToken, listIngredients } from '../services/ingredientService'
import { formatRupiah, getBaseUnit } from '../utils/units'
import { ingredientCost, netProfit, sellingPrice, toNumber, totalHpp } from '../utils/hpp'
import './Products.css'

// Persentase biaya platform. Ini pengaturan, bukan data dummy; ubah sesuai kebutuhan.
const CHANNELS = [
  { id: 'offline', name: 'Offline / Toko', fee: 0 },
  { id: 'shopee', name: 'ShopeeFood', fee: 25 },
  { id: 'gofood', name: 'GoFood', fee: 20 },
  { id: 'wa', name: 'WhatsApp / Direct', fee: 0 },
]

let lineId = 1
const newLine = () => ({ id: lineId++, ingredientId: '', qty: '' })

export default function Products() {
  const [ingredients, setIngredients] = useState({ loading: true, error: '', items: [] })
  const [name, setName] = useState('')
  const [lines, setLines] = useState([newLine()])
  const [gas, setGas] = useState('')
  const [labor, setLabor] = useState('')
  const [waste, setWaste] = useState(5)
  const [margin, setMargin] = useState(30)

  // Ambil semua bahan (limit server maks 50 per halaman, jadi ambil bertahap)
  useEffect(() => {
    let cancelled = false
    async function loadAll() {
      try {
        let page = 1
        let all = []
        for (;;) {
          const { items, meta } = await listIngredients({ page, limit: 50 })
          all = all.concat(items)
          if (page >= meta.totalPages) break
          page += 1
        }
        if (!cancelled) setIngredients({ loading: false, error: '', items: all })
      } catch (err) {
        if (cancelled) return
        if (err.status === 401) {
          clearToken()
          window.location.assign('/login')
          return
        }
        setIngredients({ loading: false, error: err.message, items: [] })
      }
    }
    loadAll()
    return () => {
      cancelled = true
    }
  }, [])

  const byId = useMemo(
    () => Object.fromEntries(ingredients.items.map((i) => [i.id, i])),
    [ingredients.items]
  )

  const costLines = lines.map((l) => {
    const ing = byId[l.ingredientId]
    const pricePerBase = ing ? Number(ing.price_per_base) : 0
    return { ...l, ing, pricePerBase, cost: toNumber(l.qty) * pricePerBase }
  })

  const ingredientsTotal = ingredientCost(costLines)
  const hpp = totalHpp({ ingredientsTotal, gas, labor, wastePercent: waste })

  const updateLine = (id, patch) =>
    setLines((cur) => cur.map((l) => (l.id === id ? { ...l, ...patch } : l)))
  const removeLine = (id) => setLines((cur) => (cur.length > 1 ? cur.filter((l) => l.id !== id) : cur))

  if (ingredients.loading) return <p className="prod-status">Memuat bahan...</p>
  if (ingredients.error) return <p className="prod-status">{ingredients.error}</p>

  return (
    <div className="prod">
      <header className="prod-head">
        <h1>Kalkulasi Produk</h1>
        <p className="muted">Hitung HPP dan harga jual dari bahan baku Anda</p>
      </header>

      <div className="prod-grid">
        <div className="prod-left">
          <section className="prod-card">
            <label htmlFor="prod-name">Nama produk</label>
            <input
              id="prod-name"
              type="text"
              value={name}
              maxLength={100}
              placeholder="Contoh: Brownies Coklat Premium"
              onChange={(e) => setName(e.target.value)}
            />
          </section>

          <section className="prod-card">
            <h2>Bahan baku</h2>
            {ingredients.items.length === 0 ? (
              <p className="muted">
                Belum ada bahan. <Link to="/bahan">Tambah bahan dulu</Link>
              </p>
            ) : (
              <>
                <table className="prod-table">
                  <thead>
                    <tr>
                      <th>Bahan</th>
                      <th>Takaran</th>
                      <th className="right">Biaya</th>
                      <th aria-label="Aksi" />
                    </tr>
                  </thead>
                  <tbody>
                    {costLines.map((l) => (
                      <tr key={l.id}>
                        <td>
                          <select
                            aria-label="Pilih bahan"
                            value={l.ingredientId}
                            onChange={(e) => updateLine(l.id, { ingredientId: e.target.value })}
                          >
                            <option value="">Pilih bahan</option>
                            {ingredients.items.map((i) => (
                              <option key={i.id} value={i.id}>
                                {i.name}
                              </option>
                            ))}
                          </select>
                          {l.ing && (
                            <small className="muted">
                              {formatRupiah(l.ing.price_per_base)} per {getBaseUnit(l.ing.purchase_unit)}
                            </small>
                          )}
                        </td>
                        <td>
                          <div className="qty-box">
                            <input
                              aria-label="Takaran"
                              type="text"
                              inputMode="decimal"
                              value={l.qty}
                              onChange={(e) => updateLine(l.id, { qty: e.target.value })}
                              placeholder="0"
                            />
                            <span>{l.ing ? getBaseUnit(l.ing.purchase_unit) : ''}</span>
                          </div>
                        </td>
                        <td className="right">{formatRupiah(Math.round(l.cost))}</td>
                        <td>
                          <button
                            type="button"
                            className="link-danger"
                            onClick={() => removeLine(l.id)}
                            aria-label="Hapus baris"
                          >
                            &times;
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={2}>Subtotal bahan baku</td>
                      <td className="right">
                        <strong>{formatRupiah(Math.round(ingredientsTotal))}</strong>
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
                <button type="button" className="btn" onClick={() => setLines((c) => [...c, newLine()])}>
                  + Tambah bahan
                </button>
              </>
            )}
          </section>

          <section className="prod-card">
            <h2>Biaya operasional</h2>
            <div className="prod-two">
              <div>
                <label htmlFor="gas">Gas &amp; listrik per unit (Rp)</label>
                <input id="gas" type="text" inputMode="numeric" value={gas} onChange={(e) => setGas(e.target.value)} />
              </div>
              <div>
                <label htmlFor="labor">Tenaga kerja per unit (Rp)</label>
                <input id="labor" type="text" inputMode="numeric" value={labor} onChange={(e) => setLabor(e.target.value)} />
              </div>
            </div>
          </section>

          <section className="prod-card">
            <label htmlFor="waste">Margin susut &amp; gagal produksi: {waste}%</label>
            <input id="waste" type="range" min="0" max="30" value={waste} onChange={(e) => setWaste(Number(e.target.value))} />
          </section>

          <section className="prod-total">
            <span>TOTAL HPP / MODAL BERSIH</span>
            <strong>{formatRupiah(hpp)} <small>/ unit</small></strong>
          </section>
        </div>

        <aside className="prod-right">
          <section className="prod-card">
            <h2>Kalkulator harga jual</h2>
            <label htmlFor="margin">Margin target: {margin}%</label>
            <input id="margin" type="range" min="0" max="80" value={margin} onChange={(e) => setMargin(Number(e.target.value))} />
          </section>

          {CHANNELS.map((c) => {
            const price = hpp > 0 ? sellingPrice(hpp, margin, c.fee) : null
            return (
              <section className="prod-card channel" key={c.id}>
                <strong>{c.name}</strong>
                <small className="muted">Biaya platform {c.fee}%</small>
                <div className="prod-two">
                  <div className="price-box">
                    <span>Harga jual</span>
                    <strong>{price === null ? '-' : formatRupiah(price)}</strong>
                  </div>
                  <div className="price-box profit">
                    <span>Profit bersih</span>
                    <strong>{price === null ? '-' : formatRupiah(netProfit(price, hpp, c.fee))}</strong>
                  </div>
                </div>
              </section>
            )
          })}
        </aside>
      </div>
    </div>
  )
}