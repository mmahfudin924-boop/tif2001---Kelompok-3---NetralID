import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  clearToken,
  createIngredient,
  deleteIngredient,
  getIngredientHistory,
  listCategories,
  listIngredients,
  updateIngredient,
  uploadIngredientImage,
} from '../services/ingredientService'
import useDebounce from '../hooks/useDebounce'
import {
  UNIT_GROUPS,
  describeConversion,
  formatRupiah,
  getBaseUnit,
  pricePerBase,
} from '../utils/units'
import {
  parseQty,
  validateIngredientName,
  validateIngredientPrice,
  validateIngredientQty,
  validateIngredientUnit,
} from '../utils/ingredientValidation'
import { validateImageFile } from '../utils/imageFile'
import { buildPageItems } from '../utils/pageItems'
import './ingredients.css'

const PAGE_LIMIT = 10
const emptyForm = { name: '', unit: '', qty: '', price: '', categoryId: '' }
const noImage = { file: null, previewUrl: '' }

const redirectToLogin = () => {
  clearToken()
  window.location.assign('/login')
}

const formatDate = (value) =>
  new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })

const BADGE_TONES = ['blue', 'green', 'purple', 'amber', 'teal']
const getBadgeTone = (categoryName) => {
  if (!categoryName) return 'neutral'
  let hash = 0
  for (let i = 0; i < categoryName.length; i += 1) {
    hash = (hash * 31 + categoryName.charCodeAt(i)) % BADGE_TONES.length
  }
  return BADGE_TONES[Math.abs(hash) % BADGE_TONES.length]
}

