import './Auth.css'

const FEATURES = [
  { title: 'HPP otomatis', text: 'Hitung modal per produk dari harga bahan terbaru.' },
  { title: 'Harga jual per channel', text: 'Atur margin dan komisi toko, GoFood, dan ShopeeFood.' },
  { title: 'Kas dan dasbor', text: 'Pantau uang masuk, keluar, dan komposisi pengeluaran.' },
]

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="au-page">
      <div className="au-glow au-glow-a" aria-hidden="true" />
      <div className="au-glow au-glow-b" aria-hidden="true" />

      <aside className="au-brand">
        <div className="au-logo">
          <span className="au-logo-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="4" y="3" width="16" height="18" rx="3" />
              <path d="M8 7h8M8 12h2M12 12h2M8 16h2M12 16h4" strokeLinecap="round" />
            </svg>
          </span>
          <span>HitungIn</span>
        </div>
        <h2>Hitung modal. Tentukan harga jual dengan yakin.</h2>
        <ul className="au-features">
          {FEATURES.map((f) => (
            <li key={f.title}>
              <span className="au-dot" aria-hidden="true" />
              <div>
                <strong>{f.title}</strong>
                <p>{f.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </aside>

      <main className="au-card-wrap">
        <div className="au-card">
          <div className="au-logo au-logo-mobile">
            <span className="au-logo-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="4" y="3" width="16" height="18" rx="3" />
                <path d="M8 7h8M8 12h2M12 12h2M8 16h2M12 16h4" strokeLinecap="round" />
              </svg>
            </span>
            <span>HitungIn</span>
          </div>
          <h1>{title}</h1>
          <p className="au-sub">{subtitle}</p>
          {children}
          <p className="au-footer">{footer}</p>
        </div>
      </main>
    </div>
  )
}