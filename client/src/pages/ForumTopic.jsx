import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { clearToken } from '../services/ingredientService'
import { addReply, deleteReply, deleteTopic, getTopic } from '../services/forumService'
import './Forum.css'

const redirectToLogin = () => {
  clearToken()
  window.location.assign('/login')
}
const fmt = (v) => new Date(v).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

export default function ForumTopic() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [refreshKey, setRefreshKey] = useState(0)
  const [result, setResult] = useState({ key: '', data: null, error: '' })
  const requestKey = JSON.stringify([id, refreshKey])
  const loading = result.key !== requestKey

  const [reply, setReply] = useState('')
  const [replyError, setReplyError] = useState('')
  const [sending, setSending] = useState(false)

  useEffect(() => {
    let cancelled = false
    getTopic(id)
      .then((data) => {
        if (!cancelled) setResult({ key: requestKey, data, error: '' })
      })
      .catch((err) => {
        if (cancelled) return
        if (err.status === 401) return redirectToLogin()
        setResult({ key: requestKey, data: null, error: err.message })
      })
    return () => {
      cancelled = true
    }
  }, [id, requestKey])

  const send = async (e) => {
    e.preventDefault()
    setSending(true)
    setReplyError('')
    try {
      await addReply(id, reply)
      setReply('')
      setRefreshKey((k) => k + 1)
    } catch (err) {
      if (err.status === 401) return redirectToLogin()
      setReplyError(err.errors?.body || err.message)
    } finally {
      setSending(false)
    }
  }

  const removeTopic = async () => {
    if (!window.confirm('Hapus topik ini beserta balasannya?')) return
    try {
      await deleteTopic(id)
      navigate('/forum', { replace: true })
    } catch (err) {
      if (err.status === 401) return redirectToLogin()
      setReplyError(err.message)
    }
  }

  const removeReply = async (replyId) => {
    if (!window.confirm('Hapus balasan ini?')) return
    try {
      await deleteReply(id, replyId)
      setRefreshKey((k) => k + 1)
    } catch (err) {
      if (err.status === 401) return redirectToLogin()
      setReplyError(err.message)
    }
  }

  const t = result.data

  return (
    <div className="forum">
      <Link to="/forum" className="forum-back">&larr; Semua topik</Link>

      {loading && <p className="forum-status">Memuat topik...</p>}
      {!loading && result.error && <p className="forum-status forum-error" role="alert">{result.error}</p>}

      {!loading && t && (
        <>
          <article className="forum-card">
            <h1>{t.title}</h1>
            <small className="forum-muted">{t.author}{t.mine ? ' (Anda)' : ''} &middot; {fmt(t.created_at)}</small>
            <p className="forum-body">{t.body}</p>
            {t.mine && <button type="button" className="forum-btn danger" onClick={removeTopic}>Hapus topik</button>}
          </article>

          <h2 className="forum-sub">{t.replies.length} balasan</h2>
          <ul className="forum-list">
            {t.replies.map((r) => (
              <li key={r.id} className="forum-card">
                <small className="forum-muted">{r.author}{r.mine ? ' (Anda)' : ''} &middot; {fmt(r.created_at)}</small>
                <p className="forum-body">{r.body}</p>
                {r.mine && <button type="button" className="forum-btn danger" onClick={() => removeReply(r.id)}>Hapus</button>}
              </li>
            ))}
          </ul>

          <form className="forum-card forum-form" onSubmit={send} noValidate>
            <label htmlFor="f-reply">Tulis balasan</label>
            <textarea id="f-reply" rows={3} maxLength={1000} value={reply} onChange={(e) => setReply(e.target.value)} />
            {replyError && <p className="forum-error" role="alert">{replyError}</p>}
            <div className="forum-actions">
              <button type="submit" className="forum-btn primary" disabled={sending}>{sending ? 'Mengirim...' : 'Kirim balasan'}</button>
            </div>
          </form>
        </>
      )}
    </div>
  )
}