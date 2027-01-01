# Backend Product Requirements Document (PRD): Celengan Kita

**Versi:** 1.0 (Backend Specification)  
**Cakupan:** Arsitektur Data, REST API Contract, Business Logic, Keamanan, & Standar Integritas Finansial  
**Referensi UI:** Prototipe Web App **Celengan Kita**

---

## 1. Tujuan & Prinsip Arsitektur Backend
Backend **Celengan Kita** bertugas sebagai *single source of truth* untuk seluruh pencatatan keuangan keluarga dengan 3 prinsip utama:
1. **Akurasi Finansial (Zero Rounding Error):** Tidak menggunakan tipe data *floating-point* (`FLOAT`/`DOUBLE`) untuk nominal uang maupun berat emas.
2. **Konsistensi Transaksional (ACID):** Setiap perubahan mutasi atau pemindahan saldo antar kantong wajib atomik dan aman dari *race condition* (jika 2 anggota keluarga menginput transaksi bersamaan).
3. **Keamanan Berbasis Peran (Server-Side RBAC):** Validasi hak akses (`admin` vs `member`) dan status akun aktif wajib dieksekusi di layer Backend/Database, bukan hanya di sisi UI.

---

## 2. Desain Skema Database (Relational / PostgreSQL)

### 2.1. Tabel `users`
Menyimpan data anggota keluarga dan kredensial login.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | ID unik user |
| `full_name` | `VARCHAR(100)` | `NOT NULL` | Nama lengkap (misal: Budi Santoso) |
| `email` | `VARCHAR(150)` | `UNIQUE, NOT NULL` | Digunakan untuk login |
| `password_hash` | `TEXT` | `NOT NULL` | Hash `bcrypt` / `argon2id` |
| `role` | `VARCHAR(20)` | `NOT NULL, CHECK ('admin','member')` | Hak akses RBAC |
| `is_active` | `BOOLEAN` | `DEFAULT TRUE` | Soft delete / nonaktifkan akses |
| `last_login_at` | `TIMESTAMPTZ` | `NULL` | Timestamp login terakhir |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | |
| `updated_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | |

### 2.2. Tabel `saving_pockets` (Kantong Tabungan Dinamis)

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | |
| `name` | `VARCHAR(100)` | `NOT NULL` | Nama kantong (misal: Dana Darurat) |
| `description` | `TEXT` | `NULL` | Catatan/tujuan kantong |
| `balance` | `BIGINT` | `NOT NULL, DEFAULT 0, CHECK (balance >= 0)` | Saldo terkini (Rupiah bulat) |
| `target_amount` | `BIGINT` | `NULL, CHECK (target_amount > 0)` | Target nominal (opsional) |
| `icon` | `VARCHAR(50)` | `DEFAULT 'wallet'` | Identifier ikon UI |
| `color` | `VARCHAR(20)` | `DEFAULT '#D1FAE5'` | Kode warna tema kartu |
| `is_archived` | `BOOLEAN` | `DEFAULT FALSE` | Soft delete untuk menjaga histori mutasi |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | |
| `updated_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | |

### 2.3. Tabel `transactions` (Mutasi Pemasukan, Pengeluaran, & Transfer)

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | |
| `pocket_id` | `UUID` | `FK -> saving_pockets.id, NOT NULL` | Kantong terdampak |
| `user_id` | `UUID` | `FK -> users.id, NOT NULL` | Anggota yang menginput |
| `type` | `VARCHAR(20)` | `CHECK ('income','expense','transfer_in','transfer_out')` | Jenis mutasi |
| `category` | `VARCHAR(50)` | `NOT NULL` | Gaji, Belanja, Tagihan, Pindah Saldo, dll |
| `amount` | `BIGINT` | `NOT NULL, CHECK (amount > 0)` | Nominal mutasi (selalu positif) |
| `transaction_date`| `DATE` | `NOT NULL` | Tanggal transaksi |
| `notes` | `TEXT` | `NULL` | Deskripsi/catatan |
| `receipt_url` | `TEXT` | `NULL` | URL file bukti struk (Object Storage) |
| `reference_id` | `UUID` | `NULL` | Penghubung pasangan `transfer_out` & `transfer_in` |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | |
| `updated_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | |

> **Catatan Desain:** Tipe `transfer_in` dan `transfer_out` dipisahkan dari `income`/`expense` agar aksi **Pindah Saldo** antar kantong tidak menggelembungkan total Pemasukan/Pengeluaran bulanan di Dashboard & Laporan PDF.

### 2.4. Tabel `gold_assets` (Portofolio Emas Batangan)

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | |
| `brand` | `VARCHAR(50)` | `NOT NULL` | `Antam`, `UBS`, `Galeri24`, dll |
| `weight_gram` | `NUMERIC(10,3)` | `NOT NULL, CHECK (weight_gram > 0)` | Berat per keping (mendukung desimal, misal `0.500`) |
| `quantity` | `INT` | `NOT NULL, DEFAULT 1, CHECK (quantity > 0)` | Jumlah keping |
| `purchase_date` | `DATE` | `NOT NULL` | Tanggal pembelian |
| `purchase_price` | `BIGINT` | `NULL, CHECK (purchase_price >= 0)` | Total harga beli (opsional, untuk hitung profit/loss) |
| `serial_number` | `VARCHAR(100)` | `NULL` | Nomor seri / catatan sertifikat |
| `created_by` | `UUID` | `FK -> users.id, NOT NULL` | |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | |
| `updated_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | |

