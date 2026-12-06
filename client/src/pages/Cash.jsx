import { useEffect, useState } from 'react'
import { clearToken } from '../services/ingredientService'
import { createCash, deleteCash, getCash, updateCash } from '../services/cashService'
import { formatRupiah } from '../utils/units'
import './Cash.css'

const CATEGORIES = {
  masuk: ['Penjualan', 'Modal', 'Pemasukan lain'],
  keluar: ['Bahan baku', 'Operasional', 'Gaji', 'Peralatan', 'Pengeluaran lain'],
}
const DONUT_COLORS = ['#2563eb', '#60a5fa', '#93c5fd', '#f59e0b', '#94a3b8']
const MONTH_NAMES = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

const pad = (n) => String(n).padStart(2, '0')
const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const emptyForm = () => ({ type: 'masuk', category: 'Penjualan', entry_date: today(), amount: '', note: '' })

// Geser bulan "YYYY-MM" sebanyak delta bulan
const shiftMonth = (value, delta) => {
  const [y, m] = value.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

const redirectToLogin = () => {
  clearToken()
  window.location.assign('/login')
}

function TrendChart({ daily }) {
  if (daily.length === 0) return <p className="cash-muted">Belum ada transaksi bulan ini.</p>
  const W = 600
  const H = 200
  const max = Math.max(1, ...daily.flatMap((d) => [d.in, d.out]))
  const x = (i) => (daily.length === 1 ? W / 2 : 20 + (i * (W - 40)) / (daily.length - 1))
  const y = (v) => H - 20 - (v / max) * (H - 40)
  const line = (key) => daily.map((d, i) => `${x(i)},${y(d[key])}`).join(' ')
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className="cash-chart" role="img" aria-label="Tren kas masuk dan keluar per hari">
        <line x1="20" y1={H - 20} x2={W - 20} y2={H - 20} stroke="#e2e8f0" />
        <polyline points={line('in')} fill="none" stroke="#16a34a" strokeWidth="2.5" />
        <polyline points={line('out')} fill="none" stroke="#dc2626" strokeWidth="2.5" />
        {daily.map((d, i) => (
          <g key={d.date}>
            <circle cx={x(i)} cy={y(d.in)} r="3.5" fill="#16a34a" />
            <circle cx={x(i)} cy={y(d.out)} r="3.5" fill="#dc2626" />
            <text x={x(i)} y={H - 4} textAnchor="middle" fontSize="10" fill="#64748b">{d.date.slice(8)}</text>
          </g>
        ))}
      </svg>
      <div className="cash-legend">
        <span><i style={{ background: '#16a34a' }} /> Masuk</span>
        <span><i style={{ background: '#dc2626' }} /> Keluar</span>
      </div>
    </>
  )
}