export default function Ingredients() {
  const [searchParams, setSearchParams] = useSearchParams()
  const urlQuery = searchParams.get('q') || ''

  // Pencarian, filter, dan halaman. Perubahan pencarian ditunda 400 ms agar server tidak dipanggil di setiap huruf.
  const [search, setSearch] = useState(urlQuery)
  const [prevUrlQuery, setPrevUrlQuery] = useState(urlQuery)
  if (urlQuery !== prevUrlQuery) {
    setPrevUrlQuery(urlQuery)
    setSearch(urlQuery)
    setPage(1)
  }

  const debouncedSearch = useDebounce(search, 400)
  const [categoryIds, setCategoryIds] = useState([])
  const [page, setPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)

  const [categories, setCategories] = useState([])
  // Hasil disimpan bersama kunci permintaannya. Selama kunci hasil belum sama dengan kunci terbaru, tampilan memuat.
  const [result, setResult] = useState({ key: '', items: [], meta: null, error: '' })
  const requestKey = JSON.stringify([debouncedSearch.trim(), categoryIds, page, refreshKey])
  const loading = result.key !== requestKey

  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')

  const [form, setForm] = useState(() => (searchParams.get('new') === '1' ? emptyForm : null))
  const [editingId, setEditingId] = useState(null)
  const [editingImageUrl, setEditingImageUrl] = useState('')
  const [image, setImage] = useState(noImage)
  const [imageError, setImageError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const [historyItem, setHistoryItem] = useState(null)
  const [history, setHistory] = useState([])
  const [historyLoading, setHistoryLoading] = useState(false)

  const previewRef = useRef('')

  useEffect(() => {
    let cancelled = false
    listCategories()
      .then((data) => {
        if (!cancelled) setCategories(data)
      })
      .catch((err) => {
        if (!cancelled && err.status === 401) redirectToLogin()
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    listIngredients({
      search: debouncedSearch.trim(),
      category: categoryIds.join(','),
      page,
      limit: PAGE_LIMIT,
    })
      .then(({ items, meta }) => {
        if (cancelled) return
        // Halaman terakhir kosong (misalnya setelah menghapus bahan terakhir di halaman itu): mundur satu halaman.
        if (items.length === 0 && meta.currentPage > meta.totalPages) {
          setPage(meta.totalPages)
          return
        }
        setResult({ key: requestKey, items, meta, error: '' })
      })
      .catch((err) => {
        if (cancelled) return
        if (err.status === 401) {
          redirectToLogin()
          return
        }
        setResult({ key: requestKey, items: [], meta: null, error: err.message })
      })
    return () => {
      cancelled = true
    }
  }, [debouncedSearch, categoryIds, page, requestKey])

  // Membebaskan alamat pratinjau gambar saat halaman ditutup.
  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    },
    []
  )

  const handleSearchChange = (event) => {
    setSearch(event.target.value)
    setPage(1)
  }

  const toggleCategory = (id) => {
    setCategoryIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id]
    )
    setPage(1)
  }

  const clearCategories = () => {
    setCategoryIds([])
    setPage(1)
  }

  const resetImage = () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    previewRef.current = ''
    setImage(noImage)
    setImageError('')
  }

  const clearNewQueryParam = () => {
    if (searchParams.has('new')) {
      const next = new URLSearchParams(searchParams)
      next.delete('new')
      setSearchParams(next, { replace: true })
    }
  }

  const openNew = () => {
    resetImage()
    setHistoryItem(null)
    setEditingId(null)
    setEditingImageUrl('')
    setForm(emptyForm)
    setFieldErrors({})
    setFormError('')
    setNotice('')
    setActionError('')
  }

  const openEdit = (item) => {
    resetImage()
    setHistoryItem(null)
    setEditingId(item.id)
    setEditingImageUrl(item.image_url || '')
    setForm({
      name: item.name,
      unit: item.purchase_unit,
      qty: String(item.purchase_qty),
      price: String(item.purchase_price),
      categoryId: item.category_id ? String(item.category_id) : '',
    })
    setFieldErrors({})
    setFormError('')
    setNotice('')
    setActionError('')
  }

  const closeForm = () => {
    if (saving) return
    resetImage()
    setForm(null)
    setEditingId(null)
    setEditingImageUrl('')
    clearNewQueryParam()
  }

  const updateField = (field) => (event) => setForm({ ...form, [field]: event.target.value })

  const handleImageChange = (event) => {
    const file = event.target.files[0]
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    previewRef.current = ''

    if (!file) {
      setImage(noImage)
      setImageError('')
      return
    }
    const message = validateImageFile(file)
    if (message) {
      event.target.value = ''
      setImage(noImage)
      setImageError(message)
      return
    }
    previewRef.current = URL.createObjectURL(file)
    setImage({ file, previewUrl: previewRef.current })
    setImageError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const errors = {
      name: validateIngredientName(form.name),
      purchase_unit: validateIngredientUnit(form.unit),
      purchase_qty: validateIngredientQty(form.qty),
      purchase_price: validateIngredientPrice(form.price),
    }
    setFieldErrors(errors)
    setFormError('')
    if (Object.values(errors).some(Boolean)) return

    const payload = {
      name: form.name.trim(),
      purchase_unit: form.unit,
      purchase_qty: parseQty(form.qty),
      purchase_price: Number(form.price),
      category_id: form.categoryId ? Number(form.categoryId) : null,
    }
    const wasEditing = Boolean(editingId)
    const fileToUpload = image.file

    setSaving(true)
    setActionError('')
    try {
      const saved = wasEditing
        ? await updateIngredient(editingId, payload)
        : await createIngredient(payload)

      let imageProblem = ''
      if (fileToUpload) {
        try {
          await uploadIngredientImage(saved.id, fileToUpload)
        } catch (err) {
          if (err.status === 401) {
            redirectToLogin()
            return
          }
          imageProblem = err.message
        }
      }

      resetImage()
      setForm(null)
      setEditingId(null)
      setEditingImageUrl('')
      clearNewQueryParam()

      if (imageProblem) {
        setNotice('')
        setActionError(
          `Bahan tersimpan, tetapi gambar gagal diunggah: ${imageProblem}. Coba lagi lewat tombol Ubah.`
        )
      } else {
        setNotice(wasEditing ? 'Bahan berhasil diperbarui' : 'Bahan berhasil ditambahkan')
      }
      setRefreshKey((key) => key + 1)
    } catch (err) {
      if (err.status === 401) {
        redirectToLogin()
        return
      }
      if (err.status === 400 && Object.keys(err.errors).length > 0) {
        setFieldErrors(err.errors)
      } else if (err.status === 409) {
        setFieldErrors({ name: err.message })
      } else {
        setFormError(err.message)
      }
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (item) => {
    if (!window.confirm(`Hapus bahan "${item.name}"?`)) return
    setActionError('')
    setNotice('')
    try {
      await deleteIngredient(item.id)
      setNotice('Bahan berhasil dihapus')
      if (historyItem?.id === item.id) setHistoryItem(null)
      setRefreshKey((key) => key + 1)
    } catch (err) {
      if (err.status === 401) {
        redirectToLogin()
        return
      }
      setActionError(err.message)
    }
  }

  const toggleHistory = async (item) => {
    if (historyItem?.id === item.id) {
      setHistoryItem(null)
      return
    }
    setHistoryItem(item)
    setHistory([])
    setHistoryLoading(true)
    try {
      setHistory(await getIngredientHistory(item.id))
    } catch (err) {
      if (err.status === 401) {
        redirectToLogin()
        return
      }
      setActionError(err.message)
      setHistoryItem(null)
    } finally {
      setHistoryLoading(false)
    }
  }

  // Pratinjau konversi, hanya tampil bila semua isian sudah valid.
  let preview = ''
  if (
    form &&
    !validateIngredientUnit(form.unit) &&
    !validateIngredientQty(form.qty) &&
    !validateIngredientPrice(form.price)
  ) {
    const qty = parseQty(form.qty)
    const perBase = pricePerBase(Number(form.price), qty, form.unit)
    preview = `${describeConversion(qty, form.unit)} → ${formatRupiah(perBase)} per ${getBaseUnit(form.unit)}`
  }

  const { items, meta } = result
  const showResult = !loading && !result.error
  const isFiltering = debouncedSearch.trim() !== '' || categoryIds.length > 0
  const currentImage = image.previewUrl || editingImageUrl
  const selectedCategoryName = form?.categoryId
    ? categories.find((c) => String(c.id) === String(form.categoryId))?.name || 'Kategori dipilih'
    : 'Tanpa kategori'

  return (
    <div className="ingredients-page">
      <header className="ingredients-header">
        <div>
          <h1>Manajemen Bahan Baku</h1>
          <p className="ingredients-subtitle">
            Kelola daftar bahan, pantau riwayat harga, dan hitung satuan dasar bahan baku Anda.
          </p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn-primary" onClick={openNew}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <path d="M12 5v14M5 12h14" strokeLinecap="round" />
            </svg>
            <span>Tambah bahan</span>
          </button>
        </div>
      </header>

      <div className="ingredients-stats">
        <article className="stat-card">
          <span className="stat-label">TOTAL JENIS BAHAN</span>
          <strong className="stat-value">{meta ? meta.totalRows : items.length} Bahan</strong>
          <span className="stat-sub">
            {showResult
              ? `Menampilkan ${items.length} bahan pada halaman ini`
              : 'Memuat ringkasan bahan baku...'}
          </span>
        </article>

        <article className="stat-card stat-card-accent">
          <span className="stat-label">KATEGORI &amp; FILTER</span>
          <div className="stat-value-row">
            <strong className="stat-value">{categories.length} Kategori</strong>
            <span className="stat-pill">
              {categoryIds.length > 0 ? `${categoryIds.length} Dipilih` : 'Semua'}
            </span>
          </div>
          <span className="stat-sub">
            {isFiltering
              ? 'Filter pencarian atau kategori sedang aktif'
              : 'Menampilkan seluruh kategori bahan baku'}
          </span>
        </article>
      </div>

      <div aria-live="polite">
        {notice && (
          <p className="notice">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <path d="M20 6 9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>{notice}</span>
          </p>
        )}
        {actionError && (
          <p role="alert" className="alert-banner">
            {actionError}
          </p>
        )}
      </div>

      <section className="ingredients-panel">
        <section className="filters" aria-label="Pencarian dan filter">
          <div className="search-row">
            <div className="search-box">
              <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" strokeLinecap="round" />
              </svg>
              <input
                type="search"
                className="search-input"
                aria-label="Cari bahan"
                placeholder="Cari nama bahan..."
                value={search}
                onChange={handleSearchChange}
              />
            </div>
          </div>

          {categories.length > 0 && (
            <div className="chips">
              <button
                type="button"
                className="chip"
                aria-pressed={categoryIds.length === 0}
                onClick={clearCategories}
              >
                Semua
              </button>
              {categories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  className="chip"
                  aria-pressed={categoryIds.includes(category.id)}
                  onClick={() => toggleCategory(category.id)}
                >
                  {category.name}
                </button>
              ))}
            </div>
          )}
        </section>

        {loading && (
          <div className="table-state">
            <div className="table-spinner" aria-hidden="true" />
            <p>Memuat bahan... (server gratis kadang perlu beberapa detik untuk bangun)</p>
          </div>
        )}

        {!loading && result.error && (
          <div role="alert" className="table-state">
            <p className="error-text">{result.error}</p>
            <button type="button" className="btn-secondary" onClick={() => setRefreshKey((k) => k + 1)}>
              Coba lagi
            </button>
          </div>
        )}

        {showResult && items.length === 0 && (
          <div className="table-state">
            <p className="empty">
              {isFiltering
                ? 'Tidak ada bahan yang cocok dengan pencarian atau filter ini.'
                : 'Belum ada bahan. Tambahkan bahan pertamamu untuk mulai menghitung modal.'}
            </p>
            {!isFiltering && (
              <button type="button" className="btn-primary" onClick={openNew}>
                Tambah bahan pertama
              </button>
            )}
          </div>
        )}

        {showResult && items.length > 0 && (
          <div className="table-wrap">
            <table className="ingredient-table">
              <thead>
                <tr>
                  <th>NAMA BAHAN</th>
                  <th>KATEGORI</th>
                  <th>HARGA BELI</th>
                  <th>HARGA SATUAN DASAR</th>
                  <th className="col-actions">AKSI</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const tone = getBadgeTone(item.category_name)
                  return (
                    <tr key={item.id}>
                      <td>
                        <div className="ingredient-cell">
                          {item.image_url ? (
                            <img className="thumb" src={item.image_url} alt={`Gambar ${item.name}`} />
                          ) : (
                            <div className="thumb-placeholder" aria-hidden="true">
                              {item.name.slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <div className="ingredient-meta">
                            <strong>{item.name}</strong>
                            <span>
                              Kemasan {item.purchase_qty} {item.purchase_unit}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`category-badge tone-${tone}`}>
                          {item.category_name || 'Tanpa kategori'}
                        </span>
                      </td>
                      <td>
                        <div className="price-cell">
                          <strong>{formatRupiah(item.purchase_price)}</strong>
                          <span>
                            per {item.purchase_qty} {item.purchase_unit}
                          </span>
                        </div>
                      </td>
                      <td>
                        <span className="base-price-pill">
                          {formatRupiah(item.price_per_base)} / {getBaseUnit(item.purchase_unit)}
                        </span>
                      </td>
                      <td className="col-actions">
                        <div className="ingredient-actions">
                          <button type="button" className="btn-action" onClick={() => openEdit(item)}>
                            Ubah
                          </button>
                          <button type="button" className="btn-action" onClick={() => toggleHistory(item)}>
                            {historyItem?.id === item.id ? 'Tutup riwayat' : 'Riwayat harga'}
                          </button>
                          <button type="button" className="btn-danger" onClick={() => handleDelete(item)}>
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {showResult && meta && meta.totalRows > 0 && (
          <div className="pagination-area">
            <p className="muted">
              Halaman {meta.currentPage} dari {meta.totalPages} ({meta.totalRows} bahan)
            </p>
            {meta.totalPages > 1 && (
              <nav className="pagination" aria-label="Navigasi halaman">
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={meta.currentPage <= 1}
                  onClick={() => setPage(meta.currentPage - 1)}
                >
                  Sebelumnya
                </button>
                {buildPageItems(meta.currentPage, meta.totalPages).map((item, index) =>
                  item === '…' ? (
                    <span key={`jeda-${index}`} className="muted">
                      …
                    </span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      className="btn-secondary page-number"
                      aria-current={item === meta.currentPage ? 'page' : undefined}
                      onClick={() => setPage(item)}
                    >
                      {item}
                    </button>
                  )
                )}
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={meta.currentPage >= meta.totalPages}
                  onClick={() => setPage(meta.currentPage + 1)}
                >
                  Berikutnya
                </button>
              </nav>
            )}
          </div>
        )}
      </section>

      {form && (
        <div className="drawer-overlay" onClick={closeForm}>
          <aside
            className="drawer-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="drawer-form-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="drawer-header">
              <h2 id="drawer-form-title">{editingId ? 'Edit Bahan Baku' : 'Tambah Bahan Baku'}</h2>
              <button
                type="button"
                className="drawer-close"
                onClick={closeForm}
                aria-label="Tutup panel"
                disabled={saving}
              >
                &times;
              </button>
            </div>

            <form className="drawer-form" onSubmit={handleSubmit} noValidate>
              <div className="drawer-body">
                <div className="drawer-identity">
                  {currentImage ? (
                    <img className="drawer-identity-img" src={currentImage} alt="Pratinjau gambar bahan" />
                  ) : (
                    <div className="drawer-identity-icon" aria-hidden="true">
                      {(form.name.trim()[0] || 'B').toUpperCase()}
                    </div>
                  )}
                  <div className="drawer-identity-text">
                    <strong>{form.name.trim() || 'Bahan Baku Baru'}</strong>
                    <span>Kategori: {selectedCategoryName}</span>
                  </div>
                </div>

                <div className="drawer-callout">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M12 9v4M12 17h.01" strokeLinecap="round" />
                    <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
                  </svg>
                  <div>
                    <strong>{editingId ? 'Perhatian Update Bahan' : 'Konversi Otomatis'}</strong>
                    <p>
                      {editingId
                        ? 'Perubahan harga beli akan tersimpan ke riwayat harga dan menghitung ulang harga per satuan dasar.'
                        : 'Masukkan jumlah dan harga beli sesuai nota. Harga per gram, ml, atau butir dihitung otomatis.'}
                    </p>
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="ingredient-name">Nama bahan</label>
                  <input
                    id="ingredient-name"
                    type="text"
                    value={form.name}
                    onChange={updateField('name')}
                    placeholder="Contoh: Tepung terigu"
                  />
                  {fieldErrors.name && <p className="error-text">{fieldErrors.name}</p>}
                </div>

                <div className="field">
                  <label htmlFor="ingredient-category">Kategori</label>
                  <select
                    id="ingredient-category"
                    value={form.categoryId}
                    onChange={updateField('categoryId')}
                  >
                    <option value="">Tanpa kategori</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.category_id && <p className="error-text">{fieldErrors.category_id}</p>}
                </div>

                <div className="field-grid-2">
                  <div className="field">
                    <label htmlFor="ingredient-unit">Satuan</label>
                    <select id="ingredient-unit" value={form.unit} onChange={updateField('unit')}>
                      <option value="">Pilih satuan</option>
                      {UNIT_GROUPS.map((group) => (
                        <optgroup key={group.label} label={group.label}>
                          {group.units.map((unit) => (
                            <option key={unit} value={unit}>
                              {unit}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                    {fieldErrors.purchase_unit && <p className="error-text">{fieldErrors.purchase_unit}</p>}
                  </div>

                  <div className="field">
                    <label htmlFor="ingredient-qty">Jumlah yang dibeli</label>
                    <input
                      id="ingredient-qty"
                      type="text"
                      inputMode="decimal"
                      value={form.qty}
                      onChange={updateField('qty')}
                      placeholder="Contoh: 1 atau 0,5"
                    />
                    {fieldErrors.purchase_qty && <p className="error-text">{fieldErrors.purchase_qty}</p>}
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="ingredient-price">Harga beli (Rp)</label>
                  <div className="input-prefix-wrap">
                    <span className="input-prefix">Rp</span>
                    <input
                      id="ingredient-price"
                      type="text"
                      inputMode="numeric"
                      value={form.price}
                      onChange={updateField('price')}
                      placeholder="Contoh: 12000"
                    />
                  </div>
                  {fieldErrors.purchase_price && (
                    <p className="error-text">{fieldErrors.purchase_price}</p>
                  )}
                </div>

                {preview && <p className="preview">{preview}</p>}

                <div className="field">
                  <label htmlFor="ingredient-image">Gambar (opsional, maksimal 2 MB)</label>
                  {currentImage && (
                    <img className="image-preview" src={currentImage} alt="Pratinjau gambar bahan" />
                  )}
                  <input
                    id="ingredient-image"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageChange}
                  />
                  {imageError && <p className="error-text">{imageError}</p>}
                </div>

                {formError && (
                  <p role="alert" className="alert-banner">
                    {formError}
                  </p>
                )}
              </div>

              <div className="drawer-footer">
                <button type="submit" className="btn-primary btn-full" disabled={saving}>
                  {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Simpan'}
                </button>
                <button type="button" className="btn-secondary btn-full" onClick={closeForm} disabled={saving}>
                  Batal
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}

      {historyItem && (
        <div className="drawer-overlay" onClick={() => setHistoryItem(null)}>
          <aside
            className="drawer-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="drawer-history-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="drawer-header">
              <h2 id="drawer-history-title">Riwayat Harga</h2>
              <button
                type="button"
                className="drawer-close"
                onClick={() => setHistoryItem(null)}
                aria-label="Tutup riwayat"
              >
                &times;
              </button>
            </div>

            <div className="drawer-body">
              <div className="drawer-identity">
                {historyItem.image_url ? (
                  <img className="drawer-identity-img" src={historyItem.image_url} alt={historyItem.name} />
                ) : (
                  <div className="drawer-identity-icon" aria-hidden="true">
                    {historyItem.name.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="drawer-identity-text">
                  <strong>{historyItem.name}</strong>
                  <span>
                    Harga saat ini: {formatRupiah(historyItem.purchase_price)} per {historyItem.purchase_qty}{' '}
                    {historyItem.purchase_unit}
                  </span>
                </div>
              </div>

              <div className="history">
                {historyLoading && <p className="muted">Memuat riwayat...</p>}
                {!historyLoading && history.length === 0 && (
                  <p className="muted">Belum ada riwayat perubahan harga.</p>
                )}
                {!historyLoading && history.length > 0 && (
                  <ul className="history-list">
                    {history.map((row) => (
                      <li key={row.id} className="history-item">
                        <span className="history-date">{formatDate(row.recorded_at)}</span>
                        <strong className="history-price">
                          {formatRupiah(row.purchase_price)} per {row.purchase_qty} {row.purchase_unit}
                        </strong>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="drawer-footer">
              <button type="button" className="btn-secondary btn-full" onClick={() => setHistoryItem(null)}>
                Tutup
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}