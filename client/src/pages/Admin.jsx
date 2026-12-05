import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { clearToken } from '../services/ingredientService'
import { hideMessage, listReports, muteUser, setUserActive } from '../services/adminService'
import { readStoredUser } from '../utils/session'
import './Admin.css'

const redirectToLogin = () => {
  clearToken()
  window.location.assign('/login')
}
const fmt = (v) => new Date(v).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export default function Admin() {
  const role = readStoredUser()?.role
  const allowed = role === 'admin' || role === 'super_admin'

  const [refreshKey, setRefreshKey] = useState(0)
  const [result, setResult] = useState({ key: '', items: [], error: '' })
  const requestKey = String(refreshKey)
  const loading = result.key !== requestKey
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    if (!allowed) return undefined
    let cancelled = false
    listReports()
      .then((items) => {
        if (!cancelled) setResult({ key: requestKey, items, error: '' })
      })
      .catch((err) => {
        if (cancelled) return
        if (err.status === 401) return redirectToLogin()
        setResult({ key: requestKey, items: [], error: err.message })
      })
    return () => {
      cancelled = true
    }
  }, [allowed, requestKey])

  // Menu disembunyikan untuk non-admin, tetapi penegakan sebenarnya ada di server
  if (!allowed) return <Navigate to="/dashboard" replace />

  const act = async (fn, okMessage) => {
    setNotice('')
    setActionError('')
    try {
      await fn()
      setNotice(okMessage)
      setRefreshKey((k) => k + 1)
    } catch (err) {
      if (err.status === 401) return redirectToLogin()
      setActionError(err.message)
    }
  }

  const onHide = (r) => {
    if (!window.confirm('Sembunyikan pesan ini dari chat?')) return
    act(() => hideMessage(r.message_id, true), 'Pesan disembunyikan')
  }
  const onMute = (r) => {
    const hours = Number(window.prompt(`Bisukan ${r.author} berapa jam? (1-720)`, '24'))
    if (!Number.isInteger(hours) || hours < 1 || hours > 720) return setActionError('Jam harus 1 sampai 720')
    act(() => muteUser(r.author_id, hours), `${r.author} dibisukan ${hours} jam`)
  }
  const onBlock = (r) => {
    if (!window.confirm(`Blokir akun ${r.author}? Pengguna tidak dapat masuk lagi.`)) return
    act(() => setUserActive(r.author_id, false), `${r.author} diblokir`)
  }

  return (
    <div className="adm">
      <h1>Moderasi</h1>
      <p className="adm-muted">Laporan chat yang belum ditangani. Semua tindakan dicatat di log audit.</p>

      {notice && <p className="adm-notice" role="status">{notice}</p>}
      {actionError && <p className="adm-error" role="alert">{actionError}</p>}
      {loading && <p className="adm-status">Memuat laporan...</p>}
      {!loading && result.error && <p className="adm-error" role="alert">{result.error}</p>}
      {!loading && !result.error && result.items.length === 0 && <p className="adm-status">Tidak ada laporan.</p>}

      <ul className="adm-list">
        {!loading && result.items.map((r) => (
          <li key={r.message_id} className="adm-card">
            <div className="adm-head">
              <strong>{r.author}</strong>
              <span className="adm-badge">{r.reports} laporan</span>
              <small className="adm-muted">{fmt(r.created_at)}</small>
            </div>
            <p className="adm-body">{r.body}</p>
            <div className="adm-actions">
              <button type="button" onClick={() => onHide(r)}>Sembunyikan pesan</button>
              <button type="button" onClick={() => onMute(r)}>Bisukan</button>
              <button type="button" className="danger" onClick={() => onBlock(r)}>Blokir akun</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}