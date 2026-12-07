import { useState } from 'react'

const ICONS = {
  user: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 4-6 8-6s8 2 8 6" strokeLinecap="round" />
    </svg>
  ),
  mail: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="m4 7 8 6 8-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  lock: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="5" y="11" width="14" height="10" rx="3" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" strokeLinecap="round" />
    </svg>
  ),
}

export default function AuthField({
  label, name, type = 'text', value, onChange, error, placeholder, autoComplete, icon,
}) {
  const [show, setShow] = useState(false)
  const isPassword = type === 'password'
  const id = `field-${name}`

  return (
    <div className={error ? 'au-field has-error' : 'au-field'}>
      <label htmlFor={id}>{label}</label>
      <div className="au-input">
        {icon && <span className="au-icon" aria-hidden="true">{ICONS[icon]}</span>}
        <input
          id={id}
          name={name}
          type={isPassword && show ? 'text' : type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        {isPassword && (
          <button
            type="button"
            className="au-toggle"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? 'Sembunyikan password' : 'Tampilkan password'}
          >
            {show ? 'Sembunyikan' : 'Lihat'}
          </button>
        )}
      </div>
      {error && <p id={`${id}-error`} className="au-error" role="alert">{error}</p>}
    </div>
  )
}