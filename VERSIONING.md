# Pedoman Manajemen Versi (Semantic Versioning 2.0.0)

Dokumen ini menjelaskan standar pengelolaan versi aplikasi **SEKOLAHKITA** berdasarkan spesifikasi **Semantic Versioning (SemVer) 2.0.0**.

---

## 1. Format Nomor Versi

Nomor versi ditulis dalam format tiga angka yang dipisahkan titik:

```text
MAJOR.MINOR.PATCH
```

Contoh: **`1.0.0`**

| Bagian | Arti | Contoh Kenaikan |
| :--- | :--- | :--- |
| **MAJOR** | Perubahan besar yang tidak kompatibel mundur (*breaking changes*) terhadap API, skema database, atau struktur data lama. | `1.0.0` → `2.0.0` |
| **MINOR** | Penambahan fitur atau peningkatan fungsionalitas baru yang tetap kompatibel mundur (*backward-compatible*). | `1.0.0` → `1.1.0` |
| **PATCH** | Perbaikan bug, penyempurnaan kinerja ringan, atau tambalan keamanan yang kompatibel mundur. | `1.0.0` → `1.0.1` |

> **Aturan Reset Angka:**
> - Ketika **MAJOR** naik, **MINOR** dan **PATCH** wajib di-reset menjadi `0`.
> - Ketika **MINOR** naik, **PATCH** wajib di-reset menjadi `0`.

---

## 2. Sumber Kebenaran Tunggal (*Single Source of Truth*)

Nomor versi aplikasi **tidak boleh** ditulis manual secara terpencar di komponen UI.

1. **`package.json`** (`"version": "1.1.0"`) menjadi sumber resmi versi paket proyek.
2. **`lib/version.ts`** membaca langsung nilai versi dari `package.json`, memvalidasinya terhadap pola ketat `MAJOR.MINOR.PATCH`, lalu mengekspor objek terpusat `APP_VERSION_INFO` yang berisi:
   - `appName` & `appFullName` (tersinkronisasi dengan `metadata.json`)
   - `version` (dari `package.json`)
   - `buildNumber` (nomor build rilis, dapat ditimpa via environment `NEXT_PUBLIC_BUILD_NUMBER`)
   - `releaseStatus` (`Development` | `Alpha` | `Beta` | `Release Candidate` | `Stable`)
   - `releaseDate` (tanggal rilis format `YYYY-MM-DD`)
3. **`lib/changelog.ts`** menyimpan riwayat perubahan terstruktur yang ditampilkan pada halaman `/changelog` dan diringkas di `/tentang`.
4. Seluruh tampilan versi di aplikasi (Halaman Login `/login`, Beranda `/dashboard`, Sidebar, Footer utama, `/tentang`, dan `/changelog`) mengimpor `APP_VERSION_INFO` dari `@/lib/version`.

---

## 3. Siklus Status Rilis (*Release Status*)

| Status | Keterangan |
| :--- | :--- |
| **Development** | Tahap pengembangan internal sebelum stabilitas antarmuka dan fitur teruji. |
| **Alpha** | Rilis awal fitur inti untuk evaluasi internal dan validasi alur kerja dasar. |
| **Beta** | Fitur utama sudah lengkap dan diuji pada lingkungan sekolah terbatas. |
| **Release Candidate** | Kandidat rilis akhir yang stabil untuk pengujian regresi sebelum rilis penuh. |
| **Stable** | Rilis produksi resmi yang tervalidasi penuh dan siap digunakan di sekolah. |

---

## 4. Pengelompokan Riwayat Pembaruan (Changelog)

Setiap rilis pada `lib/changelog.ts` dan `CHANGELOG.md` mengelompokkan perubahan ke dalam lima kategori standar:

- **Added**: Fitur, halaman, atau kapabilitas baru.
- **Changed**: Perubahan atau penyempurnaan fitur yang sudah ada.
- **Fixed**: Perbaikan bug, kesalahan kalkulasi, atau kendala tampilan.
- **Removed**: Fitur atau komponen usang yang resmi dihapus.
- **Security**: Pembaruan keamanan, validasi masukan, enkripsi, atau kontrol akses.

---

## 5. Prosedur Menaikkan Versi Rilis Baru

1. Tentukan jenis kenaikan versi (`PATCH`, `MINOR`, atau `MAJOR`) berdasarkan cakupan perubahan.
2. Ubah field `"version"` pada `package.json`.
3. Perbarui `buildNumber`, `releaseStatus`, dan `releaseDate` pada `lib/version.ts` (atau set `NEXT_PUBLIC_BUILD_NUMBER` saat proses build).
4. Tambahkan entri rilis baru di urutan paling atas `CHANGELOG_ENTRIES` pada `lib/changelog.ts`, bagian atas `CHANGELOG.md`, serta perbarui `public/update-manifest.json` untuk fallback luring.
5. Jalankan pengujian unit (`npm test`), pemeriksaan tipe & build (`npm run build`), serta linter (`npm run lint`) sebelum rilis disebarkan.

---

## 6. Kebijakan Pembaruan (Luring-Utama)

Aplikasi **SEKOLAHKITA** dirancang untuk lingkungan sekolah dengan arsitektur luring-utama (*offline-first*). **Tidak ada mekanisme pembaruan otomatis (*auto-update*)** yang mengunduh atau mengubah kode aplikasi secara diam-diam di latar belakang. Seluruh pembaruan versi dilakukan secara sadar oleh administrator/operator sekolah sesuai jadwal pemeliharaan resmi.
