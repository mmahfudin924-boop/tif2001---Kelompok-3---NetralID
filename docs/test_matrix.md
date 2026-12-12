# Matriks Pengujian Modul Autentikasi

Dokumen ini merangkum skenario unit test modul autentikasi pada Sprint 1. Kolom Status dan angka coverage diisi dari hasil eksekusi `npm test` yang sebenarnya, bukan perkiraan.

## Lingkungan eksekusi

| Butir | Nilai |
|---|---|
| Tanggal eksekusi | 12 Desember 2026 |
| Backend | Jest [versi], Node.js [versi] |
| Frontend | Vitest 5.0.5 |
| Cabang | `main` |

## Ringkasan

| Bagian | Alat uji | Jumlah skenario | Lolos | Gagal |
|---|---|---|---|---|
| Backend (`server/`) | Jest | 9 | 9 | 0 |
| Frontend (`client/`) | Vitest | 20 | 20 | 0 |
| **Total** | | 29 | 29 | 0 |

Jumlah skenario sesuai jumlah test pada `server/tests/auth.test.js` (9) dan `client/src/utils/validation.test.js` (20). Jika test ditambah atau dikurangi, perbarui tabel ini.

### Distribusi jenis skenario

| Jenis | Backend | Frontend | Total |
|---|---|---|---|
| Positive | 4 | 4 | 8 |
| Negative | 4 | 11 | 15 |
| Boundary | 1 | 5 | 6 |
| **Total** | 9 | 20 | 29 |

Pengujian batas (*boundary*) ditempatkan pada aturan yang memiliki ambang numerik: panjang nama (2 dan 3 karakter), panjang password (7 dan 8 karakter), dan masa berlaku token (24 jam). Skenario negatif untuk token mencakup tiga mode kegagalan yang berbeda, yaitu secret berbeda, token kedaluwarsa, dan teks yang bukan JWT.

## Code coverage

Backend diukur dengan `npx jest tests/auth.test.js --coverage --collectCoverageFrom=src/utils/auth.js`, sehingga angka di bawah hanya mewakili modul `src/utils/auth.js`, bukan seluruh `server/src/`. Frontend diisi hanya jika pengukuran coverage sudah dijalankan.

| Bagian | Modul yang diukur | Statements | Branches | Functions | Lines |
|---|---|---|---|---|---|
| Backend | `src/utils/auth.js` | 100% | 100% | 100% | 100% |
| Frontend | `src/utils/validation.js` | Belum diukur | Belum diukur | Belum diukur | Belum diukur |

## Backend: hashing password dan token JWT

File: `server/tests/auth.test.js`. Modul yang diuji: `server/src/utils/auth.js`.

| ID | Jenis | Skenario | Hasil yang diharapkan | Status |
|---|---|---|---|---|
| BE-01 | Positive | Hash password | Hash berbeda dari teks asli | Lulus |
| BE-02 | Positive | Compare password yang cocok | Mengembalikan `true` | Lulus |
| BE-03 | Negative | Compare password yang berbeda | Mengembalikan `false` | Lulus |
| BE-04 | Positive | Dua hash dari password yang sama | Hasil berbeda (salt acak) | Lulus |
| BE-05 | Positive | Token berisi data pengguna | Payload memuat `id` dan `role` | Lulus |
| BE-06 | Boundary | Masa berlaku token | Tepat 24 jam | Lulus |
| BE-07 | Negative | Token ditandatangani secret lain | Verifikasi melempar error | Lulus |
| BE-08 | Negative | Token kedaluwarsa | Verifikasi melempar error | Lulus |
| BE-09 | Negative | Teks yang bukan JWT | Verifikasi melempar error | Lulus |

## Frontend: validasi form

File: `client/src/utils/validation.test.js`. Modul yang diuji: `client/src/utils/validation.js`.

