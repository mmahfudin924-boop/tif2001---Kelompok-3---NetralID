import { Turnstile } from '@marsidev/react-turnstile'

const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY

export default function Captcha({ onToken, resetKey }) {
  // Tanpa site key (lokal), widget tidak ditampilkan dan server melewati pengecekan
  if (!SITE_KEY) return null
  return (
    <div style={{ margin: '4px 0 14px' }}>
      <Turnstile
        key={resetKey}
        siteKey={SITE_KEY}
        options={{ theme: 'dark', size: 'flexible' }}
        onSuccess={onToken}
        onExpire={() => onToken('')}
        onError={() => onToken('')}
      />
    </div>
  )
}