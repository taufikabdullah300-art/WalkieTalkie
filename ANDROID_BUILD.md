# Panduan Instal & Build APK Android — Siaga Talkie

Aplikasi **Siaga Talkie** sudah dikonfigurasi sebagai **Progressive Web App (PWA)** lengkap dengan:
- `manifest` standalone (`SiagaTalkie`, orientasi portrait, warna gelap `#0B0D10`)
- Ikon Android `192x192`, `512x512`, ikon *maskable* dengan *safe-zone*, dan `apple-touch-icon.png` (`180x180`)
- Service worker otomatis (`vite-plugin-pwa`) untuk caching offline
- Tombol **Instal di HP / Pasang di Android** di dalam aplikasi
- `capacitor.config.json` siap pakai untuk dibungkus menjadi file `.apk`

---

## Opsi Tercepat Tanpa Android Studio: GitHub Actions (Otomatis Jadi `.apk`)
Proyek ini sudah dilengkapi workflow otomatis `.github/workflows/build-apk.yml`:
1. Push / ekspor proyek ini ke repository **GitHub** Anda.
2. Buka tab **Actions** di repository GitHub tersebut.
3. Workflow **Build Android APK** akan berjalan otomatis (atau klik **Run workflow**).
4. Setelah centang hijau selesai, unduh file **`SiagaTalkie-debug-apk`** dari bagian **Artifacts**, ekstrak ZIP-nya, lalu instal `app-debug.apk` di HP Android Anda.

---

## Opsi 1: Instal Langsung di Android (Tanpa File APK)
1. Publikasikan aplikasi agar memiliki URL HTTPS.
2. Buka URL tersebut menggunakan **Google Chrome** di HP Android.
3. Ketuk tombol **Pasang di Android** di dalam aplikasi (atau menu `⋮` Chrome → **Instal aplikasi**).
4. Ikon **Siaga Talkie** akan muncul di layar utama HP dan berjalan layar penuh tanpa bilah browser.

---

## Opsi 2: Build File `.apk` via PWABuilder (Paling Cepat)
1. Publikasikan aplikasi sehingga bisa diakses lewat URL HTTPS publik.
2. Buka [https://www.pwabuilder.com](https://www.pwabuilder.com).
3. Tempel URL aplikasi Siaga Talkie → klik **Start**.
4. Pilih **Package for Stores** → **Android** → **Generate Package**.
5. Unduh paket ZIP dan instal file `.apk` di HP Android Anda.

---

## Opsi 3: Build File `.apk` via Capacitor + Android Studio
1. Ekspor/push proyek ini ke GitHub dan clone di komputer Anda (pastikan sudah terpasang Node.js dan Android Studio).
2. Jalankan perintah berikut di terminal folder proyek:

```bash
npm install
npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
npx cap open android
```

3. Di `android/app/src/main/AndroidManifest.xml`, tambahkan izin yang diperlukan:
```xml
<uses-permission android:name="android.permission.RECORD_AUDIO" />
<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
<uses-permission android:name="android.permission.VIBRATE" />
```

4. Di Android Studio, pilih menu **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
5. File `.apk` siap dipasang akan berada di `android/app/build/outputs/apk/debug/app-debug.apk`.
