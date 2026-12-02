import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { clearToken } from '../services/ingredientService'
import { getSummary } from '../services/dashboardService'
import './Dashboard.css'

const rupiah = (n) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n)

export default function Dashboard() {
  const [state, setState] = useState({ loading: true, error: null, data: null })
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false

    getSummary()
      .then((res) => {
        if (!cancelled) setState({ loading: false, error: null, data: res.data })
      })
      .catch((err) => {
        if (cancelled) return
        if (err.status === 401) {
          clearToken()
          window.location.assign('/login')
          return
        }
        setState({ loading: false, error: err.message || 'Gagal memuat dasbor', data: null })
      })

    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const retry = () => {
    setState({ loading: true, error: null, data: null })
    setReloadKey((k) => k + 1)
  }

  if (state.loading) {
    return (
      <div className="dash-status-card">
        <div className="dash-spinner" aria-hidden="true" />
        <p>Memuat dashboard... (server gratis bisa butuh hingga 50 detik saat pertama dibuka)</p>
      </div>
    )
  }

  if (state.error) {
    return (
      <div className="dash-status-card dash-status-error">
        <p>{state.error}</p>
        <button type="button" className="btn primary" onClick={retry}>
          Coba lagi
        </button>
      </div>
    )
  }

  const { totalIngredients, totalValue, byCategory } = state.data
  const maxCount = Math.max(1, ...byCategory.map((c) => c.count))
  const avgValue = totalIngredients > 0 ? Math.round(totalValue / totalIngredients) : 0
  const topCategory = byCategory.reduce(
    (best, item) => (!best || item.count > best.count ? item : best),
    null
  )

  return (
    <section className="dash">
      <div className="dash-banner" role="region" aria-label="Ringkasan inventaris">
        <div className="dash-banner-left">
          <div className="dash-banner-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 9v4M12 17h.01" strokeLinecap="round" />
              <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
            </svg>
          </div>
          <div>
            <strong className="dash-banner-title">
              {totalIngredients === 0 ? 'Inventaris Bahan Belum Terisi' : 'Ringkasan Bahan Baku & Modal'}
            </strong>
            <p className="dash-banner-sub">
              {totalIngredients === 0
                ? 'Tambahkan bahan baku pertama Anda untuk menghitung total modal dan distribusi kategori.'
                : `Tercatat ${totalIngredients} bahan baku pada ${byCategory.length} kategori dengan total belanja ${rupiah(totalValue)}.`}
            </p>
          </div>
        </div>
        <Link to="/bahan" className="btn-banner">
          Kelola Bahan
        </Link>
      </div>

      <div className="dash-cards">
        <article className="dash-card">
          <div className="dash-card-top">
            <span className="dash-card-label">TOTAL BAHAN BAKU</span>
            <span className="dash-icon-badge green" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
                <path d="m3.3 7 8.7 5 8.7-5M12 22V12" />
              </svg>
            </span>
          </div>
          <strong className="dash-card-value">{totalIngredients} Bahan</strong>
          <p className="dash-card-sub">Total bahan baku terdaftar di database</p>
          <div className="dash-card-progress" aria-hidden="true">
            <div
              className="dash-card-progress-fill"
              style={{ width: totalIngredients > 0 ? '100%' : '12%' }}
            />
          </div>
        </article>

        <article className="dash-card">
          <div className="dash-card-top">
            <span className="dash-card-label">TOTAL NILAI BELANJA</span>
            <span className="dash-icon-badge purple" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="2" y="6" width="20" height="12" rx="2" />
                <circle cx="12" cy="12" r="2.5" />
                <path d="M6 12h.01M18 12h.01" strokeLinecap="round" />
              </svg>
            </span>
          </div>
          <strong className="dash-card-value">{rupiah(totalValue)}</strong>
          <p className="dash-card-sub">Akumulasi harga pembelian bahan baku</p>
          <Link to="/bahan?new=1" className="dash-card-cta-dark">
            Tambah Bahan Baru &rarr;
          </Link>
        </article>

        <article className="dash-card">
          <div className="dash-card-top">
            <span className="dash-card-label">KATEGORI TERPAKAI</span>
            <span className="dash-icon-badge amber" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 7h16M4 12h16M4 17h10" strokeLinecap="round" />
              </svg>
            </span>
          </div>
          <strong className="dash-card-value">{byCategory.length} Kategori</strong>
          <p className="dash-card-sub">Kategori yang sudah memiliki bahan</p>
          <div className="dash-mini-box">
            <span>Terbanyak</span>
            <strong>{topCategory ? `${topCategory.category} (${topCategory.count})` : 'Belum ada'}</strong>
          </div>
        </article>
      </div>

      <div className="dash-lower-grid">
        <div className="dash-panel dash-summary-panel">
          <div className="dash-panel-head">
            <div className="dash-panel-title-wrap">
              <span className="dash-title-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" strokeLinecap="round" />
                </svg>
              </span>
              <div>
                <h2>Ringkasan Nilai Bahan</h2>
                <p className="muted">Gambaran cepat biaya pembelian bahan Anda</p>
              </div>
            </div>
          </div>

          <div className="dash-stat-rows">
            <div className="dash-stat-row">
              <span>Rata-rata harga per bahan</span>
              <strong>{rupiah(avgValue)}</strong>
            </div>
            <div className="dash-stat-row">
              <span>Kategori terbanyak</span>
              <strong>{topCategory ? topCategory.category : '-'}</strong>
            </div>
          </div>

          <div className="dash-highlight-box">
            <span className="dash-highlight-label">TOTAL NILAI INVENTARIS</span>
            <strong className="dash-highlight-value">{rupiah(totalValue)}</strong>
            <Link to="/bahan" className="dash-highlight-link">
              Lihat daftar bahan baku &rarr;
            </Link>
          </div>
        </div>

        <div className="dash-panel">
          <div className="dash-panel-head">
            <div>
              <h2>Bahan per Kategori</h2>
              <p className="muted">Distribusi jumlah bahan baku berdasarkan kategori</p>
            </div>
            <div className="dash-panel-actions">
              <Link to="/bahan" className="btn">
                Lihat Semua
              </Link>
              <Link to="/bahan?new=1" className="btn primary">
                + Tambah Bahan
              </Link>
            </div>
          </div>

          {byCategory.length === 0 ? (
            <div className="dash-empty">
              <p className="muted">Belum ada data kategori bahan baku.</p>
              <Link to="/bahan" className="btn primary">
                Tambah bahan pertama
              </Link>
            </div>
          ) : (
            <div className="dash-cat-table-wrap">
              <table className="dash-cat-table">
                <thead>
                  <tr>
                    <th>Kategori</th>
                    <th>Jumlah</th>
                    <th>Proporsi</th>
                  </tr>
                </thead>
                <tbody>
                  {byCategory.map((c) => {
                    const pct = totalIngredients > 0 ? Math.round((c.count / totalIngredients) * 100) : 0
                    return (
                      <tr key={c.category}>
                        <td>
                          <span className="dash-cat-pill">{c.category}</span>
                        </td>
                        <td className="dash-cat-count">{c.count} bahan</td>
                        <td>
                          <div className="dash-bar-cell">
                            <div className="bar-track">
                              <div
                                className="bar-fill"
                                style={{ width: `${(c.count / maxCount) * 100}%` }}
                              />
                            </div>
                            <span className="dash-cat-pct">{pct}%</span>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}