import { useEffect, useState } from 'react'
import { clearToken } from '../services/ingredientService'
import { getSettings, saveSettings } from '../services/settingsService'
import './Settings.css'

const NUMERIC = ['default_gas', 'default_labor', 'default_waste', 'default_margin', 'fee_shopee', 'fee_gofood']

const redirectToLogin = () => {
  clearToken()
  window.location.assign('/login')
}

export default function Settings() {
  const [tab, setTab] = useState('profil')
  const [state, setState] = useState({ loading: true, error: '' })
  const [form, setForm] = useState(null)
  const [fieldErrors, setFieldErrors] = useState({})
  const [notice, setNotice] = useState('')
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    getSettings()
      .then((data) => {
        if (cancelled) return
        const next = { ...data }
        for (const k of NUMERIC) next[k] = String(data[k])
        setForm(next)
        setState({ loading: false, error: '' })
      })
      .catch((err) => {
        if (cancelled) return
        if (err.status === 401) return redirectToLogin()
        setState({ loading: false, error: err.message })
      })
    return () => {
      cancelled = true
    }
  }, [])

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    setNotice('')
    setFormError('')
    setFieldErrors({})
    try {
      await saveSettings(form)
      setNotice('Pengaturan disimpan')
    } catch (err) {
      if (err.status === 401) return redirectToLogin()
      if (err.status === 400 && Object.keys(err.errors).length > 0) {
        setFieldErrors(err.errors)
        const profilKeys = ['business_name', 'culinary_category', 'whatsapp', 'address']
        setTab(Object.keys(err.errors).some((k) => profilKeys.includes(k)) ? 'profil' : 'biaya')
      } else setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  if (state.loading) return <p className="set-status">Memuat pengaturan...</p>
  if (state.error) return <p className="set-status">{state.error}</p>

  const err = (k) => fieldErrors[k] && <p className="set-error">{fieldErrors[k]}</p>

  return (
    <form className="set" onSubmit={handleSave} noValidate>
      <header className="set-head">
        <div>
          <h1>Pengaturan</h1>
          <p className="set-muted">Kelola profil usaha, biaya operasional, dan komisi saluran penjualan</p>
        </div>
        <button type="submit" className="set-btn primary" disabled={saving}>
          {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
        </button>
      </header>

      {notice && <p className="set-notice" role="status">{notice}</p>}
      {formError && <p className="set-error" role="alert">{formError}</p>}

      <div className="set-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'profil'} className={tab === 'profil' ? 'active' : ''} onClick={() => setTab('profil')}>
          Profil Usaha
        </button>
        <button type="button" role="tab" aria-selected={tab === 'biaya'} className={tab === 'biaya' ? 'active' : ''} onClick={() => setTab('biaya')}>
          Biaya Operasional &amp; Komisi
        </button>
      </div>

      {tab === 'profil' && (
        <section className="set-card">
          <h2>Informasi Dasar</h2>
          <div className="set-grid">
            <div>
              <label htmlFor="s-name">Nama toko / usaha</label>
              <input id="s-name" type="text" maxLength={100} value={form.business_name} onChange={set('business_name')} />
              {err('business_name')}
            </div>
            <div>
              <label htmlFor="s-cat">Kategori kuliner</label>
              <input id="s-cat" type="text" maxLength={60} placeholder="Contoh: Bakery & Pastry" value={form.culinary_category} onChange={set('culinary_category')} />
              {err('culinary_category')}
            </div>
          </div>
          <label htmlFor="s-wa">Nomor WhatsApp bisnis</label>
          <div className="set-wa">
            <span>+62</span>
            <input id="s-wa" type="text" inputMode="numeric" placeholder="81234567890" value={form.whatsapp} onChange={set('whatsapp')} />
          </div>
          {err('whatsapp')}
          <label htmlFor="s-addr">Alamat lengkap toko</label>
          <textarea id="s-addr" rows={3} maxLength={300} value={form.address} onChange={set('address')} />
          {err('address')}
        </section>
      )}

      {tab === 'biaya' && (
        <>
          <section className="set-card">
            <h2>Nilai bawaan kalkulasi produk</h2>
            <div className="set-grid">
              <div>
                <label htmlFor="s-gas">Gas &amp; listrik per unit (Rp)</label>
                <input id="s-gas" type="text" inputMode="numeric" value={form.default_gas} onChange={set('default_gas')} />
                {err('default_gas')}
              </div>
              <div>
                <label htmlFor="s-labor">Tenaga kerja per unit (Rp)</label>
                <input id="s-labor" type="text" inputMode="numeric" value={form.default_labor} onChange={set('default_labor')} />
                {err('default_labor')}
              </div>
              <div>
                <label htmlFor="s-waste">Susut &amp; gagal produksi (%)</label>
                <input id="s-waste" type="text" inputMode="decimal" value={form.default_waste} onChange={set('default_waste')} />
                {err('default_waste')}
              </div>
              <div>
                <label htmlFor="s-margin">Margin target (%)</label>
                <input id="s-margin" type="text" inputMode="decimal" value={form.default_margin} onChange={set('default_margin')} />
                {err('default_margin')}
              </div>
            </div>
          </section>

          <section className="set-card">
            <h2>Komisi saluran penjualan</h2>
            <div className="set-grid">
              <div>
                <label htmlFor="s-shopee">ShopeeFood (%)</label>
                <input id="s-shopee" type="text" inputMode="decimal" value={form.fee_shopee} onChange={set('fee_shopee')} />
                {err('fee_shopee')}
              </div>
              <div>
                <label htmlFor="s-gofood">GoFood (%)</label>
                <input id="s-gofood" type="text" inputMode="decimal" value={form.fee_gofood} onChange={set('fee_gofood')} />
                {err('fee_gofood')}
              </div>
            </div>
          </section>
        </>
      )}
    </form>
  )
}