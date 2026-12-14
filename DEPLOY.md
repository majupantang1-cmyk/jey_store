# Deploy JEY STORE ke GitHub Pages

Website ini siap di-online-kan. Folder `website/` dijadikan root repo GitHub,
lalu GitHub Pages otomatis deploy lewat workflow di `.github/workflows/pages.yml`.

## Langkah

1. Buat repo kosong di GitHub, contoh namanya `jey-store` (Public).
2. Jalankan di terminal:

```bash
cd website
git init -b main
git add .
git commit -m "JEY STORE website"
git remote add origin https://github.com/USERNAME/jey-store.git
git push -u origin main
```

3. Buka repo di GitHub → **Settings** → **Pages** → bagian **Build and deployment**
   → Source: **GitHub Actions**.
4. Tunggu workflow "Deploy JEY STORE to GitHub Pages" selesai (tab Actions).
5. Alamat https:// website kamu:

```
https://USERNAME.github.io/jey-store/
```

## Pakai domain sendiri (opsional)

Kalau mau `https://store.jeyclient.dev`:

1. GitHub Pages → **Custom domain** → isi `store.jeyclient.dev` → Save.
2. Di DNS domain kamu, tambah record:
   - `CNAME` → `store` → `USERNAME.github.io`
3. Centang **Enforce HTTPS** setelah DNS aktif.

## Catatan

- Tidak ada backend: key dibuat di browser. Untuk produksi serius, pindahkan
  pembuatan & aktivasi key ke server.
- Nomor WhatsApp ada di `assets/script.js` (`CONFIG.waNumber`).
- PIN panel developer ada di `assets/script.js` (`CONFIG.devPin`).
- QRIS pembayaran pakai gambar `assets/qris.png` (ganti kalau QRIS berubah).
  Nama merchant & NMID ada di `CONFIG.qris` di `assets/script.js`.