function Donut({ items }) {
  const total = items.reduce((s, i) => s + i.total, 0)
  if (total === 0) return <p className="cash-muted">Belum ada pengeluaran bulan ini.</p>

  // Hitung persen dan posisi awal tiap irisan tanpa mengubah variabel luar
  const slices = items.map((it, i) => {
    const pct = (it.total / total) * 100
    const before = items.slice(0, i).reduce((s, x) => s + (x.total / total) * 100, 0)
    return { ...it, pct, offset: 25 - before, color: DONUT_COLORS[i % DONUT_COLORS.length] }
  })

  return (
    <div className="cash-donut-wrap">
      <svg viewBox="0 0 36 36" className="cash-donut" role="img" aria-label="Komposisi pengeluaran per kategori">
        <circle cx="18" cy="18" r="15.9155" fill="none" stroke="#f1f5f9" strokeWidth="5" />
        {slices.map((s) => (
          <circle
            key={s.category}
            cx="18" cy="18" r="15.9155" fill="none"
            stroke={s.color} strokeWidth="5"
            strokeDasharray={`${s.pct} ${100 - s.pct}`}
            strokeDashoffset={s.offset}
          />
        ))}
      </svg>
      <ul className="cash-donut-legend">
        {slices.map((s) => (
          <li key={s.category}>
            <i style={{ background: s.color }} />
            <span>{s.category}</span>
            <strong>{Math.round(s.pct)}%</strong>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function Cash() {
  const [month, setMonth] = useState(() => today().slice(0, 7))
  const [refreshKey, setRefreshKey] = useState(0)
  const [result, setResult] = useState({ key: '', data: null, error: '' })
  const requestKey = JSON.stringify([month, refreshKey])
  const loading = result.key !== requestKey

  const [form, setForm] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    getCash(month)
      .then((res) => {
        if (!cancelled) setResult({ key: requestKey, data: res.data, error: '' })
      })
      .catch((err) => {
        if (cancelled) return
        if (err.status === 401) {
          redirectToLogin()
          return
        }
        setResult({ key: requestKey, data: null, error: err.message })
      })
    return () => {
      cancelled = true
    }
  }, [month, requestKey])

  const openNew = () => {
    setEditingId(null)
    setForm(emptyForm())
    setFieldErrors({})
    setFormError('')
    setNotice('')
  }
  const openEdit = (e) => {
    setEditingId(e.id)
    setForm({ type: e.type, category: e.category, entry_date: e.entry_date, amount: String(e.amount), note: e.note || '' })
    setFieldErrors({})
    setFormError('')
    setNotice('')
  }
  const closeForm = () => {
    setForm(null)
    setEditingId(null)
  }
  const setField = (field) => (ev) => setForm({ ...form, [field]: ev.target.value })
  const setType = (ev) => {
    const type = ev.target.value
    setForm({ ...form, type, category: CATEGORIES[type][0] })
  }

  const handleSubmit = async (ev) => {
    ev.preventDefault()
    const amount = Number(String(form.amount).replace(',', '.'))
    const errors = {}
    if (!Number.isFinite(amount) || amount <= 0) errors.amount = 'Jumlah harus lebih dari 0'
    if (!form.entry_date) errors.entry_date = 'Tanggal wajib diisi'
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setSaving(true)
    setFormError('')
    try {
      const payload = { ...form, amount, note: form.note.trim() }
      if (editingId) await updateCash(editingId, payload)
      else await createCash(payload)
      setNotice(editingId ? 'Transaksi diperbarui' : 'Transaksi dicatat')
      closeForm()
      setRefreshKey((k) => k + 1)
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

  const handleDelete = async (e) => {
    if (!window.confirm('Hapus transaksi ini?')) return
    try {
      await deleteCash(e.id)
      setNotice('Transaksi dihapus')
      setRefreshKey((k) => k + 1)
    } catch (err) {
      if (err.status === 401) redirectToLogin()
      else setFormError(err.message)
    }
  }

  const data = result.data
  const currentYear = new Date().getFullYear()
  const selectedYear = Number(month.slice(0, 4))
  const years = Array.from({ length: 11 }, (_, i) => currentYear - 5 + i)
  if (!years.includes(selectedYear)) years.push(selectedYear)
  years.sort((a, b) => a - b)

  return (
    <div className="cash">
      <header className="cash-head">
        <div>
          <h1>Kas</h1>
          <p className="cash-muted">Catat uang masuk dan keluar usaha Anda</p>
        </div>
        <div className="cash-tools">
          <div className="cash-month">
            <button type="button" className="cash-btn" aria-label="Bulan sebelumnya" onClick={() => setMonth(shiftMonth(month, -1))}>
              &lsaquo;
            </button>
            <select
              aria-label="Bulan"
              value={month.slice(5)}
              onChange={(e) => setMonth(`${month.slice(0, 4)}-${e.target.value}`)}
            >
              {MONTH_NAMES.map((n, i) => (
                <option key={n} value={pad(i + 1)}>{n}</option>
              ))}
            </select>
            <select
              aria-label="Tahun"
              value={month.slice(0, 4)}
              onChange={(e) => setMonth(`${e.target.value}-${month.slice(5)}`)}
            >
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
            <button type="button" className="cash-btn" aria-label="Bulan berikutnya" onClick={() => setMonth(shiftMonth(month, 1))}>
              &rsaquo;
            </button>
          </div>
          {!form && <button type="button" className="cash-btn primary" onClick={openNew}>+ Catat transaksi</button>}
        </div>
      </header>

      {notice && <p className="cash-notice" role="status">{notice}</p>}
      {formError && <p className="cash-error" role="alert">{formError}</p>}

      {form && (
        <form className="cash-card cash-form" onSubmit={handleSubmit} noValidate>
          <h2>{editingId ? 'Ubah transaksi' : 'Catat transaksi'}</h2>
          <div className="cash-form-grid">
            <div>
              <label htmlFor="c-type">Jenis</label>
              <select id="c-type" value={form.type} onChange={setType}>
                <option value="masuk">Kas masuk</option>
                <option value="keluar">Kas keluar</option>
              </select>
            </div>
            <div>
              <label htmlFor="c-cat">Kategori</label>
              <select id="c-cat" value={form.category} onChange={setField('category')}>
                {CATEGORIES[form.type].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              {fieldErrors.category && <p className="cash-error">{fieldErrors.category}</p>}
            </div>
            <div>
              <label htmlFor="c-date">Tanggal</label>
              <input id="c-date" type="date" value={form.entry_date} onChange={setField('entry_date')} />
              {fieldErrors.entry_date && <p className="cash-error">{fieldErrors.entry_date}</p>}
            </div>
            <div>
              <label htmlFor="c-amount">Jumlah (Rp)</label>
              <input id="c-amount" type="text" inputMode="numeric" placeholder="0" value={form.amount} onChange={setField('amount')} />
              {fieldErrors.amount && <p className="cash-error">{fieldErrors.amount}</p>}
            </div>
          </div>
          <label htmlFor="c-note">Catatan (opsional)</label>
          <input id="c-note" type="text" maxLength={200} value={form.note} onChange={setField('note')} />
          {fieldErrors.note && <p className="cash-error">{fieldErrors.note}</p>}
          <div className="cash-actions">
            <button type="submit" className="cash-btn primary" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan'}</button>
            <button type="button" className="cash-btn" onClick={closeForm} disabled={saving}>Batal</button>
          </div>
        </form>
      )}

      {loading && <p className="cash-status">Memuat kas... (server gratis kadang perlu beberapa detik)</p>}

      {!loading && result.error && (
        <div className="cash-status" role="alert">
          <p className="cash-error">{result.error}</p>
          <button type="button" className="cash-btn" onClick={() => setRefreshKey((k) => k + 1)}>Coba lagi</button>
        </div>
      )}

      {!loading && data && (
        <>
          <div className="cash-cards">
            <article className="cash-card">
              <span className="cash-label">SALDO BULAN INI</span>
              <strong className={data.summary.balance < 0 ? 'cash-big neg' : 'cash-big'}>{formatRupiah(data.summary.balance)}</strong>
            </article>
            <article className="cash-card">
              <span className="cash-label">TOTAL KAS MASUK</span>
              <strong className="cash-big pos">{formatRupiah(data.summary.totalIn)}</strong>
            </article>
            <article className="cash-card">
              <span className="cash-label">TOTAL KAS KELUAR</span>
              <strong className="cash-big neg">{formatRupiah(data.summary.totalOut)}</strong>
            </article>
          </div>

          <div className="cash-two">
            <section className="cash-card">
              <h2>Tren kas harian</h2>
              <TrendChart daily={data.daily} />
            </section>
            <section className="cash-card">
              <h2>Komposisi pengeluaran</h2>
              <Donut items={data.byCategory} />
            </section>
          </div>

          <section className="cash-card">
            <h2>Daftar transaksi</h2>
            {data.entries.length === 0 ? (
              <p className="cash-muted">Belum ada transaksi di bulan ini.</p>
            ) : (
              <div className="cash-table-wrap">
                <table className="cash-table">
                  <thead>
                    <tr><th>Tanggal</th><th>Kategori</th><th>Catatan</th><th className="right">Jumlah</th><th aria-label="Aksi" /></tr>
                  </thead>
                  <tbody>
                    {data.entries.map((e) => (
                      <tr key={e.id}>
                        <td>{e.entry_date}</td>
                        <td><span className={`cash-pill ${e.type}`}>{e.category}</span></td>
                        <td>{e.note || '-'}</td>
                        <td className={`right ${e.type === 'masuk' ? 'pos' : 'neg'}`}>
                          {e.type === 'masuk' ? '+' : '-'}{formatRupiah(e.amount)}
                        </td>
                        <td className="cash-row-actions">
                          <button type="button" className="cash-btn" onClick={() => openEdit(e)}>Ubah</button>
                          <button type="button" className="cash-btn danger" onClick={() => handleDelete(e)}>Hapus</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}