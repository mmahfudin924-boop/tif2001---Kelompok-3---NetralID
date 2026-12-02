import axios from 'axios'

// Cadangan localhost hanya berlaku saat `npm run dev`.
// Di build produksi, VITE_API_BASE_URL wajib diisi.
const baseURL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? 'http://localhost:5000/api/v1' : undefined)

if (!baseURL) {
  throw new Error(
    'VITE_API_BASE_URL belum diisi. Atur di Environment Variables hosting lalu redeploy.'
  )
}

const api = axios.create({ baseURL })

export default api