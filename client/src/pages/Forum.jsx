import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { clearToken } from '../services/ingredientService'
import { createTopic, listTopics } from '../services/forumService'
import ChatRoom from '../components/ChatRoom'
import './Forum.css'

const redirectToLogin = () => {
  clearToken()
  window.location.assign('/login')
}
const fmt = (v) => new Date(v).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })

export default function Forum() {
  const [tab, setTab] = useState('topik')
  const [page, setPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)
  const [result, setResult] = useState({ key: '', items: [], meta: null, error: '' })
  const requestKey = JSON.stringify([page, refreshKey])
  const loading = result.key !== requestKey

  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ title: '', body: '' })
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    listTopics(page)
      .then(({ items, meta }) => {
        if (!cancelled) setResult({ key: requestKey, items, meta, error: '' })
      })
      .catch((err) => {
        if (cancelled) return
        if (err.status === 401) return redirectToLogin()
        setResult({ key: requestKey, items: [], meta: null, error: err.message })
      })
    return () => {
      cancelled = true
    }
  }, [page, requestKey])

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setFieldErrors({})
    setFormError('')
    try {
      await createTopic({ title: form.title, body: form.body })
      setForm({ title: '', body: '' })
      setOpen(false)
      setPage(1)
      setRefreshKey((k) => k + 1)
    } catch (err) {
      if (err.status === 401) return redirectToLogin()
      if (err.status === 400 && Object.keys(err.errors).length > 0) setFieldErrors(err.errors)
      else setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const { items, meta } = result

  return (
    <div className="forum">
      <header className="forum-head">
        <div>
          <h1>Forum Diskusi</h1>
          <p className="forum-muted">Tanya jawab dan berbagi tips dengan sesama pelaku usaha</p>
        </div>
        {tab === 'topik' && !open && (
          <button type="button" className="forum-btn primary" onClick={() => setOpen(true)}>+ Topik baru</button>
        )}
      </header>

      <div className="forum-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'topik'} className={tab === 'topik' ? 'active' : ''} onClick={() => setTab('topik')}>
          Topik
        </button>
        <button type="button" role="tab" aria-selected={tab === 'chat'} className={tab === 'chat' ? 'active' : ''} onClick={() => setTab('chat')}>
          Chat
        </button>
      </div>

      {tab === 'chat' ? (
        <ChatRoom />
      ) : (
        <>
          {open && (
            <form className="forum-card forum-form" onSubmit={submit} noValidate>
              <h2>Topik baru</h2>
              <label htmlFor="f-title">Judul</label>
              <input id="f-title" type="text" maxLength={120} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              {fieldErrors.title && <p className="forum-error">{fieldErrors.title}</p>}
              <label htmlFor="f-body">Isi</label>
              <textarea id="f-body" rows={5} maxLength={2000} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
              {fieldErrors.body && <p className="forum-error">{fieldErrors.body}</p>}
              {formError && <p className="forum-error" role="alert">{formError}</p>}
              <div className="forum-actions">
                <button type="submit" className="forum-btn primary" disabled={saving}>{saving ? 'Mengirim...' : 'Kirim'}</button>
                <button type="button" className="forum-btn" onClick={() => setOpen(false)} disabled={saving}>Batal</button>
              </div>
            </form>
          )}

          {loading && <p className="forum-status">Memuat topik...</p>}
          {!loading && result.error && (
            <div className="forum-status" role="alert">
              <p className="forum-error">{result.error}</p>
              <button type="button" className="forum-btn" onClick={() => setRefreshKey((k) => k + 1)}>Coba lagi</button>
            </div>
          )}

          {!loading && !result.error && items.length === 0 && (
            <p className="forum-status">Belum ada topik. Jadilah yang pertama bertanya.</p>
          )}

          {!loading && items.length > 0 && (
            <ul className="forum-list">
              {items.map((t) => (
                <li key={t.id}>
                  <Link to={`/forum/${t.id}`} className="forum-card forum-item">
                    <strong>{t.title}</strong>
                    <span className="forum-preview">{t.preview}</span>
                    <small className="forum-muted">{t.author}{t.mine ? ' (Anda)' : ''} &middot; {fmt(t.created_at)} &middot; {t.replies} balasan</small>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {meta && meta.totalPages > 1 && (
            <nav className="forum-pager" aria-label="Navigasi halaman">
              <button type="button" className="forum-btn" disabled={meta.currentPage <= 1} onClick={() => setPage(meta.currentPage - 1)}>Sebelumnya</button>
              <span className="forum-muted">Halaman {meta.currentPage} dari {meta.totalPages}</span>
              <button type="button" className="forum-btn" disabled={meta.currentPage >= meta.totalPages} onClick={() => setPage(meta.currentPage + 1)}>Berikutnya</button>
            </nav>
          )}
        </>
      )}
    </div>
  )
}