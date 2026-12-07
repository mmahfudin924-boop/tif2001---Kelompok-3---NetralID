import { useState } from 'react'
import { Link } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import AuthField from '../components/AuthField'
import Captcha from '../components/Captcha'
import {
  validateName,
  validateEmail,
  validatePassword,
  validateConfirmPassword,
} from '../utils/validation'
import { registerUser } from '../services/authService'

const CAPTCHA_ON = Boolean(import.meta.env.VITE_TURNSTILE_SITE_KEY)

const emptyForm = {
  name: '',
  email: '',
  password: '',
  confirmPassword: '',
}

const LABELS = ['', 'Lemah', 'Cukup', 'Kuat', 'Sangat kuat']

const strength = (p) => {
  let s = 0
  if (p.length >= 8) s += 1
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s += 1
  if (/\d/.test(p)) s += 1
  if (/[^A-Za-z0-9]/.test(p)) s += 1
  return s
}

function Register() {
  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState({})
  const [feedback, setFeedback] = useState({ type: '', text: '' })
  const [loading, setLoading] = useState(false)
  const [captchaToken, setCaptchaToken] = useState('')
  const [captchaKey, setCaptchaKey] = useState(0)

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm({ ...form, [name]: value })
    setErrors({ ...errors, [name]: '' })
  }

  const resetCaptcha = () => {
    setCaptchaToken('')
    setCaptchaKey((k) => k + 1)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const newErrors = {
      name: validateName(form.name),
      email: validateEmail(form.email),
      password: validatePassword(form.password),
      confirmPassword: validateConfirmPassword(form.password, form.confirmPassword),
    }
    setErrors(newErrors)

    const hasError = Object.values(newErrors).some((err) => err)
    if (hasError) {
      setFeedback({ type: '', text: '' })
      return
    }

    if (CAPTCHA_ON && !captchaToken) {
      setFeedback({ type: 'error', text: 'Selesaikan verifikasi CAPTCHA dulu' })
      return
    }

    setLoading(true)
    setFeedback({ type: '', text: '' })
    try {
      const data = await registerUser({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        captchaToken,
      })
      setFeedback({ type: 'success', text: data.message || 'Registrasi berhasil' })
      setForm(emptyForm)
    } catch (error) {
      setFeedback({ type: 'error', text: error.message })
    } finally {
      // Token sekali pakai: selalu minta yang baru
      resetCaptcha()
      setLoading(false)
    }
  }

  const level = strength(form.password)

  return (
    <AuthLayout
      title="Buat akun baru"
      subtitle="Mulai hitung HPP dan kelola kas usaha Anda."
      footer={<>Sudah punya akun? <Link to="/login">Masuk</Link></>}
    >
      {feedback.text && (
        <p className={`au-alert ${feedback.type === 'success' ? 'success' : 'error'}`} role="alert">
          {feedback.text}
          {feedback.type === 'success' && (
            <> <Link to="/login" style={{ color: 'inherit', fontWeight: 700 }}>Masuk sekarang</Link></>
          )}
        </p>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <AuthField
          label="Nama lengkap" name="name" icon="user"
          value={form.name} onChange={handleChange} error={errors.name}
          placeholder="Nama lengkap Anda" autoComplete="name"
        />
        <AuthField
          label="Email" name="email" type="email" icon="mail"
          value={form.email} onChange={handleChange} error={errors.email}
          placeholder="nama@email.com" autoComplete="email"
        />
        <AuthField
          label="Password" name="password" type="password" icon="lock"
          value={form.password} onChange={handleChange} error={errors.password}
          placeholder="Minimal 8 karakter" autoComplete="new-password"
        />
        {form.password && (
          <div style={{ margin: '-8px 0 16px' }}>
            <div className="au-strength" data-level={level} aria-hidden="true">
              <i /><i /><i /><i />
            </div>
            <p className="au-strength-text">Kekuatan: {LABELS[level]}</p>
          </div>
        )}
        <AuthField
          label="Konfirmasi password" name="confirmPassword" type="password" icon="lock"
          value={form.confirmPassword} onChange={handleChange} error={errors.confirmPassword}
          placeholder="Ulangi password" autoComplete="new-password"
        />

        <Captcha onToken={setCaptchaToken} resetKey={captchaKey} />

        <button type="submit" className="au-submit" disabled={loading}>
          {loading && <span className="au-spinner" aria-hidden="true" />}
          {loading ? 'Memproses...' : 'Daftar'}
        </button>
      </form>
    </AuthLayout>
  )
}

export default Register