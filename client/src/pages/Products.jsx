import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { clearToken, listIngredients } from '../services/ingredientService'
import { createProduct, deleteProduct, listProducts, updateProduct } from '../services/productService'
import { getSettings } from '../services/settingsService'
import { formatRupiah, getBaseUnit } from '../utils/units'
import { ingredientCost, netProfit, sellingPrice, toNumber, totalHpp } from '../utils/hpp'
import './Products.css'

let lineId = 1
const newLine = (data = {}) => ({ id: lineId++, ingredientId: '', qty: '', ...data })

const redirectToLogin = () => {
  clearToken()
  window.location.assign('/login')
}

export default function Products() {
  const [ingredients, setIngredients] = useState({ loading: true, error: '', items: [] })
  const [products, setProducts] = useState([])
  const [settings, setSettings] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [name, setName] = useState('')
  const [lines, setLines] = useState([newLine()])
  const [gas, setGas] = useState('')
  const [labor, setLabor] = useState('')
  const [waste, setWaste] = useState(5)
  const [margin, setMargin] = useState(30)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [formError, setFormError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})

  const refreshProducts = useCallback(async () => {
    try {
      setProducts(await listProducts())
    } catch (err) {
      if (err.status === 401) redirectToLogin()
      else setFormError(err.message)
    }
  }, [])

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
        const saved = await listProducts()
        // Pengaturan bersifat pelengkap: bila gagal, pakai nilai bawaan kode
        const prefs = await getSettings().catch((err) => {
          if (err.status === 401) throw err
          return null
        })
        if (cancelled) return
        setIngredients({ loading: false, error: '', items: all })
        setProducts(saved)
        if (prefs) {
          setSettings(prefs)
          setGas(prefs.default_gas ? String(prefs.default_gas) : '')
          setLabor(prefs.default_labor ? String(prefs.default_labor) : '')
          setWaste(prefs.default_waste)
          setMargin(prefs.default_margin)
        }
      } catch (err) {
        if (cancelled) return
        if (err.status === 401) {
          redirectToLogin()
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

  const channels = [
    { id: 'offline', name: 'Offline / Toko', fee: 0 },
    { id: 'shopee', name: 'ShopeeFood', fee: settings ? settings.fee_shopee : 25 },
    { id: 'gofood', name: 'GoFood', fee: settings ? settings.fee_gofood : 20 },
    { id: 'wa', name: 'WhatsApp / Direct', fee: 0 },
  ]

  const updateLine = (id, patch) =>
    setLines((cur) => cur.map((l) => (l.id === id ? { ...l, ...patch } : l)))
  const removeLine = (id) => setLines((cur) => (cur.length > 1 ? cur.filter((l) => l.id !== id) : cur))

  const resetForm = () => {
    setEditingId(null)
    setName('')
    setLines([newLine()])
    setGas(settings && settings.default_gas ? String(settings.default_gas) : '')
    setLabor(settings && settings.default_labor ? String(settings.default_labor) : '')
    setWaste(settings ? settings.default_waste : 5)
    setMargin(settings ? settings.default_margin : 30)
    setFieldErrors({})
    setFormError('')
  }

  const startEdit = (p) => {
    setEditingId(p.id)
    setName(p.name)
    setGas(String(p.gas_cost || ''))
    setLabor(String(p.labor_cost || ''))
    setWaste(p.waste_percent)
    setMargin(p.margin_percent)
    setLines(
      p.ingredients.length > 0
        ? p.ingredients.map((i) => newLine({ ingredientId: i.ingredient_id, qty: String(i.qty) }))
        : [newLine()]
    )
    setFieldErrors({})
    setFormError('')
    setNotice('')
  }

  const handleSave = async () => {
    setNotice('')
    setFormError('')
    const filled = lines.filter((l) => l.ingredientId && toNumber(l.qty) > 0)
    const errors = {}
    if (!name.trim()) errors.name = 'Nama produk wajib diisi'
    if (filled.length === 0) errors.ingredients = 'Pilih minimal satu bahan dan isi takarannya'
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    const payload = {
      name: name.trim(),
      gas_cost: toNumber(gas),
      labor_cost: toNumber(labor),
      waste_percent: waste,
      margin_percent: margin,
      ingredients: filled.map((l) => ({ ingredient_id: l.ingredientId, qty: toNumber(l.qty) })),
    }

    setSaving(true)
    try {
      if (editingId) await updateProduct(editingId, payload)
      else await createProduct(payload)
      setNotice(editingId ? 'Produk diperbarui' : 'Produk disimpan')
      resetForm()
      await refreshProducts()
    } catch (err) {
      if (err.status === 401) {
        redirectToLogin()
        return
      }
      if (err.status === 400 && Object.keys(err.errors).length > 0) setFieldErrors(err.errors)
      else setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (p) => {
    if (!window.confirm(`Hapus produk "${p.name}"?`)) return
    try {
      await deleteProduct(p.id)
      if (editingId === p.id) resetForm()
      setNotice('Produk dihapus')
      await refreshProducts()
    } catch (err) {
      if (err.status === 401) redirectToLogin()
      else setFormError(err.message)
    }
  }

  if (ingredients.loading) return <p className="prod-status">Memuat... (server gratis bisa butuh beberapa detik)</p>
  if (ingredients.error) return <p className="prod-status">{ingredients.error}</p>

  return (
    <div className="prod">
      <header className="prod-head">
        <h1>Kalkulasi Produk</h1>
        <p className="muted">Hitung HPP dan harga jual dari bahan baku Anda</p>
      </header>

      {notice && <p className="prod-notice" role="status">{notice}</p>}
      {formError && <p className="prod-error" role="alert">{formError}</p>}

      <section className="saved" aria-label="Produk tersimpan">
        <div className="saved-head">
          <h2>Produk tersimpan</h2>
          <span className="muted">{products.length} produk</span>
        </div>

        {products.length === 0 ? (
          <p className="muted saved-empty">
            Belum ada produk. Isi form di bawah lalu klik <strong>Simpan Produk</strong>.
          </p>
        ) : (
          <ul className="saved-grid">
            {products.map((p) => (
              <li key={p.id} className={p.id === editingId ? 'saved-card active' : 'saved-card'}>
                <strong className="saved-name">{p.name}</strong>
                <span className="saved-hpp">{formatRupiah(p.hpp)}</span>
                <small className="muted">HPP per unit &middot; {p.ingredients.length} bahan</small>
                <div className="saved-actions">
                  <button type="button" className="btn" onClick={() => startEdit(p)}>Ubah</button>
                  <button type="button" className="btn danger" onClick={() => handleDelete(p)}>Hapus</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="prod-grid">
        <div className="prod-left">
          <section className="prod-card">
            <label htmlFor="prod-name">
              Nama produk {editingId && <em className="muted">(mengubah produk tersimpan)</em>}
            </label>
            <input
              id="prod-name"
              type="text"
              value={name}
              maxLength={100}
              placeholder="Contoh: Brownies Coklat Premium"
              onChange={(e) => setName(e.target.value)}
            />
            {fieldErrors.name && <p className="prod-error">{fieldErrors.name}</p>}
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
                              <option key={i.id} value={i.id}>{i.name}</option>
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
                          <button type="button" className="link-danger" onClick={() => removeLine(l.id)} aria-label="Hapus baris">
                            &times;
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={2}>Subtotal bahan baku</td>
                      <td className="right"><strong>{formatRupiah(Math.round(ingredientsTotal))}</strong></td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
                {fieldErrors.ingredients && <p className="prod-error">{fieldErrors.ingredients}</p>}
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
                <input id="gas" type="text" inputMode="numeric" placeholder="0" value={gas} onChange={(e) => setGas(e.target.value)} />
                {fieldErrors.gas_cost && <p className="prod-error">{fieldErrors.gas_cost}</p>}
              </div>
              <div>
                <label htmlFor="labor">Tenaga kerja per unit (Rp)</label>
                <input id="labor" type="text" inputMode="numeric" placeholder="0" value={labor} onChange={(e) => setLabor(e.target.value)} />
                {fieldErrors.labor_cost && <p className="prod-error">{fieldErrors.labor_cost}</p>}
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

          <div className="prod-actions">
            <button type="button" className="btn primary" onClick={handleSave} disabled={saving}>
              {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Simpan Produk'}
            </button>
            {editingId && (
              <button type="button" className="btn" onClick={resetForm} disabled={saving}>
                Batal ubah
              </button>
            )}
          </div>
        </div>

        <aside className="prod-right">
          <section className="prod-card">
            <h2>Kalkulator harga jual</h2>
            <label htmlFor="margin">Margin target: {margin}%</label>
            <input id="margin" type="range" min="0" max="80" value={margin} onChange={(e) => setMargin(Number(e.target.value))} />
            {hpp === 0 && <p className="muted">Pilih bahan dan takaran untuk melihat harga jual.</p>}
            <p className="muted">
              Komisi dan nilai bawaan diatur di <Link to="/pengaturan">Pengaturan</Link>.
            </p>
          </section>

          {channels.map((c) => {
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