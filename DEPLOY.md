# Deploy JEY STORE ke GitHub Pages

Website ini siap di-online-kan. Folder `website/` dijadikan root repo GitHub,
lalu GitHub Pages deploy langsung dari branch `main` (Settings → Pages →
Deploy from a branch → `main` / `/ (root)`). File `.nojekyll` sudah disertakan.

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
   → Source: **Deploy from a branch** → Branch: `main` → Folder: `/ (root)` → Save.
4. Tunggu build GitHub Pages selesai (biasanya 1–2 menit).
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
- Konfirmasi pembayaran masih **manual**: pembeli bayar QRIS, kirim bukti ke
  WhatsApp, admin cek dana masuk lalu kirim key. Key diaktifkan pembeli di
  halaman utama (bagian Key) atau dicek di `status.html`.
  Untuk konfirmasi otomatis perlu payment gateway (Midtrans/Xendit/Tripay)
  plus backend/server.
- Nomor WhatsApp ada di `assets/script.js` (`CONFIG.waNumber`).
- PIN panel developer ada di `assets/script.js` (`CONFIG.devPin`).
- QRIS pembayaran pakai gambar `assets/qris.png` (ganti kalau QRIS berubah).
  Nama merchant & NMID ada di `CONFIG.qris` di `assets/script.js`.
- Daftar nama key & metadata disimpan di `localStorage` perangkat developer
  (`jey_registry_v1`), bukan di server.