| ID | Jenis | Skenario | Hasil yang diharapkan | Status |
|---|---|---|---|---|
| FE-01 | Positive | Nama valid | String kosong (tanpa error) | Lulus |
| FE-02 | Negative | Nama kosong | "Nama wajib diisi" | Lulus |
| FE-03 | Negative | Nama hanya spasi | "Nama wajib diisi" | Lulus |
| FE-04 | Boundary | Nama 2 karakter | "Nama minimal 3 karakter" | Lulus |
| FE-05 | Boundary | Nama tepat 3 karakter | Tanpa error | Lulus |
| FE-06 | Boundary | Nama dengan spasi di tepi (` Al `) | "Nama minimal 3 karakter" | Lulus |
| FE-07 | Positive | Email valid | Tanpa error | Lulus |
| FE-08 | Negative | Email kosong | "Email wajib diisi" | Lulus |
| FE-09 | Negative | Email hanya spasi | "Email wajib diisi" | Lulus |
| FE-10 | Negative | Email tanpa `@` | "Format email tidak valid" | Lulus |
| FE-11 | Negative | Email tanpa titik pada domain | "Format email tidak valid" | Lulus |
| FE-12 | Negative | Email mengandung spasi | "Format email tidak valid" | Lulus |
| FE-13 | Positive | Password valid | Tanpa error | Lulus |
| FE-14 | Negative | Password kosong | "Password wajib diisi" | Lulus |
| FE-15 | Boundary | Password 7 karakter | "Password minimal 8 karakter" | Lulus |
| FE-16 | Boundary | Password tepat 8 karakter | Tanpa error | Lulus |
| FE-17 | Positive | Konfirmasi sama dengan password | Tanpa error | Lulus |
| FE-18 | Negative | Konfirmasi kosong | "Konfirmasi password wajib diisi" | Lulus |
| FE-19 | Negative | Konfirmasi berbeda | "Konfirmasi password tidak sama" | Lulus |
| FE-20 | Negative | Konfirmasi beda huruf besar/kecil | "Konfirmasi password tidak sama" | Lulus |

## Cakupan matriks dan hubungannya dengan rencana

Matriks ini adalah baseline Sprint 1 dan hanya memuat utilitas autentikasi serta validasi form. Skenario rencana pada dokumen perancangan (TC-xx) diwujudkan menjadi skenario terimplementasi BE-xx dan FE-xx pada tahap ini. Skenario yang belum terimplementasi dicatat pada bagian "Belum diuji" dan dikerjakan pada Tugas 4.

## Pengujian lain di luar cakupan matriks ini

Eksekusi penuh `npx vitest run` pada `client/` menjalankan 7 berkas dan 71 tes (seluruhnya lulus). Selain 20 tes validasi autentikasi di atas, 51 tes lainnya berasal dari fitur Sprint 2 dan akan dimasukkan ke matriks pada pembaruan Tugas 4.

| Berkas uji | Jumlah tes | Fokus |
|---|---|---|
| `validation.test.js` | 20 | Validasi form autentikasi (dimuat di matriks ini) |
| `imageFile.test.js` | 6 | Validasi berkas gambar (2 MB, jpeg/png/webp) |
| `ingredientService.test.js` | 4 | Pemanggilan API daftar bahan |
| `hpp.test.js` | 6 | Perhitungan HPP dan harga jual |
| `units.test.js` | 14 | Konversi satuan dan format rupiah |
| `ingredientValidation.test.js` | 14 | Validasi input bahan |
| `pageItems.test.js` | 7 | Penyusunan nomor halaman paginasi |
| **Total** | **71** | |

Pengujian server di luar `auth.test.js` (misalnya endpoint dan validasi bahan) juga sudah ada, tetapi belum dimasukkan ke dokumen ini.

## Belum diuji

- Endpoint register, login, dan `/auth/me` pada cakupan Sprint 1 diuji manual dengan Thunder Client atau Postman.
- Tampilan halaman Login dan Register.
- Coverage frontend belum diukur.

## Catatan

- Password yang terdiri dari spasi saja saat ini diterima oleh `validatePassword`. Perilaku ini belum diputuskan tim dan tidak dikunci oleh test. Keputusannya dicatat sebagai issue.
- Test token (BE-05) memakai peran `owner` sebagai data uji. Aplikasi sekarang memakai peran `user`, `admin`, dan `super_admin`. Test tetap valid karena hanya memeriksa bahwa nilai yang diberikan kembali pada payload.

## Cara menjalankan ulang

```bash
# Backend
cd server
npx jest tests/auth.test.js --verbose --coverage --collectCoverageFrom=src/utils/auth.js

# Frontend
cd client
npx vitest run src/utils/validation.test.js --reporter=verbose
```