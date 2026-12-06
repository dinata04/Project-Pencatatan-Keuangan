# Celengan Kita — Manajemen Tabungan Keluarga (Fullstack)

Aplikasi manajemen keuangan keluarga berbasis **Next.js (App Router) + TypeScript + Supabase PostgreSQL + Supabase Storage**, sesuai spesifikasi pada `backend_prd.md`.

## Fitur Utama

- **Autentikasi & RBAC Server-Side (`admin` / `member`)**: Hash `bcryptjs` (cost 12), Access + Refresh JWT (`HttpOnly, SameSite=Lax` cookie + Bearer), rate limiting login (5x/15m), proteksi halaman `/users`, serta invalidasi sesi instan saat akun dinonaktifkan atau password direset.
- **Dashboard Keuangan (`/dashboard`)**: Total Aset Kita, ringkasan Aset Emas + harga live, Pemasukan & Pengeluaran bulan ini, Arus Kas 6 Bulan, Komposisi Aset, Kantong Tabungan, dan 5 Riwayat Transaksi Terbaru.
- **Kantong Tabungan (`/savings`)**: CRUD kantong tabungan (Admin), pindah saldo atomik antar kantong (`transfer_in`/`transfer_out`), dan proteksi hapus saat saldo > 0.
- **Aset Emas (`/gold`)**: Portofolio emas (`Antam`, `UBS`, `Galeri24`) dengan sinkronisasi harga buyback live multi-tier (Galeri 24 / PT Pegadaian / Spot XAU+IDR / cache fallback).
- **Mutasi & Transaksi (`/transactions`)**: Pencatatan pemasukan/pengeluaran atomik dengan row-level locking (`FOR UPDATE`), filter ringkas, pagination (> 10 data), dan upload bukti struk ke Supabase Storage (`receipts`, maks. 2MB).
- **Laporan Bulanan (`/reports`)**: Pratinjau A4 + Export PDF A4 Portrait langsung dari server (`GET /api/v1/reports/monthly/pdf`).
- **Manajemen User (`/users`, Admin Only)**: Tambah/edit anggota, reset kata sandi, nonaktifkan/aktifkan, dan hapus permanen dengan guardrail riwayat transaksi & admin terakhir.

## Setup & Menjalankan Proyek

1. Salin `.env.example` menjadi `.env.local` lalu isi `SUPABASE_SERVICE_ROLE_KEY`, `JWT_ACCESS_SECRET`, dan `JWT_REFRESH_SECRET`.
2. Instal dependensi dan jalankan server:
   ```bash
   npm install
   npm run dev
   ```
3. Buka `http://localhost:3000`.
