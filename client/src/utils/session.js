export const readStoredUser = () => {
  try {
    const raw = localStorage.getItem('user')
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

// Simpan data pengguna lalu beri tahu komponen lain (topbar) agar menyegarkan tampilan
export const saveUser = (user) => {
  const merged = { ...(readStoredUser() || {}), ...user }
  localStorage.setItem('user', JSON.stringify(merged))
  window.dispatchEvent(new Event('user-updated'))
}