### 2.5. Tabel `gold_prices` (Cache Harga Emas Real-Time)

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | |
| `brand` | `VARCHAR(50)` | `UNIQUE, NOT NULL` | `Antam`, `UBS`, `Galeri24` |
| `buyback_price` | `BIGINT` | `NOT NULL` | Harga *buyback* per gram (IDR) |
| `sell_price` | `BIGINT` | `NULL` | Harga jual per gram (opsional) |
| `source` | `VARCHAR(100)` | `NOT NULL` | Nama provider/API eksternal |
| `fetched_at` | `TIMESTAMPTZ` | `NOT NULL` | Waktu terakhir berhasil di-update |

---

## 3. Spesifikasi Endpoint API & Business Logic

- **Base URL:** `/api/v1`
- **Autentikasi:** `Authorization: Bearer <access_token>` (atau `HttpOnly, Secure, SameSite=Lax` Cookie).

### 3.1. Modul Autentikasi (`/auth`)

| Method | Endpoint | Akses | Deskripsi & Aturan Bisnis |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/login` | Publik | Validasi `email` & `password`. Tolak dengan `403 Forbidden` jika `is_active = false` (pesan: *"Akun Anda sedang dinonaktifkan oleh Admin"*). Update `last_login_at`. |
| `POST` | `/auth/refresh` | Token | Menukar Refresh Token dengan Access Token baru. |
| `POST` | `/auth/logout` | Auth | Menghapus/merevokasi Refresh Token aktif. |
| `GET` | `/auth/me` | Auth | Mengembalikan profil user yang sedang login (`id`, `full_name`, `email`, `role`). |

### 3.2. Modul Dashboard Aggregator (`/dashboard`)
Dirancang agar seluruh *section* di UI Dashboard (Total Aset Kita, Aset Emas, Pemasukan/Pengeluaran, Grafik 6 Bulan, Komposisi Aset, & Kantong Tabungan) dapat dimuat cepat dalam satu *request* teroptimasi.

- **Endpoint:** `GET /dashboard/summary?month=12&year=2026`
- **Akses:** Admin & Member
- **Struktur Response Data:**
  - `net_worth`: `SUM(saving_pockets.balance)` + `total_gold_valuation`.
  - `gold_summary`: `total_weight_gram`, `total_valuation`, `total_purchase_cost`, `profit_loss_amount`, `profit_loss_percent`, `last_updated_at`, dan array `live_prices` (Antam, UBS, Galeri24).
  - `monthly_cashflow`: `total_income`, `total_expense`, `net_cashflow` (hanya menghitung tipe `income` & `expense` pada `month` & `year` terkait).
  - `cashflow_trend_6m`: Array 6 bulan terakhir (`month_label`, `income`, `expense`) untuk grafik batang.
  - `asset_composition`: Persentase & nominal `cash_savings` vs `gold_assets` untuk grafik donat.
  - `pockets`: Daftar seluruh kantong aktif beserta persentase progres target.

### 3.3. Modul Kantong Tabungan (`/pockets`)

| Method | Endpoint | Akses | Deskripsi & Aturan Bisnis |
| :--- | :--- | :--- | :--- |
| `GET` | `/pockets` | Admin, Member | Menampilkan semua kantong aktif (`is_archived = false`) + total saldo gabungan. |
| `POST` | `/pockets` | Admin | Membuat kantong baru. Jika `initial_balance > 0`, otomatis catat 1 transaksi tipe `income` dengan kategori `"Saldo Awal"` dalam satu DB Transaction. |
| `PATCH` | `/pockets/:id` | Admin | Mengubah `name`, `description`, `target_amount`, `icon`, `color`. **Dilarang** mengubah `balance` secara langsung lewat endpoint ini. |
| `POST` | `/pockets/:id/transfer` | Admin | Memindahkan saldo ke kantong tujuan (`target_pocket_id`, `amount`). Wajib atomik: kurangi saldo asal (`transfer_out`), tambah saldo tujuan (`transfer_in`), validasi saldo asal mencukupi. |
| `DELETE` | `/pockets/:id` | Admin | **Aturan Bisnis:** Tolak (`422 Unprocessable Entity`) jika `balance > 0` dengan pesan *"Pindahkan atau tarik seluruh saldo sebelum menghapus kantong"*. Jika `balance == 0`, set `is_archived = true`. |

### 3.4. Modul Mutasi: Pemasukan & Pengeluaran (`/transactions`)
Melayani halaman Mutasi maupun modal cepat dari tombol **Tambah Mutasi (+)** di tengah navigasi.

| Method | Endpoint | Akses | Deskripsi & Aturan Bisnis |
| :--- | :--- | :--- | :--- |
| `GET` | `/transactions` | Admin, Member | Mendukung pagination (`page`, `limit`) & filter: `start_date`, `end_date`, `type`, `category`, `pocket_id`, `user_id`, `search`. Mengembalikan daftar mutasi + *summary strip* (`total_in`, `total_out`, `net`). |
| `POST` | `/transactions` | Admin, Member | Membuat mutasi baru (`income` atau `expense`). Jika `expense`, lakukan *row-level lock* (`SELECT balance FROM saving_pockets WHERE id = $1 FOR UPDATE`) dan tolak (`422`) jika `amount > balance`. Tambah/kurangi `saving_pockets.balance` secara atomik. |
| `PATCH` | `/transactions/:id` | Admin (All), Member (Own) | Mengubah data mutasi. Wajib melakukan *recalculate* saldo: kembalikan (*revert*) efek nominal & kantong lama, lalu terapkan nominal & kantong baru dalam 1 DB Transaction (termasuk cek saldo tidak boleh minus). |
| `DELETE` | `/transactions/:id` | Admin (All), Member (Own) | Menghapus mutasi dan otomatis membalikkan (*revert*) efeknya pada `saving_pockets.balance`. Tolak jika penghapusan `income` menyebabkan saldo kantong menjadi negatif. |
| `POST` | `/transactions/upload-receipt` | Admin, Member | Upload file struk ke Object Storage (S3/Supabase Storage). Validasi *MIME type* ketat (`image/jpeg`, `image/png`, `application/pdf`) dan ukuran maksimal **2MB**. |

### 3.5. Modul Aset Emas & Harga Real-Time (`/gold`)

| Method | Endpoint | Akses | Deskripsi & Aturan Bisnis |
| :--- | :--- | :--- | :--- |
| `GET` | `/gold/assets` | Admin, Member | Mengembalikan daftar aset emas + kalkulasi *real-time* (`current_value = weight_gram * quantity * buyback_price`) dan `profit_loss` per baris serta ringkasan total. |
| `POST` | `/gold/assets` | Admin | Menambah kepemilikan emas baru. |
| `PATCH` | `/gold/assets/:id` | Admin | Mengubah data emas. |
| `DELETE` | `/gold/assets/:id` | Admin | Menghapus data emas. |
| `GET` | `/gold/prices` | Admin, Member | Mengambil harga emas terbaru dari tabel cache `gold_prices` beserta `fetched_at` dan status `is_stale` (jika > 24 jam gagal update). |
| `POST` | `/gold/prices/sync` | Admin, Member | Memicu sinkronisasi manual ke provider harga emas eksternal. **Rate-limit:** Maksimal 1 kali per 5 menit per keluarga untuk mencegah *abuse* ke API eksternal. |

**Mekanisme Background Sync & Fallback:**
- **Cron Job:** Menarik harga emas otomatis 2 kali sehari (misal pukul **09:15 WIB** dan **15:00 WIB** setelah update harga resmi pasar Indonesia) lalu menyimpannya ke tabel `gold_prices`.
- **Fallback:** Jika API eksternal *timeout* (> 5 detik) atau mengembalikan error 5xx, sistem mempertahankan data terakhir di `gold_prices`, mencatat log error, dan mengembalikan flag `price_source_status: "cached_fallback"` ke Frontend.

### 3.6. Modul Laporan Bulanan & Export PDF (`/reports`)

| Method | Endpoint | Akses | Deskripsi & Aturan Bisnis |
| :--- | :--- | :--- | :--- |
| `GET` | `/reports/monthly` | Admin, Member | Query: `month`, `year`, opsional `pocket_id`, `user_id`. Mengembalikan JSON terstruktur untuk pratinjau web: Ringkasan Arus Kas + *Savings Rate* (`(income - expense) / income * 100%`), Rekapitulasi per Kategori, Snapshot Aset (Kantong + Emas), dan Daftar Mutasi Kronologis. |
| `GET` | `/reports/monthly/pdf` | Admin, Member | Query sama dengan di atas. Merender template HTML A4 Portrait via *headless browser* (Playwright/Puppeteer) atau PDF engine di sisi server. Header Response: `Content-Type: application/pdf` dan `Content-Disposition: attachment; filename="Laporan_Celengan_Kita_YYYY-MM.pdf"`. |

### 3.7. Modul Manajemen User (`/users` — Admin Only)
Seluruh endpoint di bawah ini wajib mengembalikan `403 Forbidden` jika diakses oleh role `member`.

| Method | Endpoint | Deskripsi & Aturan Bisnis |
| :--- | :--- | :--- |
| `GET` | `/users` | Daftar seluruh anggota keluarga (tanpa mengekspos `password_hash`). |
| `POST` | `/users` | Tambah anggota baru. Validasi keunikan email (`409 Conflict` jika duplikat) dan kekuatan password minimal 8 karakter. |
| `PATCH` | `/users/:id` | Update `full_name`, `role`, atau `is_active`. **Guardrail:** Admin tidak boleh menonaktifkan atau menurunkan *role* dirinya sendiri jika ia adalah satu-satunya Admin aktif tersisa. |
| `POST` | `/users/:id/reset-password` | Admin mengatur ulang password anggota dan otomatis merevokasi sesi/token aktif milik user tersebut. |

---

## 4. Standar Format Response & Error Handling

Agar integrasi Frontend dan pengujian API konsisten, seluruh endpoint wajib mengikuti amplop JSON berikut:

**Response Sukses (`200 OK` / `201 Created`):**
```json
{
  "success": true,
  "message": "Mutasi berhasil dicatat",
  "data": {},
  "meta": {
    "page": 1,
    "limit": 20,
    "total_items": 85
  }
}
```

**Response Error (`400`, `401`, `403`, `404`, `422`, `429`, `500`):**
```json
{
  "success": false,
  "error_code": "INSUFFICIENT_POCKET_BALANCE",
  "message": "Saldo kantong Dana Darurat tidak mencukupi untuk pengeluaran ini.",
  "details": [
    {
      "field": "amount",
      "issue": "Nominal Rp 5.000.000 melebihi saldo Rp 2.500.000"
    }
  ]
}
```

---

## 5. Keamanan & Kebutuhan Non-Fungsional (NFR)

1. **Keamanan Autentikasi & Input:**
   - Password di-hash menggunakan `bcrypt` (cost factor minimal 12) atau `argon2id`.
   - Rate limiting pada `POST /auth/login` (maksimal 5 percobaan gagal per 15 menit per IP/email) untuk mencegah *brute force*.
   - Gunakan *parameterized queries* (ORM/Query Builder) untuk mencegah SQL Injection dan sanitasi input teks untuk mencegah XSS pada catatan/PDF.
2. **Target Performa (SLA):**
   - `GET /dashboard/summary`: `< 400ms` (p95).
   - `POST /transactions`: `< 300ms` (p95).
   - `GET /reports/monthly/pdf`: `< 4 detik` untuk hingga 500 mutasi per bulan.
3. **Database Indexing Wajib:**
   - `idx_transactions_date_type` pada `transactions(transaction_date DESC, type)` untuk mempercepat filter laporan & grafik 6 bulan.
   - `idx_transactions_pocket_id` pada `transactions(pocket_id)`.
   - `idx_transactions_user_id` pada `transactions(user_id)`.

---

## 6. Skenario Kriteria Pengujian (QA Acceptance Edge Cases)
Backend dinyatakan lulus tahap integrasi jika lolos skenario kritis berikut:
- **Concurrency Test:** 2 *request* `POST /transactions` (pengeluaran masing-masing Rp 600.000) ditembakkan bersamaan ke kantong bersaldo Rp 1.000.000 → Hanya 1 yang boleh sukses (`201`), yang kedua wajib gagal (`422 INSUFFICIENT_POCKET_BALANCE`), saldo akhir harus Rp 400.000 (tidak boleh minus).
- **RBAC Bypass Test:** User dengan token `member` menembak langsung `DELETE /pockets/:id` atau `POST /users` via Postman → Wajib ditolak `403 Forbidden`.
- **Edit Cross-Pocket Transaction:** Mengubah transaksi pengeluaran Rp 500.000 dari Kantong A ke Kantong B → Saldo Kantong A bertambah Rp 500.000, saldo Kantong B berkurang Rp 500.000 secara atomik.
- **Inactive User Token:** Admin menonaktifkan akun Member → Request berikutnya dari Member tersebut wajib langsung ditolak (`401`/`403`) tanpa menunggu Access Token kedaluwarsa (atau maksimal saat refresh).
- **Gold API Downtime:** Simulasi API harga emas eksternal error `503` → Dashboard & halaman Emas tetap merespons `200 OK` menggunakan harga cache terakhir.