import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import AuthField from '../components/AuthField'
import { resendCode, verifyEmail } from '../services/authService'

export default function VerifyEmail() {
  const [params] = useSearchParams()
  const email = params.get('email') || ''
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const [feedback, setFeedback] = useState({ type: '', text: '' })
  const [loading, setLoading] = useState(false)
  const [wait, setWait] = useState(60)

  useEffect(() => {
    if (wait <= 0) return undefined
    const t = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  const submit = async (e) => {
    e.preventDefault()
    if (!/^\d{6}$/.test(code)) return setFeedback({ type: 'error', text: 'Masukkan 6 digit kode' })
    setLoading(true)
    setFeedback({ type: '', text: '' })
    try {
      const data = await verifyEmail({ email, code })
      setFeedback({ type: 'success', text: data.message })
      setTimeout(() => navigate('/login', { replace: true }), 1200)
    } catch (err) {
      setFeedback({ type: 'error', text: err.message })
    } finally {
      setLoading(false)
    }
  }

  const resend = async () => {
    try {
      const data = await resendCode({ email })
      setFeedback({ type: 'success', text: data.message })
      setWait(60)
    } catch (err) {
      setFeedback({ type: 'error', text: err.message })
    }
  }

  return (
    <AuthLayout
      title="Verifikasi email"
      subtitle={email ? `Kami mengirim kode 6 digit ke ${email}.` : 'Masukkan email dan kode Anda.'}
      footer={<><Link to="/login">Kembali ke halaman masuk</Link></>}
    >
      {feedback.text && (
        <p className={`au-alert ${feedback.type === 'success' ? 'success' : 'error'}`} role="alert">{feedback.text}</p>
      )}
      <form onSubmit={submit} noValidate>
        <AuthField
          label="Kode verifikasi" name="code" icon="lock"
          value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          placeholder="123456" autoComplete="one-time-code"
        />
        <button type="submit" className="au-submit" disabled={loading || !email}>
          {loading && <span className="au-spinner" aria-hidden="true" />}
          {loading ? 'Memeriksa...' : 'Verifikasi'}
        </button>
      </form>
      <p className="au-footer">
        <button type="button" onClick={resend} disabled={wait > 0 || !email}
          style={{ background: 'none', border: 'none', color: 'inherit', cursor: wait > 0 ? 'default' : 'pointer', textDecoration: 'underline' }}>
          {wait > 0 ? `Kirim ulang kode (${wait} dtk)` : 'Kirim ulang kode'}
        </button>
      </p>
    </AuthLayout>
  )
}