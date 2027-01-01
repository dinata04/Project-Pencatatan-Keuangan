---
name: testsprite-qa
description: Gunakan skill ini untuk menjalankan pengujian otomatis end-to-end dan API menggunakan TestSprite MCP setiap kali fitur selesai dibuat, ada perubahan kode, atau user meminta QA testing.
---

# Aturan & Langkah Eksekusi TestSprite

1. **Cek Server Lokal**: Pastikan server development sudah aktif (misalnya `http://localhost:3000`) sebelum memanggil tool pengujian.
2. **Pemindaian & Rencana Tes**: Gunakan MCP tool `testsprite` untuk menganalisis struktur proyek dan menyusun *test plan*.
3. **Jalankan Pengujian**: Eksekusi skenario pengujian berdasarkan alur fitur yang diminta atau file yang baru diubah.
4. **Perbaikan Otomatis**: Jika ada *test case* yang gagal (*failed*), baca log error dari TestSprite, perbaiki kode yang bermasalah, lalu jalankan ulang tes hingga semua lolos (*passed*).
