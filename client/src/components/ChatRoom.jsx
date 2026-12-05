import { useCallback, useEffect, useRef, useState } from 'react'
import { clearToken } from '../services/ingredientService'
import { listMessages, reportMessage, sendMessage } from '../services/chatService'
import './Chat.css'

const redirectToLogin = () => {
  clearToken()
  window.location.assign('/login')
}
const time = (v) => new Date(v).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })

export default function ChatRoom() {
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')
  const [notice, setNotice] = useState('')
  const lastRef = useRef(null)
  const endRef = useRef(null)

  const fetchNew = useCallback(async () => {
    try {
      const data = await listMessages(lastRef.current)
      if (data.length > 0) {
        lastRef.current = data[data.length - 1].created_at
        setMessages((cur) => {
          const ids = new Set(cur.map((m) => m.id))
          return [...cur, ...data.filter((m) => !ids.has(m.id))].slice(-200)
        })
      }
      setError('')
    } catch (err) {
      if (err.status === 401) return redirectToLogin()
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchNew()
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') fetchNew()
    }, 5000)
    return () => clearInterval(timer)
  }, [fetchNew])

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [messages.length])

  const submit = async (e) => {
    e.preventDefault()
    if (!text.trim()) return
    setSending(true)
    setSendError('')
    try {
      await sendMessage(text)
      setText('')
      await fetchNew()
    } catch (err) {
      if (err.status === 401) return redirectToLogin()
      setSendError(err.errors?.body || err.message)
    } finally {
      setSending(false)
    }
  }

  const report = async (m) => {
    const reason = window.prompt('Alasan melaporkan pesan ini (opsional):', '')
    if (reason === null) return
    try {
      await reportMessage(m.id, reason.trim())
      setNotice('Laporan terkirim. Terima kasih.')
    } catch (err) {
      if (err.status === 401) return redirectToLogin()
      setNotice(err.message)
    }
  }

  return (
    <div className="chat">
      <p className="chat-rules">
        Jaga kesopanan. Pelanggaran dapat dibisukan atau diblokir admin. Pesan chat umum terlihat oleh semua
        pengguna dan tidak bersifat privat.
      </p>

      <div className="chat-box" aria-live="polite">
        {loading && <p className="chat-status">Memuat chat...</p>}
        {!loading && messages.length === 0 && <p className="chat-status">Belum ada pesan. Mulai obrolan.</p>}
        {messages.map((m) => (
          <div key={m.id} className={m.mine ? 'chat-msg mine' : 'chat-msg'}>
            <div className="chat-meta">
              <strong>{m.mine ? 'Anda' : m.author}</strong>
              <span>{time(m.created_at)}</span>
              {!m.mine && (
                <button type="button" className="chat-report" onClick={() => report(m)}>
                  Laporkan
                </button>
              )}
            </div>
            <p>{m.body}</p>
          </div>
        ))}
        <div ref={endRef} />
      </div>

      {error && <p className="chat-error" role="alert">{error}</p>}
      {notice && <p className="chat-notice" role="status">{notice}</p>}

      <form className="chat-form" onSubmit={submit} noValidate>
        <input
          type="text"
          value={text}
          maxLength={500}
          placeholder="Tulis pesan..."
          aria-label="Pesan"
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" disabled={sending || !text.trim()}>{sending ? '...' : 'Kirim'}</button>
      </form>
      {sendError && <p className="chat-error" role="alert">{sendError}</p>}
    </div>
  )
}