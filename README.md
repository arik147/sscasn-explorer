# SSCASN Explorer

Aplikasi web **Next.js (App Router) + TypeScript + Tailwind CSS** untuk mencari, menyaring, dan mengekspor seluruh formasi CASN (CPNS & PPPK) dari portal SSCASN BKN (`https://api-rekrutmen.bkn.go.id/portal/api/spf`).

## Fitur Utama
- **Live API Proxy + ISR Caching (`/api/formasi`):** Mengambil data terbaru dari BKN dengan cache 15 menit di server/Vercel Edge (`revalidate = 900`) dan fallback otomatis ke snapshot lokal (`src/data/fallback-spf.json`) jika API BKN sedang sibuk.
- **Filter Lengkap:** Jenis Pengadaan, Jenis Formasi, Jenjang Pendidikan, Jurusan (+ *exact match*), Instansi, Jabatan, Lokasi, Kata Kunci Bebas, Gaji Minimal, Usia Pelamar, dan Formasi Disabilitas.
- **Performa Optimal:** Payload terkompresi/deduplikasi persyaratan, *deferred filtering*, dan pagination 50/100/200 baris.
- **Export CSV:** Unduh hasil filter ke format `.csv` (UTF-8 BOM, siap buka di Microsoft Excel).

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000).

## Push ke GitHub & Deploy ke Vercel

1. Inisialisasi Git & push ke repositori GitHub:
   ```bash
   git init
   git add .
   git commit -m "feat: initial SSCASN Explorer Next.js app"
   git branch -M main
   git remote add origin https://github.com/<username>/<repo-name>.git
   git push -u origin main
   ```
2. Buka [vercel.com/new](https://vercel.com/new), pilih repositori GitHub tersebut, lalu klik **Deploy** (konfigurasi Next.js terdeteksi otomatis, tidak perlu environment variable khusus).
