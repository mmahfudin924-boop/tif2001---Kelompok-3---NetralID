import { useEffect, useRef, useState } from 'react'
import { clearToken } from '../services/ingredientService'
import { changePassword, getAccount, removeAvatar, updateAccount, uploadAvatar } from '../services/accountService'
import { validateImageFile } from '../utils/imageFile'
import { saveUser } from '../utils/session'
import './Account.css'

const redirectToLogin = () => {
  clearToken()
  window.location.assign('/login')
}
const initials = (name) => (name || '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase()

export default function Account() {
  const [state, setState] = useState({ loading: true, error: '' })
  const [account, setAccount] = useState(null)
  const [profile, setProfile] = useState({ name: '', email: '', current_password: '' })
  const [pw, setPw] = useState({ current_password: '', new_password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [notice, setNotice] = useState({ avatar: '', profile: '', password: '' })
  const [busy, setBusy] = useState('')
  const fileRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    getAccount()
      .then((data) => {
        if (cancelled) return
        setAccount(data)
        setProfile({ name: data.name, email: data.email, current_password: '' })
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

  const apply = (data) => {
    setAccount(data)
    saveUser(data)
  }

  const run = async (key, fn, onOk) => {
    setBusy(key)
    setErrors({})
    setNotice({ avatar: '', profile: '', password: '' })
    try {
      await fn()
      onOk()
    } catch (err) {
      if (err.status === 401) return redirectToLogin()
      if (Object.keys(err.errors || {}).length > 0) setErrors(err.errors)
      else setErrors({ [key]: err.message })
    } finally {
      setBusy('')
    }
  }

  const onPickFile = (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    const message = validateImageFile(file)
    if (message) return setErrors({ avatar: message })
    run('avatar', async () => apply(await uploadAvatar(file)), () =>
      setNotice((n) => ({ ...n, avatar: 'Foto profil diperbarui' })))
  }

  const onSaveProfile = (e) => {
    e.preventDefault()
    run('profile', async () => {
      apply(await updateAccount(profile))
      setProfile((p) => ({ ...p, current_password: '' }))
    }, () => setNotice((n) => ({ ...n, profile: 'Data akun disimpan' })))
  }

  const onSavePassword = (e) => {
    e.preventDefault()
    if (pw.new_password !== pw.confirm) return setErrors({ confirm: 'Konfirmasi password tidak sama' })
    run('password', () => changePassword({ current_password: pw.current_password, new_password: pw.new_password }), () => {
      setPw({ current_password: '', new_password: '', confirm: '' })
      setNotice((n) => ({ ...n, password: 'Password berhasil diubah' }))
    })
  }

  if (state.loading) return <p className="acc-status">Memuat akun...</p>
  if (state.error) return <p className="acc-status">{state.error}</p>

  const err = (k) => errors[k] && <p className="acc-error">{errors[k]}</p>
  const emailChanged = profile.email.trim().toLowerCase() !== account.email

  return (
    <div className="acc">
      <h1>Akun Saya</h1>

      <section className="acc-card">
        <h2>Foto profil</h2>
        <div className="acc-avatar-row">
          <div className="acc-avatar">
            {account.avatar_url ? <img src={account.avatar_url} alt="Foto profil" /> : initials(account.name)}
          </div>
          <div className="acc-actions">
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={onPickFile} />
            <button type="button" className="acc-btn primary" disabled={busy === 'avatar'} onClick={() => fileRef.current.click()}>
              {busy === 'avatar' ? 'Mengunggah...' : 'Ganti foto'}
            </button>
            {account.avatar_url && (
              <button type="button" className="acc-btn" disabled={busy === 'avatar'}
                onClick={() => run('avatar', async () => apply(await removeAvatar()), () => setNotice((n) => ({ ...n, avatar: 'Foto dihapus' })))}>
                Hapus foto
              </button>
            )}
            <small className="acc-muted">JPG, PNG, atau WebP, maksimal 2 MB.</small>
          </div>
        </div>
        {notice.avatar && <p className="acc-notice" role="status">{notice.avatar}</p>}
        {err('avatar')}
      </section>

      <form className="acc-card" onSubmit={onSaveProfile} noValidate>
        <h2>Data akun</h2>
        <label htmlFor="a-name">Nama pengguna</label>
        <input id="a-name" type="text" maxLength={60} value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
        {err('name')}
        <label htmlFor="a-email">Email</label>
        <input id="a-email" type="email" maxLength={100} value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} />
        {err('email')}
        {emailChanged && (
          <>
            <label htmlFor="a-cur">Password saat ini (wajib untuk mengganti email)</label>
            <input id="a-cur" type="password" autoComplete="current-password" value={profile.current_password}
              onChange={(e) => setProfile({ ...profile, current_password: e.target.value })} />
            {err('current_password')}
          </>
        )}
        {err('profile')}
        {notice.profile && <p className="acc-notice" role="status">{notice.profile}</p>}
        <button type="submit" className="acc-btn primary" disabled={busy === 'profile'}>
          {busy === 'profile' ? 'Menyimpan...' : 'Simpan data akun'}
        </button>
      </form>

      <form className="acc-card" onSubmit={onSavePassword} noValidate>
        <h2>Ubah password</h2>
        <label htmlFor="p-cur">Password saat ini</label>
        <input id="p-cur" type="password" autoComplete="current-password" value={pw.current_password}
          onChange={(e) => setPw({ ...pw, current_password: e.target.value })} />
        {busy !== 'profile' && err('current_password')}
        <label htmlFor="p-new">Password baru (minimal 8 karakter)</label>
        <input id="p-new" type="password" autoComplete="new-password" value={pw.new_password}
          onChange={(e) => setPw({ ...pw, new_password: e.target.value })} />
        {err('new_password')}
        <label htmlFor="p-conf">Ulangi password baru</label>
        <input id="p-conf" type="password" autoComplete="new-password" value={pw.confirm}
          onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
        {err('confirm')}
        {err('password')}
        {notice.password && <p className="acc-notice" role="status">{notice.password}</p>}
        <button type="submit" className="acc-btn primary" disabled={busy === 'password'}>
          {busy === 'password' ? 'Menyimpan...' : 'Ubah password'}
        </button>
      </form>
    </div>
  )
}