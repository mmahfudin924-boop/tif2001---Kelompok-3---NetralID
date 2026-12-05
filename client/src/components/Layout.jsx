import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import './Layout.css'
import { clearToken } from '../services/ingredientService'
import { getAccount } from '../services/accountService'
import { readStoredUser, saveUser } from '../utils/session'

const getInitials = (name) => {
  if (!name || typeof name !== 'string') return 'KC'
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'KC'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

export default function Layout() {
  const navigate = useNavigate()
  const [quickSearch, setQuickSearch] = useState('')
  const [user, setUser] = useState(readStoredUser)

  useEffect(() => {
    const sync = () => setUser(readStoredUser())
    window.addEventListener('user-updated', sync)
    getAccount().then(saveUser).catch(() => {}) // segarkan nama/foto/peran dari server
    return () => window.removeEventListener('user-updated', sync)
  }, [])

  const logout = () => {
    clearToken()
    navigate('/login', { replace: true })
  }

  const handleQuickSearch = (event) => {
    event.preventDefault()
    const query = quickSearch.trim()
    navigate(query ? `/bahan?q=${encodeURIComponent(query)}` : '/bahan')
  }

  const linkClass = ({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')
  const displayName = user?.name || 'Pengguna'
  const displaySub = user?.email || 'Manajemen Bahan Baku'
  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin'

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="4" y="3" width="16" height="18" rx="3" />
              <path d="M8 7h8M8 12h2M12 12h2M16 12h0M8 16h2M12 16h4" strokeLinecap="round" />
            </svg>
          </span>
          <span className="brand-text">HitungIn</span>
        </div>

        <nav className="nav" aria-label="Navigasi utama">
          <NavLink to="/dashboard" className={linkClass}>
            <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
              <rect x="3" y="3" width="7" height="7" rx="1.5" />
              <rect x="14" y="3" width="7" height="7" rx="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1.5" />
              <rect x="14" y="14" width="7" height="7" rx="1.5" />
            </svg>
            <span>Dashboard</span>
          </NavLink>

          <NavLink to="/bahan" className={linkClass}>
            <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
              <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
              <path d="m3.3 7 8.7 5 8.7-5M12 22V12" />
            </svg>
            <span>Manajemen Bahan</span>
          </NavLink>

          <NavLink to="/produk" className={linkClass}>
            <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
              <rect x="4" y="3" width="16" height="18" rx="3" />
              <path d="M8 7h8M8 12h2M12 12h2M8 16h2M12 16h4" strokeLinecap="round" />
            </svg>
            <span>Kalkulasi Produk</span>
          </NavLink>

          <NavLink to="/kas" className={linkClass}>
            <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
              <rect x="2" y="6" width="20" height="12" rx="2" />
              <circle cx="12" cy="12" r="2.5" />
            </svg>
            <span>Halaman Kas</span>
          </NavLink>

          <NavLink to="/forum" className={linkClass}>
            <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            <span>Forum Diskusi</span>
          </NavLink>

          <NavLink to="/pengaturan" className={linkClass}>
            <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
              <circle cx="12" cy="12" r="3" />
              <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" strokeLinecap="round" />
            </svg>
            <span>Pengaturan</span>
          </NavLink>

          {isAdmin && (
            <NavLink to="/admin" className={linkClass}>
              <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
              </svg>
              <span>Moderasi</span>
            </NavLink>
          )}
        </nav>

        <div className="sidebar-footer">
          <div className="account-card">
            <span className="account-card-label">Akun Aktif</span>
            <strong className="account-card-name">{displayName}</strong>
            <button type="button" className="logout" onClick={logout}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <form className="topbar-search" onSubmit={handleQuickSearch} role="search">
            <svg className="topbar-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              value={quickSearch}
              onChange={(event) => setQuickSearch(event.target.value)}
              placeholder="Cari bahan baku..."
              aria-label="Cari bahan cepat"
            />
          </form>

          <Link to="/akun" className="topbar-user" aria-label="Akun saya">
            <div className="topbar-user-meta">
              <span className="topbar-user-name">{displayName}</span>
              <span className="topbar-user-sub">{displaySub}</span>
            </div>
            <div className="topbar-avatar">
              {user?.avatar_url ? <img src={user.avatar_url} alt="" /> : getInitials(displayName)}
            </div>
          </Link>
        </header>

        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}