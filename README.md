# SSCASN Explorer

Aplikasi web **Next.js (App Router) + TypeScript + Tailwind CSS** untuk mencari, menyaring, dan mengekspor seluruh formasi CASN (CPNS & PPPK) dari portal SSCASN BKN.

## Arsitektur Sinkronisasi Data (Hemat & Anti-DDoS)
- **Vercel Edge CDN (`public/data/spf-compact.json`):** Pengunjung web membaca file JSON terkompresi langsung dari CDN Vercel, sehingga tidak menimbulkan traffic berlebih ke server BKN saat banyak pengguna mengakses web.
- **GitHub Actions Terjadwal (`.github/workflows/sync-sscasn.yml`):** Berjalan otomatis setiap **6 jam sekali** (atau manual via tombol **Run workflow** di tab *Actions* GitHub) untuk memeriksa `/portal/api/event` dan `/portal/api/spf/:event_id`. File hanya di-commit ulang jika *content hash* berubah.
- **Sync Lokal Cadangan (`npm run sync`):** Jika ingin memperbarui data langsung dari komputer Anda:
  ```bash
  npm run sync
  git add public/data/spf-compact.json
  git commit -m "chore(data): sync latest SSCASN formasi data"
  git push
  ```

## Fitur Utama
- **Filter Lengkap:** Jenis Pengadaan, Jenis Formasi, Jenjang Pendidikan, Jurusan (+ *exact match*), Instansi, Jabatan, Lokasi, Kata Kunci Bebas, Gaji Minimal, Usia Pelamar, dan Formasi Disabilitas.
- **Responsif Mobile & Desktop:** Tampilan kartu interaktif di layar HP dan tabel lengkap di tablet/desktop.
- **Export CSV:** Unduh hasil filter ke format `.csv` (UTF-8 BOM, siap buka di Microsoft Excel).

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000).
