import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import AuthField from '../components/AuthField'
import { validateEmail, validatePassword } from '../utils/validation'
import { loginUser } from '../services/authService'

function Login() {
  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [feedback, setFeedback] = useState({ type: '', text: '' })
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  const blocked = new URLSearchParams(window.location.search).get('blocked') === '1'

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm({ ...form, [name]: value })
    setErrors({ ...errors, [name]: '' })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const newErrors = {
      email: validateEmail(form.email),
      password: validatePassword(form.password),
    }
    setErrors(newErrors)
    if (newErrors.email || newErrors.password) {
      setFeedback({ type: '', text: '' })
      return
    }

    setLoading(true)
    setFeedback({ type: '', text: '' })
    try {
      const data = await loginUser({ email: form.email.trim(), password: form.password })
      setFeedback({ type: 'success', text: data.message || 'Login berhasil' })
      navigate('/dashboard', { replace: true })
    } catch (error) {
      setFeedback({ type: 'error', text: error.message })
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Selamat datang kembali"
      subtitle="Masuk untuk melanjutkan perhitungan usaha Anda."
      footer={<>Belum punya akun? <Link to="/register">Daftar</Link></>}
    >
      {blocked && (
        <p className="au-alert error" role="alert">Akun Anda dinonaktifkan oleh admin.</p>
      )}
      {feedback.text && (
        <p className={`au-alert ${feedback.type === 'success' ? 'success' : 'error'}`} role="alert">
          {feedback.text}
        </p>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <AuthField
          label="Email" name="email" type="email" icon="mail"
          value={form.email} onChange={handleChange} error={errors.email}
          placeholder="nama@email.com" autoComplete="email"
        />
        <AuthField
          label="Password" name="password" type="password" icon="lock"
          value={form.password} onChange={handleChange} error={errors.password}
          placeholder="Minimal 8 karakter" autoComplete="current-password"
        />
        <button type="submit" className="au-submit" disabled={loading}>
          {loading && <span className="au-spinner" aria-hidden="true" />}
          {loading ? 'Memproses...' : 'Masuk'}
        </button>
      </form>
    </AuthLayout>
  )
}

export default Login